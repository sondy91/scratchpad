import './style.css';
import { exerciseGuide, changeGuideFrame, rememberGuideDisclosure } from './exercise-guide';
import {
  Store,
  BrowserBackend,
  AndroidBackend,
  native,
  savePortable,
  readPortable,
  portableState,
} from './storage';
import {
  type State,
  type Workout,
  type Template,
  type Exercise,
  type Feedback,
  id,
  localDate,
} from './model';
import { exampleTemplate, prescription } from './catalog';
import {
  beginWorkout,
  completeSet,
  finishWorkout,
  addWorkoutExercise,
  elapsed,
  remaining,
  fmtTime,
  toggleClock,
  toggleRest,
  resetRest,
  startRest,
  adjustRest,
  estimateRemaining,
  convertLoad,
  makeSet,
} from './domain';
import {
  h,
  button,
  field,
  select,
  empty,
  planView,
  templateForm,
  workoutView,
  historyView,
  historyDetail,
  exerciseCard,
  dateLabel,
  minutes,
} from './view';

const root = document.querySelector<HTMLDivElement>('#app')!;
const notice = document.querySelector<HTMLDivElement>('#notice')!;
const store = new Store(native ? new AndroidBackend() : new BrowserBackend());
let tab = 'plan',
  historyMode = 'Workouts',
  historyExercise = '',
  editingWorkoutId: string | null = null;
let editingTemplate: Template | null = null,
  pickerTarget: 'template' | 'workout' | null = null,
  restoreCandidate: State | null = null;
let dialog: HTMLDialogElement | null = null,
  notices: ReturnType<typeof setTimeout>,
  pendingSaves = 0,
  failedSave = false;
