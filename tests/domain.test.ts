import { describe, it, expect } from 'vitest';
import { emptyState, exampleTemplate } from '../src/catalog';
import {
  beginWorkout,
  completeSet,
  finishWorkout,
  elapsed,
  remaining,
  toggleClock,
  toggleRest,
  adjustRest,
  resetRest,
  estimateTemplate,
  estimateRemaining,
  startRest,
  suggestion,
  previousPerformance,
  meaningfulVolume,
} from '../src/domain';
import { exportBackup, parseBackup, validateState } from '../src/backup';
import { Store, type Backend } from '../src/storage';

function started() {
  const s = emptyState();
  const t = exampleTemplate('A', s.exercises);
  s.templates.push(t);
  beginWorkout(s, t, 1000, '2026-12-01');
  return s;
}
function completed(load = 20, reps = 12, rir: number | null = 2) {
  const s = started();
  const w = s.active!;
  w.exercises = w.exercises.slice(0, 1);
  for (const set of w.exercises[0].sets) {
    set.load = load;
    set.reps = reps;
    set.rir = rir;
    completeSet(s, w.exercises[0].id, set.id, 'completed', 2000);
  }
  finishWorkout(s, 3000);
  return s;
}
describe('workout workflow', () => {
  it('starts with no fabricated profile, history, or templates', () => {
    const s = emptyState();
    expect(s.bodyweight).toEqual([]);
    expect(s.workouts).toEqual([]);
    expect(s.templates).toEqual([]);
    expect(s.profile.heightCm).toBeNull();
  });
  it('does not infer a load or effort for a beginner', () => {
    const set = started().active!.exercises[0].sets[0];
    expect(set.load).toBeNull();
    expect(set.rir).toBeNull();
  });
  it('requires actual values before completing and leaves the set pending on failure', () => {
    const s = started(),
      ex = s.active!.exercises[0];
    expect(() => completeSet(s, ex.id, ex.sets[0].id, 'completed')).toThrow('load');
    expect(ex.sets[0].status).toBe('pending');
    expect(s.active!.rest).toBeNull();
  });
  it('records actual reps, starts rest, and ignores duplicate completion', () => {
    const s = started(),
      ex = s.active!.exercises[0],
      set = ex.sets[0];
    set.load = 15;
    set.reps = 9;
    set.rir = 3;
    completeSet(s, ex.id, set.id, 'completed', 2000);
    expect(set.reps).toBe(9);
    expect(s.active!.rest?.runningSince).toBe(2000);
    completeSet(s, ex.id, set.id, 'completed', 3000);
    expect(s.active!.rest?.runningSince).toBe(2000);
  });
  it('carries the chosen load into blank upcoming sets without overwriting manual changes', () => {
    const s = started(),
      ex = s.active!.exercises[0];
    ex.sets[0].load = 15;
    ex.sets[2].load = 10;
    completeSet(s, ex.id, ex.sets[0].id, 'completed', 2000);
    expect(ex.sets.map((x) => x.load)).toEqual([15, 15, 10]);
  });
  it('rests between exercises as well as between sets, and advances focus', () => {
    const s = started(),
      ex = s.active!.exercises[0];
    for (const set of ex.sets) {
      set.load = 10;
      completeSet(s, ex.id, set.id, 'completed', 2000);
    }
    expect(s.active!.focusId).toBe(s.active!.exercises[1].id);
    expect(s.active!.rest).not.toBeNull();
  });
  it('skips unperformed sets without claiming their volume', () => {
    const s = started(),
      w = s.active!,
      ex = w.exercises[0];
    ex.sets[0].load = 20;
    completeSet(s, ex.id, ex.sets[0].id, 'completed', 2000);
    finishWorkout(s, 3000);
    expect(s.active).toBeNull();
    expect(s.workouts[0].exercises[0].sets[1].status).toBe('skipped');
    expect(meaningfulVolume(s.workouts[0].exercises[0])).toBe(160);
  });
  it('protects an active workout and refuses empty completion', () => {
    const s = started();
    expect(() => beginWorkout(s, null)).toThrow('current');
    expect(() => finishWorkout(s)).toThrow('at least one');
  });
  it('logs past workouts with a supplied duration and no automatic rest', () => {
    const s = emptyState();
    const t = exampleTemplate('A', s.exercises);
    const w = beginWorkout(s, t, 9000, '2026-11-01', 'retrospective');
    const ex = w.exercises[0];
    ex.sets[0].load = 10;
    w.clock.elapsedMs = 45 * 60000;
    completeSet(s, ex.id, ex.sets[0].id, 'completed', 10000);
    expect(w.clock.runningSince).toBeNull();
    expect(w.rest).toBeNull();
    finishWorkout(s, 11000);
    expect(s.workouts[0].date).toBe('2026-11-01');
    expect(s.workouts[0].endedAt! - s.workouts[0].startedAt).toBe(45 * 60000);
  });
  it('snapshots the template and reuses previous completed performance across templates', () => {
    const s = completed();
    const prior = s.workouts[0];
    s.templates[0].exercises[0].repMin = 6;
    const t = exampleTemplate('A', s.exercises);
    s.preferences.unit = 'kg';
    beginWorkout(s, t, 5000, '2026-12-02');
    expect(s.active!.exercises[0].sets[0].load).toBe(9.07);
    expect(previousPerformance(s, 'squat')?.workout.id).toBe(prior.id);
    expect(prior.exercises[0].prescription.repMin).toBe(8);
  });
  it('does not use skipped sets as load defaults', () => {
    const s = completed();
    const ex = s.workouts[0].exercises[0];
    ex.sets[2].status = 'skipped';
    ex.sets[2].load = 999;
    beginWorkout(s, s.templates[0], 4000, '2026-12-02');
    expect(s.active!.exercises[0].sets[2].load).toBe(20);
  });
  it('counts external reps only as comparable volume', () => {
    const s = completed();
    const ex = s.workouts[0].exercises[0];
    expect(meaningfulVolume(ex)).toBe(720);
    ex.loadMode = 'assisted';
    expect(meaningfulVolume(ex)).toBeNull();
  });
});
describe('timer and duration logic', () => {
  it('supports manually starting configured rest and consistent initial estimates', () => {
    const s = started();
    s.preferences.autoRest = false;
    const w = s.active!;
    expect(estimateRemaining(w, 1000)).toBe(estimateTemplate(s.templates[0], s.exercises));
    startRest(w, w.exercises[0].id, 2000);
    expect(remaining(w.rest, 2000)).toBe(w.exercises[0].prescription.restSec * 1000);
  });
  it('survives serialization, pause and resume without interval drift', () => {
    const clock = { elapsedMs: 1000, runningSince: 1000 as number | null };
    expect(elapsed(clock, 5000)).toBe(5000);
    toggleClock(clock, 5000);
    expect(elapsed(clock, 9000)).toBe(5000);
    toggleClock(clock, 10000);
    expect(elapsed(JSON.parse(JSON.stringify(clock)), 12000)).toBe(7000);
  });
  it('recovers rest after backgrounding and clamps at zero', () => {
    const r = {
      durationSec: 90,
      remainingMs: 90000,
      runningSince: 1000 as number | null,
      label: 'Squat',
    };
    expect(remaining(r, 61000)).toBe(30000);
    toggleRest(r, 61000);
    expect(remaining(r, 90000)).toBe(30000);
    adjustRest(r, 15, 90000);
    expect(remaining(r, 90000)).toBe(45000);
    toggleRest(r, 100000);
    expect(remaining(r, 200000)).toBe(0);
    resetRest(r, 200000);
    expect(remaining(r, 200000)).toBe(90000);
  });
  it('returns approximate positive durations and zero when all sets are processed', () => {
    const s = started();
    expect(estimateTemplate(s.templates[0], s.exercises)).toBeGreaterThan(1000);
    expect(estimateRemaining(s.active!, 1000)).toBeGreaterThan(0);
    for (const ex of s.active!.exercises) for (const set of ex.sets) set.status = 'skipped';
    expect(estimateRemaining(s.active!, 1000)).toBe(0);
  });
});
describe('restrained progression', () => {
  it('suggests an increase only with all target reps, known RIR and consistent load', () => {
    const s = completed();
    expect(suggestion(s, 'squat')?.kind).toBe('increase');
    s.workouts[0].exercises[0].sets[0].rir = null;
    expect(suggestion(s, 'squat')?.kind).toBe('hold');
  });
  it('does not increase simply for completion, skipping, or pain', () => {
    const s = completed(20, 8, null);
    expect(suggestion(s, 'squat')?.kind).toBe('hold');
    const full = completed();
    full.workouts[0].exercises[0].sets[0].status = 'skipped';
    expect(suggestion(full, 'squat')?.kind).toBe('hold');
    full.workouts[0].exercises[0].feedback.pain = true;
    expect(suggestion(full, 'squat')?.message).toContain('Pain');
  });
  it('requires repeated misses for a lower-load suggestion', () => {
    const s = completed(20, 5, 0);
    expect(suggestion(s, 'squat')?.kind).toBe('hold');
    const second = structuredClone(s.workouts[0]);
    second.id = crypto.randomUUID();
    second.date = '2026-12-02';
    s.workouts.unshift(second);
    expect(suggestion(s, 'squat')?.kind).toBe('reduce');
  });
  it('does not mutate any future targets', () => {
    const s = completed();
    const before = JSON.stringify(s);
    suggestion(s, 'squat');
    expect(JSON.stringify(s)).toBe(before);
  });
});
describe('portable backups and legacy migration', () => {
  it('roundtrips every field including active sets and timers', () => {
    const s = started();
    s.active!.rest = { durationSec: 90, remainingMs: 90000, runningSince: 1000, label: 'Squat' };
    s.profile.notes = '<script>never execute</script>';
    expect(parseBackup(exportBackup(s))).toEqual(s);
  });
  it('rejects future versions, broken references, invalid RIR and malformed JSON', () => {
    expect(() => parseBackup('{')).toThrow('JSON');
    expect(() => parseBackup('{"app":"liftlog","schemaVersion":99}')).toThrow('unsupported');
    const s = started();
    s.active!.exercises[0].sets[0].rir = 20;
    expect(() => validateState(s)).toThrow('rir');
    s.active!.exercises[0].sets[0].rir = null;
    s.active!.exercises[0].exerciseId = 'missing';
    expect(() => validateState(s)).toThrow('reference');
  });
  it('rejects duplicate IDs and impossible dates', () => {
    const s = started();
    s.exercises.push(structuredClone(s.exercises[0]));
    expect(() => validateState(s)).toThrow('duplicate');
    const clean = started();
    clean.active!.date = '2026-02-30';
    expect(() => validateState(clean)).toThrow('date');
  });
  it('maps known aliases, preserves notes/source, and imports explicit v4 records', () => {
    const legacy = {
      _v: 4,
      profile: { bodyweight: 200, startDate: '2026-05-16' },
      setupNotes: { dead_bug_b: 'Mat by the wall' },
      schedule: [{ date: '2026-05-16', sid: 'B', done: true }],
      log: [
        {
          date: '2026-05-16',
          sessionId: 'B',
          sessionLabel: 'Session B',
          durationSec: 60,
          note: 'Real import',
          exercises: [
            {
              id: 'dead_bug_b',
              name: 'Dead Bug',
              unit: 'bw',
              sets: [{ weight: 0, reps: 8, done: true }],
              painNote: 'A note, not a diagnosis',
              setupNote: 'Mat',
            },
          ],
        },
      ],
    };
    const s = parseBackup(JSON.stringify(legacy));
    expect(s.workouts).toHaveLength(1);
    expect(s.workouts[0].exercises[0].exerciseId).toBe('dead_bug');
    expect(s.workouts[0].exercises[0].sets[0].rir).toBeNull();
    expect(s.exercises.find((e) => e.id === 'dead_bug')?.personalSetup).toContain('wall');
    expect(s.workouts[0].exercises[0].feedback.pain).toBe(false);
    expect(s.legacy).toEqual(legacy);
    expect(parseBackup(exportBackup(s))).toEqual(s);
  });
});
class MemoryBackend implements Backend {
  value: string | null = null;
  prior: string | null = null;
  fail = false;
  async load() {
    return this.value;
  }
  async recovery() {
    return this.prior;
  }
  async save(value: string, checkpoint = false) {
    if (this.fail) throw Error('Disk full');
    if (checkpoint) this.prior = this.value;
    this.value = value;
  }
}
describe('transactional persistence', () => {
  it('does not publish a change when saving fails and can retry', async () => {
    const b = new MemoryBackend(),
      s = new Store(b);
    await s.init();
    b.fail = true;
    await expect(
      s.dispatch((d) => {
        d.profile.notes = 'lost';
      }),
    ).rejects.toThrow('Disk full');
    expect(s.state.profile.notes).toBe('');
    b.fail = false;
    await s.dispatch((d) => {
      d.profile.notes = 'saved';
    });
    expect(s.state.profile.notes).toBe('saved');
  });
  it('serializes overlapping actions and checkpoints replacement atomically', async () => {
    const b = new MemoryBackend(),
      s = new Store(b);
    await s.init();
    await Promise.all([
      s.dispatch((d) => {
        d.profile.notes = 'one';
      }),
      s.dispatch((d) => {
        d.profile.notes += ' two';
      }),
    ]);
    expect(s.state.profile.notes).toBe('one two');
    await s.replace(emptyState());
    expect(s.state.profile.notes).toBe('');
    expect((await s.recover()).profile.notes).toBe('one two');
  });
  it('leaves malformed stored data untouched on boot', async () => {
    const b = new MemoryBackend();
    b.value = '{broken';
    const s = new Store(b);
    await expect(s.init()).rejects.toThrow('not been replaced');
    expect(b.value).toBe('{broken');
  });
});
