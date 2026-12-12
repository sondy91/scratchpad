import { Capacitor, registerPlugin } from '@capacitor/core';
import { type State } from './model';
import { emptyState } from './catalog';
import { validateState, migrateState, exportBackup, parseBackup } from './backup';

export interface Backend {
  load(): Promise<string | null>;
  save(json: string, checkpoint?: boolean): Promise<void>;
  recovery(): Promise<string | null>;
}
interface NativeApi {
  load(): Promise<{ value: string | null }>;
  save(options: { value: string; checkpoint: boolean }): Promise<void>;
  recovery(): Promise<{ value: string | null }>;
  exportFile(options: { value: string; name: string }): Promise<void>;
  importFile(): Promise<{ value: string }>;
}
export const NativeStore = registerPlugin<NativeApi>('LocalStore');
export class AndroidBackend implements Backend {
  async load() {
    return (await NativeStore.load()).value;
  }
  async save(value: string, checkpoint = false) {
    await NativeStore.save({ value, checkpoint });
  }
  async recovery() {
    return (await NativeStore.recovery()).value;
  }
}
export class BrowserBackend implements Backend {
  private db: Promise<IDBDatabase>;
  constructor(name = 'liftlog') {
    this.db = new Promise((resolve, reject) => {
      const r = indexedDB.open(name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore('state');
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error ?? Error('Cannot open local database.'));
      r.onblocked = () => reject(Error('Close other LiftLog tabs before upgrading.'));
    });
  }
  private async get(key: string) {
    const db = await this.db;
    return new Promise<string | null>((resolve, reject) => {
      const tx = db.transaction('state', 'readonly');
      const r = tx.objectStore('state').get(key);
      let value: string | null = null;
      r.onsuccess = () => {
        value = r.result ?? null;
      };
      tx.oncomplete = () => resolve(value);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? Error('Read interrupted.'));
    });
  }
  load() {
    return this.get('current');
  }
  recovery() {
    return this.get('recovery');
  }
  async save(json: string, checkpoint = false) {
    const db = await this.db;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('state', 'readwrite');
      const store = tx.objectStore('state');
      if (checkpoint) {
        const old = store.get('current');
        old.onsuccess = () => {
          if (old.result) store.put(old.result, 'recovery');
        };
      }
      store.put(json, 'current');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error ?? Error('Save interrupted.'));
    });
  }
}
export class Store {
  state: State = emptyState();
  private queue: Promise<unknown> = Promise.resolve();
  constructor(readonly backend: Backend) {}
  async init() {
    const raw = await this.backend.load();
    if (raw !== null) {
      let value: unknown;
      try {
        value = JSON.parse(raw);
      } catch {
        throw Error(
          'Saved data could not be read. It has not been replaced. Export recovery data or restore a backup.',
        );
      }
      const next = migrateState(value);
      if ((value as { schemaVersion: number }).schemaVersion !== next.schemaVersion)
        await this.backend.save(JSON.stringify(next), true);
      this.state = next;
    } else await this.backend.save(JSON.stringify(this.state));
  }
  dispatch(change: (draft: State) => void, checkpoint = false): Promise<void> {
    const result = this.queue.then(async () => {
      const next = structuredClone(this.state);
      change(next);
      validateState(next);
      await this.backend.save(JSON.stringify(next), checkpoint);
      this.state = next;
    });
    this.queue = result.catch(() => {});
    return result;
  }
  async replace(next: State) {
    const valid = structuredClone(validateState(next));
    await this.dispatch((draft) => {
      for (const key of Object.keys(emptyState()) as (keyof State)[])
        Object.defineProperty(draft, key, {
          value: valid[key],
          enumerable: true,
          configurable: true,
          writable: true,
        });
    }, true);
  }
  async flush() {
    await this.queue;
  }
  async recover() {
    const raw = await this.backend.recovery();
    if (!raw) throw Error('No recovery snapshot is available yet.');
    return migrateState(JSON.parse(raw));
  }
}
export const native = Capacitor.isNativePlatform();
export async function savePortable(
  json: string,
  name = `liftlog-${new Date().toISOString().slice(0, 10)}.json`,
) {
  if (native) {
    await NativeStore.exportFile({ value: json, name });
    return 'Backup saved to the location you chose.';
  }
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'Backup download requested. Check your Downloads folder.';
}
export async function readPortable(): Promise<State> {
  if (native) return parseBackup((await NativeStore.importFile()).value);
  const text = await new Promise<string>((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.oncancel = () => reject(Error('Import cancelled.'));
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return reject(Error('No file selected.'));
      if (file.size > 20 * 1024 * 1024) return reject(Error('Backup exceeds 20 MB.'));
      try {
        resolve(await file.text());
      } catch (e) {
        reject(e);
      }
    };
    input.click();
  });
  return parseBackup(text);
}
export const portableState = (state: State) => exportBackup(state);
