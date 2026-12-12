import {
  type State,
  type Workout,
  type WorkoutExercise,
  type Prescription,
  type SetResult,
  type Template,
  type Clock,
  type RestClock,
  type Exercise,
  type Unit,
  id,
  feedback,
  localDate,
} from './model';
import { prescription } from './catalog';
export const elapsed = (clock: Clock, now = Date.now()) =>
  Math.max(0, clock.elapsedMs + (clock.runningSince === null ? 0 : now - clock.runningSince));
export const remaining = (rest: RestClock | null, now = Date.now()) =>
  rest
    ? Math.max(0, rest.remainingMs - (rest.runningSince === null ? 0 : now - rest.runningSince))
    : 0;
export function pauseClock(clock: Clock, now = Date.now()) {
  clock.elapsedMs = elapsed(clock, now);
  clock.runningSince = null;
}
export function toggleClock(clock: Clock, now = Date.now()) {
  if (clock.runningSince !== null) pauseClock(clock, now);
  else clock.runningSince = now;
}
export function toggleRest(rest: RestClock, now = Date.now()) {
  if (rest.runningSince !== null) {
    rest.remainingMs = remaining(rest, now);
    rest.runningSince = null;
  } else rest.runningSince = now;
}
export function adjustRest(rest: RestClock, deltaSec: number, now = Date.now()) {
  rest.remainingMs = Math.max(0, remaining(rest, now) + deltaSec * 1000);
  if (rest.runningSince !== null) rest.runningSince = now;
}
export function resetRest(rest: RestClock, now = Date.now()) {
  rest.remainingMs = rest.durationSec * 1000;
  rest.runningSince = now;
}
export function startRest(w: Workout, exerciseId: string, now = Date.now()) {
  const ex = w.exercises.find((e) => e.id === exerciseId);
  if (!ex || ex.prescription.restSec <= 0) throw Error('This exercise has no rest interval.');
  w.rest = {
    durationSec: ex.prescription.restSec,
    remainingMs: ex.prescription.restSec * 1000,
    runningSince: now,
    label: ex.name,
  };
}
export function fmtTime(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
export const convertLoad = (value: number, from: Unit, to: Unit) =>
  from === to
    ? value
    : Math.round((from === 'lb' ? value * 0.45359237 : value / 0.45359237) * 100) / 100;
export function previousPerformance(
  state: State,
  exerciseId: string,
  beforeDate = '9999-12-31',
  excludeId?: string,
) {
  return (
    state.workouts
      .filter((w) => w.id !== excludeId && w.date <= beforeDate)
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt)
      .flatMap((w) =>
        w.exercises
          .filter(
            (e) => e.exerciseId === exerciseId && e.sets.some((s) => s.status === 'completed'),
          )
          .map((ex) => ({ workout: w, exercise: ex })),
      )
      .at(0) ?? null
  );
}
export function makeSet(p: Prescription, load: number | null = p.targetLoad): SetResult {
  return {
    id: id(),
    load,
    reps: p.repMin,
    rir: null,
    durationSec: p.durationSec,
    distanceM: p.distanceM,
    status: 'pending',
    completedAt: null,
    feedback: feedback(),
    source: 'entered',
  };
}
export function workoutExercise(
  state: State,
  p: Prescription,
  date = localDate(),
): WorkoutExercise {
  const ex = state.exercises.find((e) => e.id === p.exerciseId);
  if (!ex) throw Error('Exercise is no longer available.');
  const prev = previousPerformance(state, ex.id, date)?.exercise;
  const done = prev?.sets.filter((s) => s.status === 'completed') ?? [];
  return {
    id: id(),
    exerciseId: ex.id,
    name: ex.name,
    metric: ex.metric,
    loadMode: ex.loadMode,
    loadBasis: ex.loadBasis,
    unit: state.preferences.unit,
    prescription: structuredClone(p),
    setupNotes: p.setupNotes,
    personalSetup: ex.personalSetup,
    instructions: p.instructions || ex.instructions,
    feedback: feedback(),
    sets: Array.from({ length: p.sets }, (_, i) => {
      const prior = done[Math.min(i, done.length - 1)];
      const load =
        p.targetLoad ??
        (prior?.load == null ? null : convertLoad(prior.load, prev!.unit, state.preferences.unit));
      return makeSet(p, load);
    }),
  };
}
export function beginWorkout(
  state: State,
  template: Template | null,
  now = Date.now(),
  date = localDate(),
  entryMode: Workout['entryMode'] = 'live',
): Workout {
  if (state.active) throw Error('Finish or resume your current workout first.');
  const exercises = template?.exercises.map((p) => workoutExercise(state, p, date)) ?? [];
  const w: Workout = {
    entryMode,
    id: id(),
    templateId: template?.id ?? null,
    name: template?.name ?? (entryMode === 'retrospective' ? 'Past workout' : 'Unplanned workout'),
    date,
    startedAt: entryMode === 'retrospective' ? Date.parse(date + 'T12:00:00') : now,
    endedAt: null,
    status: 'active',
    clock: { elapsedMs: 0, runningSince: entryMode === 'live' ? now : null },
    rest: null,
    notes: '',
    exercises,
    focusId: exercises[0]?.id ?? null,
  };
  state.active = w;
  return w;
}
export function nextPending(w: Workout) {
  for (const ex of w.exercises) {
    const set = ex.sets.find((s) => s.status === 'pending');
    if (set) return { exercise: ex, set };
  }
  return null;
}
export function completeSet(
  state: State,
  exerciseId: string,
  setId: string,
  status: 'completed' | 'skipped',
  now = Date.now(),
) {
  const w = state.active;
  if (!w) throw Error('No active workout.');
  const ex = w.exercises.find((e) => e.id === exerciseId)!;
  const set = ex.sets.find((s) => s.id === setId)!;
  if (set.status !== 'pending') return;
  if (status === 'completed') {
    if (ex.metric === 'reps' && (set.reps === null || set.reps < 1))
      throw Error('Enter the repetitions you completed.');
    if (ex.metric === 'duration' && (set.durationSec === null || set.durationSec <= 0))
      throw Error('Enter the time you completed.');
    if (ex.metric === 'distance' && (set.distanceM === null || set.distanceM <= 0))
      throw Error('Enter the distance you completed.');
    if (ex.loadMode !== 'bodyweight' && set.load === null)
      throw Error('Enter the load used; zero is allowed when appropriate.');
  }
  set.status = status;
  set.completedAt = status === 'completed' ? now : null;
  set.source = 'entered';
  if (status === 'completed')
    for (const upcoming of ex.sets)
      if (upcoming.status === 'pending' && upcoming.load === null) upcoming.load = set.load;
  const next = nextPending(w);
  w.focusId = next?.exercise.id ?? ex.id;
  w.rest =
    status === 'completed' &&
    w.entryMode === 'live' &&
    state.preferences.autoRest &&
    ex.prescription.restSec > 0 &&
    next
      ? {
          durationSec: ex.prescription.restSec,
          remainingMs: ex.prescription.restSec * 1000,
          runningSince: now,
          label: ex.name,
        }
      : null;
}
export function finishWorkout(state: State, now = Date.now()) {
  const w = state.active;
  if (!w) throw Error('No active workout.');
  if (!w.exercises.some((e) => e.sets.some((s) => s.status === 'completed')))
    throw Error('Complete at least one set before saving a workout.');
  for (const ex of w.exercises)
    for (const set of ex.sets) if (set.status === 'pending') set.status = 'skipped';
  pauseClock(w.clock, now);
  w.rest = null;
  w.status = 'completed';
  w.endedAt = w.entryMode === 'retrospective' ? w.startedAt + w.clock.elapsedMs : now;
  state.workouts.unshift(w);
  state.active = null;
}
export function estimateTemplate(t: Template, exercises: Exercise[]) {
  const work = t.exercises.reduce((sum, p) => {
    const ex = exercises.find((e) => e.id === p.exerciseId);
    return (
      sum +
      p.sets *
        (ex?.metric === 'duration' ? (p.durationSec ?? 60) : ex?.metric === 'distance' ? 40 : 45) +
      p.sets * p.restSec
    );
  }, 0);
  return work - (t.exercises.at(-1)?.restSec ?? 0) + Math.max(0, t.exercises.length - 1) * 60;
}
export function estimateRemaining(w: Workout, now = Date.now()) {
  const todo = w.exercises.flatMap((ex) =>
    ex.sets.filter((s) => s.status === 'pending').map((s) => ({ ex, s })),
  );
  if (!todo.length) return 0;
  const base =
    todo.reduce(
      (sum, { ex, s }, i) =>
        sum +
        (ex.metric === 'duration' ? (s.durationSec ?? 60) : ex.metric === 'distance' ? 40 : 45) +
        (i === todo.length - 1 ? 0 : ex.prescription.restSec),
      0,
    ) +
    remaining(w.rest, now) / 1000;
  const completed = w.exercises.reduce(
    (n, e) => n + e.sets.filter((s) => s.status === 'completed').length,
    0,
  );
  // Blend a conservative pacing adjustment after enough observed sets; avoid false precision.
  const plannedDone = w.exercises.reduce(
    (n, e) =>
      n + e.sets.filter((s) => s.status === 'completed').length * (45 + e.prescription.restSec),
    0,
  );
  const pace =
    completed >= 3 && plannedDone
      ? Math.max(0.7, Math.min(1.5, elapsed(w.clock, now) / 1000 / plannedDone))
      : 1;
  return Math.round(base * pace + Math.max(0, new Set(todo.map((t) => t.ex.id)).size - 1) * 60);
}
export function meaningfulVolume(ex: WorkoutExercise) {
  if (ex.metric !== 'reps' || ex.loadMode !== 'external') return null;
  const sets = ex.sets.filter(
    (s) => s.status === 'completed' && s.source === 'entered' && s.load !== null && s.reps !== null,
  );
  return sets.length ? sets.reduce((v, s) => v + s.load! * s.reps!, 0) : null;
}
export function suggestion(
  state: State,
  exerciseId: string,
): { kind: 'increase' | 'reduce' | 'hold'; message: string } | null {
  const history = state.workouts
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt)
    .flatMap((w) =>
      w.exercises.filter(
        (e) => e.exerciseId === exerciseId && e.sets.some((s) => s.status === 'completed'),
      ),
    )
    .slice(0, 2);
  const latest = history[0];
  if (!latest || latest.metric !== 'reps' || latest.loadMode !== 'external') return null;
  if (history.some((e) => e.sets.some((s) => s.source === 'legacy-target')))
    return {
      kind: 'hold',
      message:
        'Legacy reps were targets rather than measured results. Record actual reps and optional RIR in new workouts before using progression suggestions.',
    };
  if (
    history.some(
      (e) =>
        e.feedback.pain ||
        e.feedback.discomfort ||
        e.sets.some((s) => s.feedback.pain || s.feedback.discomfort),
    )
  )
    return {
      kind: 'hold',
      message:
        'Pain or discomfort was recorded. Review your notes before changing the load. This is not an injury assessment.',
    };
  const sets = latest.sets.filter((s) => s.status === 'completed');
  const sameLoad = sets.length > 0 && sets.every((s) => s.load !== null && s.load === sets[0].load);
  if (
    sameLoad &&
    sets[0].load! > 0 &&
    sets.length >= latest.prescription.sets &&
    sets.length === latest.sets.length &&
    sets.every(
      (s) =>
        s.reps !== null && s.reps >= latest.prescription.repMax && s.rir !== null && s.rir >= 2,
    )
  )
    return {
      kind: 'increase',
      message: `All sets reached the top of the range with at least 2 reps left. Consider the smallest available load increase next time, if technique felt controlled.`,
    };
  if (
    history.length === 2 &&
    history.every(
      (e) =>
        e.sets.length >= e.prescription.sets &&
        e.sets.every((s) => s.status === 'completed') &&
        e.sets.some((s) => s.reps !== null && s.reps < e.prescription.repMin),
    )
  )
    return {
      kind: 'reduce',
      message:
        'You missed the bottom of the rep range in two recent sessions. Consider a smaller load, or repeat the load after more recovery.',
    };
  return {
    kind: 'hold',
    message:
      'Repeat a manageable load and build controlled reps within your target range. Completion alone does not call for more weight.',
  };
}
export function addWorkoutExercise(state: State, w: Workout, exerciseId: string) {
  const ex = workoutExercise(state, prescription(exerciseId, state.exercises), w.date);
  w.exercises.push(ex);
  if (!w.focusId) w.focusId = ex.id;
  return ex;
}
