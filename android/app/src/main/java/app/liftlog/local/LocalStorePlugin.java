package app.liftlog.local;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.net.Uri;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Private SQLite storage and user-selected JSON documents. No network/storage permissions. */
@CapacitorPlugin(name = "LocalStore")
public class LocalStorePlugin extends Plugin {
    private static final int MAX_BYTES = 20 * 1024 * 1024;
    private SnapshotDb helper;

    @Override public void load() { helper = new SnapshotDb(getContext()); }

    private static class SnapshotDb extends SQLiteOpenHelper {
        SnapshotDb(Context context) { super(context, "liftlog.db", null, 1); }
        @Override public void onCreate(SQLiteDatabase db) {
            db.execSQL("CREATE TABLE snapshots (slot TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)");
        }
        @Override public void onConfigure(SQLiteDatabase db) {
            super.onConfigure(db);
            db.execSQL("PRAGMA synchronous=FULL");
        }
        @Override public void onUpgrade(SQLiteDatabase db, int oldVersion, int newVersion) {
            // Never drop training data. Add explicit migrations when this storage version changes.
            throw new IllegalStateException("Unsupported database upgrade");
        }
    }

    private String read(SQLiteDatabase db, String slot) {
        try (Cursor cursor = db.query("snapshots", new String[]{"value"}, "slot=?", new String[]{slot}, null, null, null)) {
            return cursor.moveToFirst() ? cursor.getString(0) : null;
        }
    }
    private void write(SQLiteDatabase db, String slot, String value) {
        ContentValues values = new ContentValues();
        values.put("slot", slot); values.put("value", value);
        if (db.insertWithOnConflict("snapshots", null, values, SQLiteDatabase.CONFLICT_REPLACE) == -1)
            throw new IllegalStateException("SQLite could not save training data");
    }
    private synchronized void resolveSlot(PluginCall call, String slot) {
        try {
            String value = read(helper.getReadableDatabase(), slot);
            JSObject result = new JSObject();
            result.put("value", value == null ? org.json.JSONObject.NULL : value);
            call.resolve(result);
        } catch (Exception e) { call.reject("Local data could not be read. It has not been cleared.", e); }
    }
    @PluginMethod public void load(PluginCall call) { resolveSlot(call, "current"); }
    @PluginMethod public void recovery(PluginCall call) { resolveSlot(call, "recovery"); }

    @PluginMethod public synchronized void save(PluginCall call) {
        String value = call.getString("value");
        if (value == null) { call.reject("Missing data"); return; }
        SQLiteDatabase db = null;
        boolean transaction = false;
        try {
            // Verify JSON before starting the transaction; schema validation also runs in TypeScript.
            new org.json.JSONObject(value);
            db = helper.getWritableDatabase();
            db.beginTransaction(); transaction = true;
            if (Boolean.TRUE.equals(call.getBoolean("checkpoint", false))) {
                String previous = read(db, "current");
                if (previous != null) write(db, "recovery", previous);
            }
            write(db, "current", value);
            db.setTransactionSuccessful();
            db.endTransaction(); transaction = false;
            call.resolve();
        } catch (Exception e) { call.reject("Save failed. Keep the app open and retry your change.", e); }
        finally { if (transaction && db != null) db.endTransaction(); }
    }

    @PluginMethod public void exportFile(PluginCall call) {
        if (call.getString("value") == null) { call.reject("Missing backup contents"); return; }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("application/json");
        intent.putExtra(Intent.EXTRA_TITLE, call.getString("name", "liftlog-backup.json"));
        startActivityForResult(call, intent, "exportResult");
    }
    @ActivityCallback private void exportResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) { call.reject("Export cancelled."); return; }
        Uri uri = result.getData().getData();
        if (uri == null) { call.reject("No document selected."); return; }
        try (OutputStream stream = getContext().getContentResolver().openOutputStream(uri, "wt")) {
            if (stream == null) throw new IllegalStateException("Document could not be opened");
            stream.write(call.getString("value", "").getBytes(StandardCharsets.UTF_8));
            stream.flush();
        } catch (Exception e) { call.reject("Backup could not be written. Try another location.", e); return; }
        call.resolve();
    }
    @PluginMethod public void importFile(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        // Some file providers report JSON as text/plain or application/octet-stream.
        intent.setType("*/*");
        startActivityForResult(call, intent, "importResult");
    }
    @ActivityCallback private void importResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) { call.reject("Import cancelled."); return; }
        Uri uri = result.getData().getData();
        if (uri == null) { call.reject("No document selected."); return; }
        try (InputStream stream = getContext().getContentResolver().openInputStream(uri);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            if (stream == null) throw new IllegalStateException("Document could not be opened");
            byte[] buffer = new byte[8192]; int count;
            while ((count = stream.read(buffer)) != -1) {
                if (output.size() + count > MAX_BYTES) throw new IllegalArgumentException("Backup exceeds 20 MB");
                output.write(buffer, 0, count);
            }
            JSObject data = new JSObject(); data.put("value", output.toString(StandardCharsets.UTF_8.name()));
            call.resolve(data);
        } catch (Exception e) { call.reject("Backup could not be read. Current data is unchanged.", e); }
    }
}
