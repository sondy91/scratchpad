import {
  type State,
  type Backup,
  type Workout,
  type WorkoutExercise,
  type Unit,
  feedback,
  id,
  localDate,
} from './model';
import { emptyState, exampleTemplate, prescription } from './catalog';
import { bundledPhotos } from './media-library';

type Rule = (v: unknown, path: string) => void;
const fail = (path: string): never => {
  throw Error(`Invalid backup: ${path}. Your current data has not been replaced.`);
};
function rec(v: unknown, path: string): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail(path);
  return v as Record<string, unknown>;
}
const text: Rule = (v, p) => {
  if (typeof v !== 'string' || v.length > 20000) fail(p);
};
const key: Rule = (v, p) => {
  text(v, p);
  if (!(v as string).length) fail(p);
};
const bool: Rule = (v, p) => {
  if (typeof v !== 'boolean') fail(p);
};
const num =
  (max = 1e15, min = 0, integer = false): Rule =>
  (v, p) => {
    if (
      typeof v !== 'number' ||
      !Number.isFinite(v) ||
      v < min ||
      v > max ||
      (integer && !Number.isInteger(v))
    )
      fail(p);
  };
const one =
  (...values: unknown[]): Rule =>
  (v, p) => {
    if (!values.includes(v)) fail(p);
  };
const nullable =
  (rule: Rule): Rule =>
  (v, p) => {
    if (v !== null) rule(v, p);
  };
const array =
  (rule: Rule, max = 100000, min = 0): Rule =>
  (v, p) => {
    if (!Array.isArray(v) || v.length < min || v.length > max) fail(p);
    (v as unknown[]).forEach((x, i) => rule(x, `${p}[${i}]`));
  };
const object =
  (fields: Record<string, Rule>): Rule =>
  (v, p) => {
    const o = rec(v, p);
    for (const [k, rule] of Object.entries(fields)) rule(o[k], `${p}.${k}`);
  };