function toast(message: string, error = false) {
  notice.textContent = message;
  notice.className = `visible ${error ? 'error' : ''}`;
  clearTimeout(notices);
  notices = setTimeout(() => (notice.className = ''), error ? 12000 : 5000);
}
function saveStatus() {
  const el = document.querySelector('#save-state');
  if (el) {
    el.textContent = pendingSaves
      ? 'Saving…'
      : failedSave
        ? 'Save failed · retry your change'
        : 'Saved locally';
    el.className = `save-state ${failedSave ? 'error' : ''}`;
  }
}
async function act(change: (s: State) => void, rerender = true, checkpoint = false) {
  pendingSaves++;
  saveStatus();
  try {
    await store.dispatch(change, checkpoint);
    failedSave = false;
    if (rerender) render();
    return true;
  } catch (e) {
    failedSave = true;
    toast(
      e instanceof Error ? e.message : 'Could not save. Keep the app open and try again.',
      true,
    );
    return false;
  } finally {
    pendingSaves--;
    saveStatus();
  }
}
function current(s = store.state, workoutId = editingWorkoutId ?? s.active?.id): Workout {
  const w = s.active?.id === workoutId ? s.active : s.workouts.find((w) => w.id === workoutId);
  if (!w) throw Error('No workout is open.');
  return w;
}
function closeDialog() {
  dialog?.close();
  dialog?.remove();
  dialog = null;
}
function openDialog(title: string, html: string) {
  closeDialog();
  dialog = document.createElement('dialog');
  dialog.innerHTML = `<div class="row dialog-header"><h2>${h(title)}</h2>${button('Close', 'close-dialog')}</div><div class="dialog-content">${html}</div>`;
  document.body.append(dialog);
  dialog.addEventListener('cancel', () => {
    const old = dialog;
    dialog = null;
    old?.remove();
  });
  dialog.showModal();
}
function go(next: string) {
  closeDialog();
  pickerTarget = null;
  tab = next;
  editingWorkoutId = null;
  render();
  window.scrollTo(0, 0);
}
function render() {
  const s = store.state;
  const body =
    tab === 'plan'
      ? planView(s)
      : tab === 'workout'
        ? s.active
          ? workoutView(s, s.active)
          : `${empty('No active workout. Start a template or begin a blank workout.')}${button('+ Start blank workout', 'blank', '', 'primary')}`
        : tab === 'history'
          ? editingWorkoutId
            ? workoutView(s, current(), true)
            : historyView(s, historyMode, historyExercise)
          : tab === 'library'
            ? libraryView()
            : tab === 'profile'
              ? profileView()
              : dataView();
  const lastWeight = s.bodyweight.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
  root.innerHTML = `<header><div class="header-inner"><div><h1>LIFTLOG</h1><div class="header-sub">STRENGTH LOG · PRIVATE & LOCAL</div><div id="save-state" class="save-state">Saved locally</div></div>${button(lastWeight ? `${convertLoad(lastWeight.weight, lastWeight.unit, s.preferences.unit)} ${s.preferences.unit} · Profile` : 'Your profile', 'go', 'data-tab="profile"', 'quiet')}</div><nav aria-label="Main navigation">${[
    ['plan', 'Plan'],
    ['workout', s.active ? 'Workout •' : 'Workout'],
    ['history', 'History'],
    ['library', 'Exercises'],
    ['data', 'Data'],
  ]
    .map(([key, label]) =>
      button(
        label,
        'go',
        `data-tab="${key}" ${tab === key ? 'aria-current="page"' : ''}`,
        tab === key ? 'active' : '',
      ),
    )
    .join(
      '',
    )}</nav></header><main>${s.active && tab !== 'workout' ? `<div class="row card next"><strong>${h(s.active.name)}</strong>${button('Resume', 'go', 'data-tab="workout"', 'primary')}</div>` : ''}${body}</main><div id="rest-slot"></div>`;
  saveStatus();
  tick();
}
function libraryView() {
  return `<div class="row"><div><div class="eyebrow">MOVEMENT LIBRARY</div><h2>Know your next move.</h2></div>${button('+ Custom', 'new-exercise')}</div><label>Search name, equipment, muscle, or pattern<input id="library-search" type="search" placeholder="Squat, dumbbell, back…"></label>${store.state.exercises.map(exerciseCard).join('')}`;
}
function profileView() {
  const s = store.state;
  return `<div class="eyebrow">YOUR STARTING POINT</div><h2>A profile that changes with you.</h2><p class="muted">Everything stays on this device. All fields are optional.</p><form id="profile-form" class="card"><div class="grid">${field('Height (cm)', 'heightCm', s.profile.heightCm, 'number', 'min="1" max="300" step="any"')}${select('Training experience', 'experience', s.profile.experience, ['beginner', 'intermediate', 'experienced'])}${select('Primary goal', 'goal', s.profile.goal, ['strength', 'hypertrophy', 'fitness', 'mixed'])}${select('Preferred load unit', 'unit', s.preferences.unit, ['lb', 'kg'])}</div>${field('Available equipment', 'equipment', s.profile.equipment)}<label>Notes<textarea name="notes">${h(s.profile.notes)}</textarea></label><label class="check"><input type="checkbox" name="autoRest" ${s.preferences.autoRest ? 'checked' : ''}> Start rest automatically after a saved set</label><button type="submit" class="primary">Save profile</button></form><h3>Bodyweight history</h3><form id="bodyweight-form" class="card"><div class="grid">${field('Date', 'date', localDate(), 'date', 'required')}${field(`Weight (${s.preferences.unit})`, 'weight', '', 'number', 'min="0.01" max="1500" step="any" required')}</div><button type="submit">Add bodyweight entry</button></form>${s.bodyweight
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(
      (e) =>
        `<div class="row card"><span>${dateLabel(e.date)} · ${e.weight} ${e.unit}</span>${button('Remove', 'remove-bodyweight', `data-id="${e.id}"`, 'quiet danger')}</div>`,
    )
    .join(
      '',
    )}<h3>Optional measurements</h3><form id="measurement-form" class="card"><div class="grid">${field('Date', 'date', localDate(), 'date', 'required')}${field('Measurement (e.g. waist)', 'name', '', 'text', 'required maxlength="120"')}${field('Value (cm)', 'value', '', 'number', 'min="0.01" max="1000" step="any" required')}</div><button type="submit">Add measurement</button></form>${s.measurements
    .slice()
    .sort((a, b) => b.date.localeCompare(a.date))
    .map(
      (e) =>
        `<div class="row card"><span>${dateLabel(e.date)} · ${h(e.name)}: ${e.valueCm} cm</span>${button('Remove', 'remove-measurement', `data-id="${e.id}"`, 'quiet danger')}</div>`,
    )
    .join('')}`;
}
function dataView() {
  const s = store.state;
  return `<div class="eyebrow">YOUR DATA, YOUR DEVICE</div><h2>Keep a copy you control.</h2><article class="card"><h3>Export & backup</h3><p>A readable JSON file includes your profile, exercises, templates, workout and set history, notes, bodyweight, preferences, and any active workout.</p><p class="muted">${s.workouts.length} workouts · ${s.templates.length} templates · ${s.exercises.length} exercises. Save a backup somewhere you control before uninstalling or clearing app data.</p>${button('Export backup', 'export', '', 'primary')}<p class="muted">There are no accounts, analytics trackers, or cloud sync. Uninstalling removes this app’s local data.</p></article><article class="card"><h3>Import & restore</h3><p>Import a LiftLog backup or a Strength Log v4 JSON export. A preview appears before replacement. Your current data is kept as a local recovery snapshot.</p>${button('Choose backup to restore', 'import')}<p class="muted">The original HTML’s browser storage cannot be read directly by the Android app. Export from the old app, then import the JSON here.</p></article><article class="card"><h3>Local recovery snapshot</h3><p class="muted">The previous state is retained before finishing a workout, importing a backup, or deleting history. This stays inside the app and is not a portable backup.</p>${button('Review recovery snapshot', 'recovery')}</article><details class="card"><summary>Export format</summary><p class="muted">LiftLog schema version 2 (imports versions 1 and 2). UTF-8 JSON with app, schemaVersion, exportedAt, and data fields. Instructions and bundled media references are included. Custom media uploads are not supported in this version.</p></details>`;
}
function tick() {
  const s = store.state,
    w = s.active;
  document
    .querySelectorAll('[data-clock]')
    .forEach((el) => (el.textContent = w ? fmtTime(elapsed(w.clock)) : '00:00'));
  const estimate = document.querySelector('[data-estimate]');
  if (estimate && w) {
    const sec = estimateRemaining(w);
    estimate.textContent = `${minutes(sec)} remaining · approximate finish ${new Date(Date.now() + sec * 1000).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`;
  }
  const slot = document.querySelector('#rest-slot');
  if (!slot) return;
  if (!w?.rest) {
    slot.innerHTML = '';
    return;
  }
  const rest = w.rest,
    ms = remaining(rest);
  if (!slot.hasChildNodes())
    slot.innerHTML = `<aside class="rest-bar" aria-label="Rest timer"><div class="row"><div><div class="eyebrow" id="rest-name"></div><span id="rest-message"></span></div><strong class="rest-number" id="rest-number" role="timer"></strong></div><div class="actions">${button('−15s', 'rest-adjust', 'data-delta="-15" aria-label="Subtract 15 seconds"')}${button('+15s', 'rest-adjust', 'data-delta="15" aria-label="Add 15 seconds"')}${button('Pause', 'rest-toggle', 'id="rest-toggle"')}${button('Reset', 'rest-reset')}${button('Skip', 'rest-skip')}</div></aside>`;
  document.querySelector('#rest-name')!.textContent = `Rest · ${rest.label}`;
  document.querySelector('#rest-number')!.textContent = fmtTime(ms);
  document.querySelector('#rest-message')!.textContent =
    ms <= 0
      ? 'Ready for your next set'
      : rest.runningSince === null
        ? 'Paused'
        : 'Up next: your next unfinished set';
  document.querySelector('#rest-toggle')!.textContent =
    rest.runningSince === null ? 'Resume' : 'Pause';
}
function showPicker(target: 'template' | 'workout') {
  pickerTarget = target;
  openDialog(
    'Add an exercise',
    `<label>Search exercises<input id="picker-search" type="search" placeholder="Name, equipment, or movement"></label><div>${store.state.exercises.map((ex) => `<button class="picker-item" type="button" data-action="pick-exercise" data-id="${h(ex.id)}" data-search="${h([ex.name, ex.pattern, ...ex.equipment].join(' ').toLowerCase())}">${h(ex.name)}<small>${h(ex.pattern)} · ${h(ex.equipment.join(', '))}</small></button>`).join('')}</div>${button('+ Create a custom exercise', 'new-exercise')}`,
  );
}
function showTemplate() {
  if (editingTemplate)
    openDialog('Edit workout template', templateForm(editingTemplate, store.state));
}
function captureTemplate() {
  if (!editingTemplate) return;
  const form = document.querySelector<HTMLFormElement>('#template-form');
  if (!form) return;
  const data = new FormData(form);
  editingTemplate.name = String(data.get('name') || 'New workout');
  editingTemplate.notes = String(data.get('notes') || '');
  for (const p of editingTemplate.exercises) {
    const ex = store.state.exercises.find((e) => e.id === p.exerciseId)!;
    p.sets = Number(data.get(p.id + '-sets'));
    p.repMin = ex.metric === 'reps' ? Number(data.get(p.id + '-min')) : 8;
    p.repMax = ex.metric === 'reps' ? Number(data.get(p.id + '-max')) : 12;
    p.restSec = Number(data.get(p.id + '-rest'));
    const load = data.get(p.id + '-load');
    p.targetLoad = load === '' ? null : Number(load);
    if (ex.metric === 'duration') p.durationSec = Number(data.get(p.id + '-target'));
    if (ex.metric === 'distance') p.distanceM = Number(data.get(p.id + '-target'));
    p.setupNotes = String(data.get(p.id + '-setup') || '');
    p.instructions = String(data.get(p.id + '-instructions') || '');
  }
}
function showExercise(ex: Exercise) {
  pickerTarget = null;
  openDialog(
    ex.name,
    `<div class="eyebrow">${h(ex.pattern)} · ${h(ex.category)}</div>${exerciseGuide(ex, `library:${ex.id}`)}<p><strong>Primary:</strong> ${h(ex.primary.join(', ') || 'Not specified')}</p><p><strong>Secondary:</strong> ${h(ex.secondary.join(', ') || 'Not specified')}</p><p><strong>Equipment:</strong> ${h(ex.equipment.join(', '))}</p><p class="muted">Default rest: ${ex.restSec}s · beginner rep range: ${ex.beginnerReps.join('–')} · load: ${h(ex.loadBasis)}</p><form id="exercise-notes-form" data-id="${h(ex.id)}">${field('Personal setup · remembered next time', 'setup', ex.personalSetup)}<label>Your notes<textarea name="notes">${h(ex.userNotes)}</textarea></label><button type="submit" class="primary">Save exercise notes</button></form>`,
  );
}
function newExercise() {
  openDialog(
    'Create an exercise',
    `<form id="exercise-form">${field('Exercise name', 'name', '', 'text', 'required maxlength="120"')}${select('Movement pattern', 'pattern', 'other', ['squat', 'hinge', 'horizontal push', 'vertical push', 'horizontal pull', 'vertical pull', 'carry', 'core', 'other'])}${field('Category', 'category', 'Strength')}${field('Primary muscles (comma separated)', 'primary', '')}${field('Secondary muscles (comma separated)', 'secondary', '')}${field('Equipment (comma separated)', 'equipment', '')}${select('Record', 'metric', 'reps', ['reps', 'duration', 'distance'])}${select('Load type', 'loadMode', 'external', ['external', 'bodyweight', 'assisted'])}${field('Load basis (e.g. per hand, total, machine stack)', 'loadBasis', 'total')}${field('Default rest seconds', 'rest', '90', 'number', 'min="0" max="3600" required')}<div class="grid">${field('Beginner minimum reps', 'min', '8', 'number', 'min="1" max="1000" required')}${field('Beginner maximum reps', 'max', '12', 'number', 'min="1" max="1000" required')}</div>${field('General setup', 'setup', '')}<label>Instructions<textarea name="instructions"></textarea></label>${field('Safety / form cues', 'cues', '')}<button class="primary" type="submit">Save custom exercise</button></form>`,
  );
}
function restorePreview(next: State) {
  restoreCandidate = next;
  openDialog(
    'Review restore',
    `<p>This backup contains <strong>${next.workouts.length} workouts</strong>, ${next.templates.length} templates, ${next.bodyweight.length} bodyweight entries, and ${next.active ? 'an active workout' : 'no active workout'}.</p><p>Restoring replaces the current profile and training data. Your current data will be retained as the local recovery snapshot.</p><div class="actions">${button('Restore this backup', 'confirm-restore', '', 'primary')}${button('Cancel', 'close-dialog')}</div>`,
  );
}
function move<T>(items: T[], index: number, direction: number) {
  const next = index + direction;
  if (index >= 0 && next >= 0 && next < items.length)
    [items[index], items[next]] = [items[next], items[index]];
}

