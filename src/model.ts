export type Unit = 'lb' | 'kg';
export type Pattern =
  | 'squat'
  | 'hinge'
  | 'horizontal push'
  | 'vertical push'
  | 'horizontal pull'
  | 'vertical pull'
  | 'carry'
  | 'core'
  | 'other';
export type Metric = 'reps' | 'duration' | 'distance';
export type LoadMode = 'external' | 'bodyweight' | 'assisted';
export interface IllustrationMedia {
  asset: string;
  alt: string;
  kind: 'illustration';
}
export interface PhotoFrame {
  asset: string;
  alt: string;
  label: string;
  caption: string;
}
export interface PhotoMedia {
  kind: 'photos';
  frames: [PhotoFrame, PhotoFrame];
  attribution: { name: string; url: string; license: 'Unlicense'; revision: string };
}
export type Media = IllustrationMedia | PhotoMedia;
export interface Exercise {
  id: string;
  name: string;
  category: string;
  pattern: Pattern;
  primary: string[];
  secondary: string[];
  equipment: string[];
  instructions: string;
  setup: string;
  cues: string;
  restSec: number;
  beginnerReps: [number, number];
  metric: Metric;
  loadMode: LoadMode;
  loadBasis: string;
  personalSetup: string;
  userNotes: string;
  media: Media | null;
  custom: boolean;
}
export interface Prescription {
  id: string;
  exerciseId: string;
  sets: number;
  repMin: number;
  repMax: number;
  restSec: number;
  targetLoad: number | null;
  durationSec: number | null;
  distanceM: number | null;
  setupNotes: string;
  instructions: string;
}
export interface Template {
  id: string;
  name: string;
  notes: string;
  exercises: Prescription[];
}
export interface Feedback {
  pain: boolean;
  discomfort: boolean;
  tags: string[];
  note: string;
}
export interface SetResult {
  id: string;
  load: number | null;
  reps: number | null;
  rir: number | null;
  durationSec: number | null;
  distanceM: number | null;
  status: 'pending' | 'completed' | 'skipped';
  completedAt: number | null;
  feedback: Feedback;
  source: 'entered' | 'legacy-target';
}
export interface WorkoutExercise {
  id: string;
  exerciseId: string;
  name: string;
  metric: Metric;
  loadMode: LoadMode;
  loadBasis: string;
  unit: Unit;
  prescription: Prescription;
  setupNotes: string;
  personalSetup: string;
  instructions: string;
  feedback: Feedback;
  sets: SetResult[];
}
export interface Clock {
  elapsedMs: number;
  runningSince: number | null;
}
export interface RestClock {
  durationSec: number;
  remainingMs: number;
  runningSince: number | null;
  label: string;
}
export interface Workout {
  entryMode: 'live' | 'retrospective';
  id: string;
  templateId: string | null;
  name: string;
  date: string;
  startedAt: number;
  endedAt: number | null;
  status: 'active' | 'completed';
  clock: Clock;
  rest: RestClock | null;
  notes: string;
  exercises: WorkoutExercise[];
  focusId: string | null;
}
export interface Profile {
  heightCm: number | null;
  experience: 'beginner' | 'intermediate' | 'experienced';
  goal: 'strength' | 'hypertrophy' | 'fitness' | 'mixed';
  equipment: string;
  notes: string;
}
export interface BodyEntry {
  id: string;
  date: string;
  weight: number;
  unit: Unit;
}
export interface Measurement {
  id: string;
  date: string;
  name: string;
  valueCm: number;
}
export interface State {
  schemaVersion: 2;
  profile: Profile;
  bodyweight: BodyEntry[];
  measurements: Measurement[];
  preferences: { unit: Unit; autoRest: boolean };
  exercises: Exercise[];
  templates: Template[];
  workouts: Workout[];
  active: Workout | null;
  legacy: unknown | null;
}
export interface Backup {
  app: 'liftlog';
  schemaVersion: 2;
  exportedAt: string;
  data: State;
}
export const id = () => crypto.randomUUID();
export const localDate = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const feedback = (): Feedback => ({ pain: false, discomfort: false, tags: [], note: '' });