const date: Rule = (v, p) => {
  if (
    typeof v !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(v) ||
    Number.isNaN(Date.parse(v + 'T12:00:00Z')) ||
    new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) !== v
  )
    fail(p);
};
const unit = one('lb', 'kg');
const clock = object({ elapsedMs: num(), runningSince: nullable(num()) });
const feedbackRule = object({ pain: bool, discomfort: bool, tags: array(text, 100), note: text });
const prescriptionRule = object({
  id: key,
  exerciseId: key,
  sets: num(100, 1, true),
  repMin: num(1000, 1, true),
  repMax: num(1000, 1, true),
  restSec: num(3600),
  targetLoad: nullable(num(10000)),
  durationSec: nullable(num(86400)),
  distanceM: nullable(num(1e6)),
  setupNotes: text,
  instructions: text,
});
const exerciseRule = object({
  id: key,
  name: key,
  category: text,
  pattern: one(
    'squat',
    'hinge',
    'horizontal push',
    'vertical push',
    'horizontal pull',
    'vertical pull',
    'carry',
    'core',
    'other',
  ),
  primary: array(text, 100),
  secondary: array(text, 100),
  equipment: array(text, 100),
  instructions: text,
  setup: text,
  cues: text,
  restSec: num(3600),
  beginnerReps: (v, p) => {
    array(num(1000, 1, true), 2, 2)(v, p);
    const a = v as number[];
    if (a[0] > a[1]) fail(p);
  },
  metric: one('reps', 'duration', 'distance'),
  loadMode: one('external', 'bodyweight', 'assisted'),
  loadBasis: text,
  personalSetup: text,
  userNotes: text,
  custom: bool,
  media: nullable((v, p) => {
    const media = rec(v, p);
    if (media.kind === 'illustration') {
      object({
        kind: one('illustration'),
        asset: (asset, path) => {
          if (typeof asset !== 'string' || !/^\/media\/[a-zA-Z0-9_-]+\.svg$/.test(asset))
            fail(path);
        },
        alt: text,
      })(v, p);
    } else {
      object({
        kind: one('photos'),
        frames: array(
          object({
            asset: (asset, path) => {
              if (
                typeof asset !== 'string' ||
                !/^\/media\/photos\/[a-zA-Z0-9_-]+\/(start|finish)\.jpg$/.test(asset)
              )
                fail(path);
            },
            alt: key,
            label: key,
            caption: key,
          }),
          2,
          2,
        ),
        attribution: object({
          name: key,
          url: (url, path) => {
            if (url !== 'https://github.com/yuhonas/free-exercise-db') fail(path);
          },
          license: one('Unlicense'),
          revision: (rev, path) => {
            if (typeof rev !== 'string' || !/^[a-f0-9]{40}$/.test(rev)) fail(path);
          },
        }),
      })(v, p);
    }
  }),
});
const setRule = object({
  id: key,
  load: nullable(num(10000)),
  reps: nullable(num(1000, 0, true)),
  rir: nullable(num(10, 0, true)),
  durationSec: nullable(num(86400)),
  distanceM: nullable(num(1e6)),
  status: one('pending', 'completed', 'skipped'),
  completedAt: nullable(num()),
  feedback: feedbackRule,
  source: one('entered', 'legacy-target'),
});
const workoutExerciseRule = object({
  id: key,
  exerciseId: key,
  name: key,
  metric: one('reps', 'duration', 'distance'),
  loadMode: one('external', 'bodyweight', 'assisted'),
  loadBasis: text,
  unit,
  prescription: prescriptionRule,
  setupNotes: text,
  personalSetup: text,
  instructions: text,
  feedback: feedbackRule,
  sets: array(setRule, 100, 1),
});
const workoutRule = object({
  entryMode: one('live', 'retrospective'),
  id: key,
  templateId: nullable(key),
  name: key,
  date,
  startedAt: num(),
  endedAt: nullable(num()),
  status: one('active', 'completed'),
  clock,
  rest: nullable(
    object({
      durationSec: num(3600),
      remainingMs: num(86400 * 1000),
      runningSince: nullable(num()),
      label: text,
    }),
  ),
  notes: text,
  exercises: array(workoutExerciseRule, 100),
  focusId: nullable(key),
});
const stateRule = object({
  schemaVersion: one(1, 2),
  profile: object({
    heightCm: nullable(num(300, 1)),
    experience: one('beginner', 'intermediate', 'experienced'),
    goal: one('strength', 'hypertrophy', 'fitness', 'mixed'),
    equipment: text,
    notes: text,
  }),
  bodyweight: array(object({ id: key, date, weight: num(1500, 0.01), unit })),
  measurements: array(object({ id: key, date, name: key, valueCm: num(1000, 0.01) })),
  preferences: object({ unit, autoRest: bool }),
  exercises: array(exerciseRule, 10000),
  templates: array(
    object({ id: key, name: key, notes: text, exercises: array(prescriptionRule, 100) }),
    10000,
  ),
  workouts: array(workoutRule),
  active: nullable(workoutRule),
  legacy: () => {},
});
function unique(items: { id: string }[], path: string) {
  if (new Set(items.map((i) => i.id)).size !== items.length) fail(path + ' duplicate IDs');
}
function validateVersion(value: unknown, version: 1 | 2): State {
  stateRule(value, 'data');
  const raw = rec(value, 'data');
  if (raw.schemaVersion !== version) fail('data.schemaVersion');
  if (
    version === 1 &&
    (raw.exercises as State['exercises']).some((e) => e.media && e.media.kind !== 'illustration')
  )
    fail('v1 media');
  const s = value as State;
  unique(s.exercises, 'exercises');
  unique(s.templates, 'templates');
  unique(s.workouts, 'workouts');
  unique(s.bodyweight, 'bodyweight');
  unique(s.measurements, 'measurements');
  const exIds = new Set(s.exercises.map((e) => e.id));
  for (const t of s.templates) {
    unique(t.exercises, 'template exercises');
    for (const p of t.exercises) {
      if (!exIds.has(p.exerciseId) || p.repMin > p.repMax)
        fail('template exercise reference or rep range');
    }
  }
  if (s.active && (s.active.status !== 'active' || s.workouts.some((w) => w.id === s.active!.id)))
    fail('active workout');
  if (
    s.workouts.some(
      (w) =>
        w.status !== 'completed' ||
        w.endedAt === null ||
        w.clock.runningSince !== null ||
        w.rest !== null,
    )
  )
    fail('completed workout status');
  for (const w of [...s.workouts, ...(s.active ? [s.active] : [])]) {
    unique(w.exercises, 'workout exercises');
    if (w.focusId !== null && !w.exercises.some((e) => e.id === w.focusId))
      fail('focused exercise');
    for (const e of w.exercises) {
      if (
        !exIds.has(e.exerciseId) ||
        e.prescription.exerciseId !== e.exerciseId ||
        e.prescription.repMin > e.prescription.repMax
      )
        fail('workout exercise reference');
      unique(e.sets, 'sets');
      for (const set of e.sets) {
        if (w.status === 'completed' && set.status === 'pending')
          fail('unfinished set in completed workout');
        if (
          set.status === 'completed' &&
          set.source === 'entered' &&
          (set.completedAt === null ||
            (e.metric === 'reps' && (!set.reps || set.reps < 1)) ||
            (e.metric === 'duration' && (!set.durationSec || set.durationSec <= 0)) ||
            (e.metric === 'distance' && (!set.distanceM || set.distanceM <= 0)) ||
            (e.loadMode !== 'bodyweight' && set.load === null))
        )
          fail('completed set values');
      }
    }
  }
  return s;
}
export function validateState(value: unknown): State {
  return validateVersion(value, 2);
}
// Validate the entire old state before changing anything. Only replace a built-in's
// exact default illustration; custom exercises and intentionally absent media survive.
export function migrateState(value: unknown): State {
  const raw = rec(value, 'data');
  if (raw.schemaVersion === 2) return structuredClone(validateState(value));
  if (raw.schemaVersion !== 1) throw Error('This data uses an unsupported schema version.');
  const next = structuredClone(validateVersion(value, 1));
  next.schemaVersion = 2;
  for (const ex of next.exercises) {
    if (
      !ex.custom &&
      ex.media?.kind === 'illustration' &&
      ex.media.asset === `/media/${ex.id}.svg`
    ) {
      ex.media = bundledPhotos(ex.id) ?? ex.media;
    }
  }
  return validateState(next);
}
export function exportBackup(s: State): string {
  validateState(s);
  return JSON.stringify(
    {
      app: 'liftlog',
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      data: s,
    } satisfies Backup,
    null,
    2,
  );
}
export function parseBackup(json: string): State {
  if (json.length > 20 * 1024 * 1024) throw Error('Backup exceeds the 20 MB limit.');
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw Error('This file is not valid JSON. Your data has not been changed.');
  }
  const r = rec(raw, 'file');
  if (r.app === 'liftlog') {
    if (r.schemaVersion !== 1 && r.schemaVersion !== 2)
      throw Error('This backup uses an unsupported schema version.');
    if (rec(r.data, 'data').schemaVersion !== r.schemaVersion)
      fail('envelope/data schema version mismatch');
    return migrateState(r.data);
  }
  if (r._v === 4) return importLegacy(r);
  if ((r.schemaVersion === 1 || r.schemaVersion === 2) && r.profile && r.workouts)
    return migrateState(r);
  throw Error('Unrecognized backup. Choose a LiftLog backup or a Strength Log v4 JSON file.');
}
const aliases: Record<string, string> = {
  box_squat_c: 'box_squat',
  box_squat_d: 'box_squat',
  dead_bug_b: 'dead_bug',
  dead_bug_c: 'dead_bug',
  farmer_c: 'farmer',
  calf_c: 'calf_raise',
  db_bench_d: 'db_bench',
  cable_row_d: 'cable_row',
  pallof_d: 'pallof',
  tmill_d: 'treadmill',
};
function importLegacy(raw: Record<string, unknown>): State {
  const s = emptyState();
  array(() => {}, 100000)(raw.log, 'legacy log');
  array(() => {})(raw.schedule, 'legacy schedule');
  const setup = raw.setupNotes ? rec(raw.setupNotes, 'legacy setupNotes') : {};
  for (const [oldKey, value] of Object.entries(setup)) {
    text(value, 'legacy setup note');
    const ex = s.exercises.find((e) => e.id === (aliases[oldKey] ?? oldKey));
    if (ex) {
      const note = value as string;
      if (note && !ex.personalSetup.includes(note))
        ex.personalSetup += [ex.personalSetup ? '\n' : '', note].join('');
    }
  }
  s.templates = ['foundationA', 'foundationB', 'foundationC', 'foundationD'].map((k) =>
    exampleTemplate(k, s.exercises),
  );
  const sid: Record<string, string> = {
    A: s.templates[0].id,
    B: s.templates[1].id,
    C: s.templates[2].id,
    D: s.templates[3].id,
  };
  function convert(rawW: unknown, active = false): Workout {
    const w = rec(rawW, 'legacy workout');
    array(() => {}, 100)(w.exercises, 'legacy exercises');
    const sessionId = typeof w.sessionId === 'string' ? w.sessionId : '';
    const workoutDate = active ? localDate() : w.date;
    date(workoutDate, 'legacy date');
    const startedAt = Date.parse(workoutDate + 'T12:00:00');
    const duration = typeof w.durationSec === 'number' ? w.durationSec : 0;
    num()(duration, 'legacy duration');
    const exercises = (w.exercises as unknown[]).map((rawEx): WorkoutExercise => {
      const e = rec(rawEx, 'legacy exercise');
      key(e.id, 'legacy exercise ID');
      key(e.name, 'legacy exercise name');
      text(e.unit, 'legacy unit');
      const exId = aliases[e.id as string] ?? (e.id as string);
      let ex = s.exercises.find((x) => x.id === exId);
      if (!ex) {
        ex = {
          ...structuredClone(s.exercises[0]),
          id: exId,
          name: e.name as string,
          pattern: 'other',
          primary: [],
          secondary: [],
          equipment: [],
          setup: '',
          instructions: '',
          cues: '',
          media: null,
          custom: true,
          loadMode: e.unit === 'bw' ? 'bodyweight' : 'external',
          loadBasis: e.unit as string,
        };
        s.exercises.push(ex);
      }
      array(() => {}, 100, 1)(e.sets, 'legacy sets');
      const p = prescription(exId, s.exercises, (e.sets as unknown[]).length);
      if (typeof e.rest === 'number') p.restSec = e.rest;
      const sets = (e.sets as unknown[]).map((rawSet) => {
        const set = rec(rawSet, 'legacy set');
        num(10000)(set.weight, 'legacy weight');
        num(1000, 0, true)(set.reps, 'legacy reps');
        bool(set.done, 'legacy completion');
        return {
          id: id(),
          load: set.weight as number,
          reps: Math.max(1, set.reps as number),
          rir: null,
          durationSec: null,
          distanceM: null,
          status: set.done
            ? ('completed' as const)
            : active
              ? ('pending' as const)
              : ('skipped' as const),
          completedAt: set.done ? startedAt : null,
          feedback: feedback(),
          source: 'legacy-target' as const,
        };
      });
      p.repMin = p.repMax = Math.max(1, sets[0].reps);
      p.targetLoad = sets[0].load;
      return {
        id: id(),
        exerciseId: exId,
        name: e.name as string,
        metric: ex.metric,
        loadMode: ex.loadMode,
        loadBasis: ex.loadBasis,
        unit: 'lb' as Unit,
        prescription: p,
        setupNotes: '',
        personalSetup: typeof e.setupNote === 'string' ? e.setupNote : '',
        instructions: typeof e.note === 'string' ? e.note : ex.instructions,
        feedback: { ...feedback(), note: typeof e.painNote === 'string' ? e.painNote : '' },
        sets,
      };
    });
    return {
      entryMode: active ? 'live' : 'retrospective',
      id: id(),
      templateId: sid[sessionId] ?? null,
      name:
        typeof w.sessionLabel === 'string' && w.sessionLabel ? w.sessionLabel : 'Imported workout',
      date: workoutDate as string,
      startedAt,
      endedAt: active ? null : startedAt + duration * 1000,
      status: active ? 'active' : 'completed',
      clock: { elapsedMs: duration * 1000, runningSince: null },
      rest: null,
      notes:
        typeof w.note === 'string'
          ? w.note
          : typeof w.sessionNote === 'string'
            ? w.sessionNote
            : '',
      exercises,
      focusId: exercises[0]?.id ?? null,
    };
  }
  s.workouts = (raw.log as unknown[]).map((w) => convert(w));
  if (raw.activeWorkout) s.active = convert(raw.activeWorkout, true);
  const profile = raw.profile ? rec(raw.profile, 'legacy profile') : {};
  if (typeof profile.bodyweight === 'number' && profile.bodyweight > 0)
    s.bodyweight.push({
      id: id(),
      date: typeof profile.startDate === 'string' ? profile.startDate : localDate(),
      weight: profile.bodyweight,
      unit: 'lb',
    });
  // Preserve the exact source, including schedule and ambiguous legacy pain fields. Legacy
  // timed/carry reps represented prescribed work, not measured results; explain in notes.
  s.legacy = raw;
  for (const w of [...s.workouts, ...(s.active ? [s.active] : [])])
    if (w.exercises.some((e) => e.metric !== 'reps'))
      w.notes +=
        (w.notes ? '\n' : '') +
        'Legacy import: reps were prescribed targets; timed/carry measurements were not recorded. Original data is retained in this backup.';
  return validateState(s);
}