document.addEventListener('toggle', rememberGuideDisclosure, true);

document.addEventListener('click', async (event) => {
  const el = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  if (!el) return;
  if (el.dataset.action === 'media-frame') {
    changeGuideFrame(el);
    return;
  }
  const action = el.dataset.action!,
    key = el.dataset.id ?? '',
    exId = el.dataset.ex ?? '',
    setId = el.dataset.set ?? '';
  const targetWorkoutId = editingWorkoutId ?? store.state.active?.id;
  if (el.disabled) return;
  if (action === 'complete-set') {
    const section = el.closest('section');
    if (section && ![...section.querySelectorAll('input')].every((input) => input.reportValidity()))
      return;
  }
  el.disabled = true;
  try {
    switch (action) {
      case 'go':
        await store.flush();
        go(el.dataset.tab!);
        break;
      case 'close-dialog':
        closeDialog();
        break;
      case 'example':
        if (
          await act((s) => {
            s.templates.push(exampleTemplate(el.dataset.example!, s.exercises));
          })
        )
          toast('Template added. Edit it to suit your equipment and schedule.');
        break;
      case 'new-template':
        editingTemplate = { id: id(), name: 'New workout', notes: '', exercises: [] };
        showTemplate();
        break;
      case 'edit-template':
        editingTemplate = structuredClone(store.state.templates.find((t) => t.id === key)!);
        showTemplate();
        break;
      case 'delete-template':
        if (confirm('Delete this template? Completed workouts will remain in history.'))
          await act(
            (s) => {
              s.templates = s.templates.filter((t) => t.id !== key);
            },
            true,
            true,
          );
        break;
      case 'template-add':
        captureTemplate();
        showPicker('template');
        break;
      case 'remove-template-ex':
        captureTemplate();
        editingTemplate!.exercises = editingTemplate!.exercises.filter((p) => p.id !== key);
        showTemplate();
        break;
      case 'move-template':
        captureTemplate();
        move(
          editingTemplate!.exercises,
          editingTemplate!.exercises.findIndex((p) => p.id === key),
          Number(el.dataset.dir),
        );
        showTemplate();
        break;
      case 'blank':
      case 'past':
      case 'start': {
        if (store.state.active) {
          go('workout');
          break;
        }
        if (
          await act((s) => {
            beginWorkout(
              s,
              action === 'start' ? s.templates.find((t) => t.id === key)! : null,
              Date.now(),
              localDate(),
              action === 'past' ? 'retrospective' : 'live',
            );
          }, false)
        ) {
          go('workout');
        }
        break;
      }
      case 'workout-add':
        showPicker('workout');
        break;
      case 'pick-exercise': {
        if (pickerTarget === 'template') {
          editingTemplate!.exercises.push(prescription(key, store.state.exercises));
          showTemplate();
        } else if (
          await act((s) => {
            const w = current(s, targetWorkoutId),
              ex = addWorkoutExercise(s, w, key);
            if (w.status === 'completed') for (const set of ex.sets) set.status = 'skipped';
            w.focusId = ex.id;
          }, false)
        ) {
          closeDialog();
          render();
        }
        break;
      }
      case 'new-exercise':
        if (!el.closest('dialog')) pickerTarget = null;
        newExercise();
        break;
      case 'exercise-details':
        showExercise(store.state.exercises.find((e) => e.id === key)!);
        break;
      case 'clock-toggle':
        await act((s) => {
          toggleClock(s.active!.clock);
        });
        break;
      case 'clock-reset':
        if (confirm('Reset the workout stopwatch? Your recorded sets will remain.'))
          await act((s) => {
            s.active!.clock = { elapsedMs: 0, runningSince: Date.now() };
          });
        break;
      case 'rest-toggle':
        await act((s) => {
          if (s.active?.rest) toggleRest(s.active.rest);
        }, false);
        tick();
        break;
      case 'manual-rest':
        await act((s) => startRest(current(s, targetWorkoutId), exId), false);
        tick();
        break;
      case 'rest-reset':
        await act((s) => {
          if (s.active?.rest) resetRest(s.active.rest);
        }, false);
        tick();
        break;
      case 'rest-adjust':
        await act((s) => {
          if (s.active?.rest) adjustRest(s.active.rest, Number(el.dataset.delta));
        }, false);
        tick();
        break;
      case 'rest-skip':
        await act((s) => {
          if (s.active) s.active.rest = null;
        }, false);
        tick();
        break;
      case 'adjust-load':
        await act((s) => {
          const e = current(s, targetWorkoutId).exercises.find((e) => e.id === exId)!,
            set = e.sets.find((x) => x.id === setId)!;
          const step = e.unit === 'lb' ? 2.5 : 1;
          set.load = Math.max(
            0,
            Math.round(((set.load ?? 0) + step * Number(el.dataset.delta)) * 100) / 100,
          );
        });
        break;
      case 'complete-set':
      case 'skip-set': {
        if (editingWorkoutId) throw Error('Use the fields to edit saved results.');
        const oldFocus = store.state.active?.focusId;
        if (
          (await act((s) =>
            completeSet(s, exId, setId, action === 'complete-set' ? 'completed' : 'skipped'),
          )) &&
          oldFocus !== store.state.active?.focusId
        )
          document
            .querySelector('.exercise.next')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      }
      case 'undo-set':
        await act((s) => {
          const w = current(s, targetWorkoutId);
          if (w.status === 'completed') {
            const set = w.exercises.find((e) => e.id === exId)!.sets.find((x) => x.id === setId)!;
            set.status = set.status === 'skipped' ? 'completed' : 'skipped';
            set.source = 'entered';
            set.completedAt = set.status === 'completed' ? w.startedAt : null;
          } else {
            const set = w.exercises.find((e) => e.id === exId)!.sets.find((x) => x.id === setId)!;
            set.status = 'pending';
            set.completedAt = null;
            w.focusId = exId;
            w.rest = null;
          }
        });
        break;
      case 'add-set':
        await act((s) => {
          const w = current(s, targetWorkoutId),
            e = w.exercises.find((e) => e.id === exId)!,
            prev = e.sets.at(-1);
          const next = makeSet(e.prescription, prev?.load ?? null);
          if (w.status === 'completed') {
            next.status = 'skipped';
          }
          e.sets.push(next);
          w.focusId = e.id;
        });
        break;
      case 'remove-set':
        if (confirm('Remove this set and its recorded result?'))
          await act((s) => {
            const e = current(s, targetWorkoutId).exercises.find((e) => e.id === exId)!;
            if (e.sets.length <= 1) throw Error('Keep at least one set, or remove the exercise.');
            e.sets = e.sets.filter((x) => x.id !== setId);
          });
        break;
      case 'remove-workout-ex':
        if (confirm('Remove this exercise and its sets from the workout?'))
          await act((s) => {
            const w = current(s, targetWorkoutId);
            w.exercises = w.exercises.filter((e) => e.id !== exId);
            w.focusId = w.exercises[0]?.id ?? null;
          });
        break;
      case 'move-workout-ex':
        await act((s) => {
          const w = current(s, targetWorkoutId);
          move(
            w.exercises,
            w.exercises.findIndex((e) => e.id === exId),
            Number(el.dataset.dir),
          );
        });
        break;
      case 'finish': {
        const w = current(),
          pending = w.exercises.some((e) => e.sets.some((x) => x.status === 'pending'));
        if (pending && !confirm('Finish now? Unfinished sets will be saved as skipped.')) break;
        if (await act((s) => finishWorkout(s), false, true)) {
          go('history');
          toast('Workout saved. Nice work showing up.');
        }
        break;
      }
      case 'discard':
        if (confirm('Discard this active workout? Completed history will remain.'))
          await act(
            (s) => {
              s.active = null;
            },
            true,
            true,
          );
        break;
      case 'history-mode':
        historyMode = el.dataset.mode!;
        render();
        break;
      case 'view-history':
        openDialog(
          'Workout history',
          historyDetail(store.state.workouts.find((w) => w.id === key)!),
        );
        break;
      case 'edit-history':
        closeDialog();
        tab = 'history';
        editingWorkoutId = key;
        render();
        break;
      case 'close-history-edit':
        await store.flush();
        editingWorkoutId = null;
        render();
        break;
      case 'delete-history':
        if (confirm('Delete this saved workout? A local recovery snapshot will be kept.'))
          if (
            await act(
              (s) => {
                s.workouts = s.workouts.filter((w) => w.id !== key);
              },
              true,
              true,
            )
          )
            closeDialog();
        break;
      case 'remove-bodyweight':
        if (confirm('Remove this bodyweight entry?'))
          await act(
            (s) => {
              s.bodyweight = s.bodyweight.filter((e) => e.id !== key);
            },
            true,
            true,
          );
        break;
      case 'remove-measurement':
        if (confirm('Remove this measurement?'))
          await act(
            (s) => {
              s.measurements = s.measurements.filter((e) => e.id !== key);
            },
            true,
            true,
          );
        break;
      case 'export':
        await store.flush();
        if (failedSave) throw Error('A recent change did not save. Retry it before exporting.');
        toast(await savePortable(portableState(store.state)));
        break;
      case 'import':
        restorePreview(await readPortable());
        break;
      case 'recovery':
        restorePreview(await store.recover());
        break;
      case 'confirm-restore':
        if (restoreCandidate) {
          await store.replace(restoreCandidate);
          restoreCandidate = null;
          closeDialog();
          editingWorkoutId = null;
          render();
          toast('Backup restored.');
        }
        break;
    }
  } catch (error) {
    toast(
      error instanceof Error
        ? error.message
        : 'Something went wrong. Your data has not been replaced.',
      true,
    );
  } finally {
    el.disabled = false;
  }
});

