import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { emptyState, exampleTemplate } from '../src/catalog';
import { beginWorkout, completeSet, finishWorkout } from '../src/domain';
import { migrateState, validateState, parseBackup, exportBackup } from '../src/backup';
import { Store, type Backend } from '../src/storage';
import { photoLibrary } from '../src/media-library';

function oldState() {
  const s = emptyState();
  s.profile.notes = 'Keep my training private';
  s.bodyweight.push({ id: 'weight', date: '2026-12-01', weight: 180, unit: 'lb' });
  const ex = s.exercises.find((e) => e.id === 'squat')!;
  ex.personalSetup = 'Feet shoulder width';
  ex.userNotes = 'Start gently';
  s.templates.push(exampleTemplate('A', s.exercises));
  beginWorkout(s, s.templates[0], 1000, '2026-12-01');
  s.active!.exercises[0].sets[0].load = 20;
  s.active!.exercises[0].sets[0].reps = 8;
  s.active!.exercises[0].sets[0].rir = 3;
  completeSet(s, s.active!.exercises[0].id, s.active!.exercises[0].sets[0].id, 'completed', 2000);
  finishWorkout(s, 3000);
  beginWorkout(s, s.templates[0], 4000, '2026-12-03');
  const raw = JSON.parse(JSON.stringify(s));
  raw.schemaVersion = 1;
  for (const e of raw.exercises)
    if (e.media?.kind === 'photos')
      e.media = { kind: 'illustration', asset: `/media/${e.id}.svg`, alt: 'Original reference' };
  return raw;
}
class Memory implements Backend {
  value: string | null = null;
  prior: string | null = null;
  fail = false;
  async load() {
    return this.value;
  }
  async recovery() {
    return this.prior;
  }
  async save(json: string, checkpoint = false) {
    if (this.fail) throw Error('Disk full');
    if (checkpoint) this.prior = this.value;
    this.value = json;
  }
}

describe('offline photo assets', () => {
  it('bundles all curated frames unchanged with license and provenance', () => {
    const manifest = JSON.parse(readFileSync('public/media/photos/attribution.json', 'utf8'));
    expect(Object.keys(photoLibrary)).toHaveLength(10);
    expect(manifest.exercises.map((e: { exerciseId: string }) => e.exerciseId).sort()).toEqual(
      Object.keys(photoLibrary).sort(),
    );
    for (const e of manifest.exercises) {
      expect(photoLibrary[e.exerciseId].attribution.revision).toBe(manifest.revision);
      for (const [i, file] of e.files.entries()) {
        const bytes = readFileSync(`public${file.asset}`);
        expect(createHash('sha256').update(bytes).digest('hex')).toBe(file.sha256);
        expect(photoLibrary[e.exerciseId].frames[i].asset).toBe(file.asset);
        expect(bytes[0]).toBe(0xff); // Actual JPEG, not a failed download.
      }
    }
    expect(readFileSync('public/media/photos/LICENSE.txt', 'utf8')).toContain('public domain');
    expect(emptyState().exercises.find((e) => e.id === 'dead_bug')!.media?.kind).toBe(
      'illustration',
    );
    expect(emptyState().exercises.find((e) => e.id === 'split_squat')!.media?.kind).toBe(
      'illustration',
    );
  });
  it('rejects remote and path-traversal media in imported backups', () => {
    for (const asset of [
      'https://example.com/0.jpg',
      '/media/photos/../start.jpg',
      '/media/photos/squat/start.jpg?track=1',
    ]) {
      const s = emptyState();
      const media = s.exercises.find((e) => e.id === 'squat')!.media!;
      if (media.kind !== 'photos') throw Error('Expected photos');
      media.frames[0].asset = asset;
      expect(() => validateState(s)).toThrow('Invalid backup');
    }
  });
});
describe('schema 1 to 2 media migration', () => {
  it('changes only schema and default built-in media, preserving workouts and custom choices', () => {
    const old = oldState();
    old.exercises.find((e: { id: string }) => e.id === 'db_bench').custom = true;
    old.exercises.find((e: { id: string }) => e.id === 'lat_pull').media = null;
    old.exercises.find((e: { id: string }) => e.id === 'db_row').media.asset = '/media/rdl.svg';
    const before = structuredClone(old);
    const migrated = migrateState(old);
    expect(old).toEqual(before);
    expect(migrated.schemaVersion).toBe(2);
    expect(migrated.exercises.find((e) => e.id === 'squat')!.media?.kind).toBe('photos');
    for (const key of [
      'profile',
      'bodyweight',
      'measurements',
      'preferences',
      'templates',
      'workouts',
      'active',
      'legacy',
    ] as const)
      expect(migrated[key]).toEqual(old[key]);
    for (const id of ['db_bench', 'lat_pull', 'db_row'])
      expect(migrated.exercises.find((e) => e.id === id)).toEqual(
        old.exercises.find((e: { id: string }) => e.id === id),
      );
    expect(migrated.exercises.find((e) => e.id === 'squat')!.personalSetup).toBe(
      'Feet shoulder width',
    );
    expect(migrateState(migrated)).toEqual(migrated);
    expect(parseBackup(exportBackup(migrated))).toEqual(migrated);
    expect(parseBackup(JSON.stringify({ app: 'liftlog', schemaVersion: 1, data: old }))).toEqual(
      migrated,
    );
    expect(parseBackup(JSON.stringify(old))).toEqual(migrated);
  });
  it('checkpoints before publishing a migration and reads old recovery snapshots', async () => {
    const backend = new Memory();
    backend.value = JSON.stringify(oldState());
    const original = backend.value;
    const store = new Store(backend);
    await store.init();
    expect(backend.prior).toBe(original);
    expect(JSON.parse(backend.value!).schemaVersion).toBe(2);
    expect((await store.recover()).active).toEqual(store.state.active);
  });
  it('leaves original data untouched if migration cannot save or old data is invalid', async () => {
    const backend = new Memory();
    backend.value = JSON.stringify(oldState());
    const original = backend.value;
    backend.fail = true;
    const store = new Store(backend);
    await expect(store.init()).rejects.toThrow('Disk full');
    expect(backend.value).toBe(original);
    expect(store.state.active).toBeNull();
    backend.fail = false;
    const invalid = oldState();
    invalid.active.exercises[0].exerciseId = 'missing';
    backend.value = JSON.stringify(invalid);
    await expect(new Store(backend).init()).rejects.toThrow('reference');
    expect(backend.value).toBe(JSON.stringify(invalid));
    expect(backend.prior).toBeNull();
  });
  it('rejects mismatched versions and photo data disguised as old schema', () => {
    const old = oldState();
    old.exercises.find((e: { id: string }) => e.id === 'squat').media = photoLibrary.squat;
    expect(() => migrateState(old)).toThrow('v1 media');
    expect(() =>
      parseBackup(JSON.stringify({ app: 'liftlog', schemaVersion: 1, data: emptyState() })),
    ).toThrow('mismatch');
  });
});