document.addEventListener('input', (event) => {
  const input = event.target as HTMLInputElement;
  const value = input.value;
  const targetWorkoutId = editingWorkoutId ?? store.state.active?.id;
  if (input.id === 'library-search' || input.id === 'picker-search') {
    const selector = input.id === 'library-search' ? '.library-ex' : '.picker-item';
    document
      .querySelectorAll<HTMLElement>(selector)
      .forEach((el) => (el.hidden = !el.dataset.search?.includes(value.toLowerCase())));
    return;
  }
  if (input.dataset.setField) {
    if (!input.validity.valid) return;
    const name = input.dataset.setField as 'load' | 'reps' | 'rir' | 'durationSec' | 'distanceM',
      numeric = value === '' ? null : Number(value),
      exId = input.dataset.ex!,
      setId = input.dataset.set!;
    void act((s) => {
      current(s, targetWorkoutId)
        .exercises.find((e) => e.id === exId)!
        .sets.find((x) => x.id === setId)![name] = numeric;
    }, false);
    return;
  }
  if (input.hasAttribute('data-personal-setup')) {
    const exId = input.dataset.ex!;
    void act((s) => {
      const ex = current(s, targetWorkoutId).exercises.find((e) => e.id === exId)!;
      ex.personalSetup = value;
      s.exercises.find((e) => e.id === ex.exerciseId)!.personalSetup = value;
    }, false);
    return;
  }
  if (input.dataset.feedback) {
    const f = input.dataset.feedback,
      exId = input.dataset.ex!,
      setId = input.dataset.set;
    const checked = input.checked;
    void act((s) => {
      const ex = current(s, targetWorkoutId).exercises.find((e) => e.id === exId)!;
      const target: Feedback = setId ? ex.sets.find((x) => x.id === setId)!.feedback : ex.feedback;
      if (f === 'pain' || f === 'discomfort') target[f] = checked;
      else if (f === 'tag') target.tags = value ? [value] : [];
      else target.note = value;
    }, false);
    return;
  }
  if (input.dataset.workoutField) {
    const name = input.dataset.workoutField;
    if (!input.validity.valid || ((name === 'date' || name === 'name') && !value)) return;
    void act((s) => {
      const w = current(s, targetWorkoutId);
      if (name === 'duration') {
        w.clock = { elapsedMs: Number(value) * 60000, runningSince: null };
        if (w.status === 'completed') w.endedAt = w.startedAt + w.clock.elapsedMs;
      } else if (name === 'name' || name === 'date' || name === 'notes') {
        w[name] = value;
        if (name === 'date' && w.entryMode === 'retrospective') {
          w.startedAt = Date.parse(value + 'T12:00:00');
          if (w.status === 'completed') w.endedAt = w.startedAt + w.clock.elapsedMs;
        }
      }
    }, false);
  }
});
document.addEventListener('change', (event) => {
  const el = event.target as HTMLSelectElement;
  if (el.id === 'history-exercise') {
    historyExercise = el.value;
    render();
  }
});
document.addEventListener('submit', async (event) => {
  const form = event.target as HTMLFormElement;
  if (!form.id) return;
  event.preventDefault();
  if (!form.reportValidity()) return;
  const data = new FormData(form),
    get = (key: string) => String(data.get(key) ?? '');
  try {
    if (form.id === 'template-form') {
      captureTemplate();
      const t = structuredClone(editingTemplate!);
      if (t.exercises.some((p) => p.repMin > p.repMax))
        throw Error('Minimum reps must not exceed maximum reps.');
      if (
        await act((s) => {
          const i = s.templates.findIndex((x) => x.id === t.id);
          if (i < 0) s.templates.push(t);
          else s.templates[i] = t;
        })
      ) {
        editingTemplate = null;
        closeDialog();
        toast('Template saved.');
      }
    }
    if (form.id === 'profile-form') {
      if (
        await act((s) => {
          s.profile = {
            heightCm: get('heightCm') ? Number(get('heightCm')) : null,
            experience: get('experience') as State['profile']['experience'],
            goal: get('goal') as State['profile']['goal'],
            equipment: get('equipment'),
            notes: get('notes'),
          };
          const unit = get('unit') as State['preferences']['unit'];
          if (unit !== s.preferences.unit)
            for (const t of s.templates)
              for (const p of t.exercises)
                if (p.targetLoad !== null)
                  p.targetLoad = convertLoad(p.targetLoad, s.preferences.unit, unit);
          s.preferences = { unit, autoRest: data.has('autoRest') };
        })
      ) {
        toast('Profile saved. Existing recorded loads keep their units.');
      }
    }
    if (form.id === 'bodyweight-form')
      await act((s) => {
        s.bodyweight.push({
          id: id(),
          date: get('date'),
          weight: Number(get('weight')),
          unit: s.preferences.unit,
        });
      });
    if (form.id === 'measurement-form')
      await act((s) => {
        s.measurements.push({
          id: id(),
          date: get('date'),
          name: get('name'),
          valueCm: Number(get('value')),
        });
      });
    if (form.id === 'exercise-notes-form') {
      if (
        await act((s) => {
          const ex = s.exercises.find((e) => e.id === form.dataset.id)!;
          ex.personalSetup = get('setup');
          ex.userNotes = get('notes');
          if (s.active)
            for (const e of s.active.exercises)
              if (e.exerciseId === ex.id) e.personalSetup = ex.personalSetup;
        })
      ) {
        closeDialog();
        toast('Exercise notes saved.');
      }
    }
    if (form.id === 'exercise-form') {
      const split = (value: string) =>
        value
          .split(',')
          .map((v) => v.trim())
          .filter(Boolean);
      const ex: Exercise = {
        id: id(),
        name: get('name').trim(),
        category: get('category'),
        pattern: get('pattern') as Exercise['pattern'],
        primary: split(get('primary')),
        secondary: split(get('secondary')),
        equipment: split(get('equipment')),
        instructions: get('instructions'),
        setup: get('setup'),
        cues: get('cues'),
        restSec: Number(get('rest')),
        beginnerReps: [Number(get('min')), Number(get('max'))],
        metric: get('metric') as Exercise['metric'],
        loadMode: get('loadMode') as Exercise['loadMode'],
        loadBasis: get('loadBasis'),
        personalSetup: '',
        userNotes: '',
        media: null,
        custom: true,
      };
      if (
        await act((s) => {
          s.exercises.push(ex);
        }, false)
      ) {
        if (pickerTarget) showPicker(pickerTarget);
        else {
          closeDialog();
          render();
        }
        toast('Custom exercise saved.');
      }
    }
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Could not save this form.', true);
  }
});
async function boot() {
  try {
    await store.init();
    render();
    setInterval(tick, 1000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) tick();
    });
  } catch (error) {
    root.innerHTML = `<div class="storage-error"><h1>Local data needs attention</h1><p>${h(error instanceof Error ? error.message : 'The local database is unavailable.')}</p><p>Your saved data has not been cleared. You can export its raw contents before restoring a backup.</p><div class="actions">${button('Export saved data', 'raw-export')}${button('Restore backup', 'startup-restore')}${button('Export recovery snapshot', 'raw-recovery')}</div></div>`;
    root.addEventListener('click', async (event) => {
      const action = (event.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset
        .action;
      try {
        if (action === 'raw-export' || action === 'raw-recovery') {
          const raw =
            action === 'raw-export' ? await store.backend.load() : await store.backend.recovery();
          if (!raw) throw Error('No saved data found.');
          toast(await savePortable(raw, 'liftlog-recovery-raw.json'));
        }
        if (action === 'startup-restore') {
          const next = await readPortable();
          if (
            confirm(
              'Replace unreadable local data with this validated backup? The old contents will be kept as a recovery snapshot.',
            )
          ) {
            await store.backend.save(JSON.stringify(next), true);
            location.reload();
          }
        }
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Recovery failed.', true);
      }
    });
  }
}
// A single writer avoids stale copies overwriting each other in separate browser tabs.
if (!native && navigator.locks) {
  void navigator.locks.request('liftlog-writer', { ifAvailable: true }, async (lock) => {
    if (!lock) {
      root.innerHTML =
        '<div class="storage-error"><h1>LiftLog is open in another tab</h1><p>Use that tab, or close it and reload this one to keep your training data consistent.</p></div>';
      return;
    }
    await boot();
    await new Promise(() => {});
  });
} else void boot();

document.addEventListener('keydown', (event) => {
  const input = event.target as HTMLInputElement;
  if (event.key === 'Enter' && input.matches('input[data-set-field]')) {
    event.preventDefault();
    input.closest('.set')?.querySelector<HTMLButtonElement>('[data-action=complete-set]')?.click();
  }
});
