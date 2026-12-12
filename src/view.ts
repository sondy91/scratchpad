import {
  type State,
  type Workout,
  type WorkoutExercise,
  type Template,
  type Exercise,
} from './model';
import {
  previousPerformance,
  estimateTemplate,
  estimateRemaining,
  meaningfulVolume,
  elapsed,
  fmtTime,
  suggestion,
  convertLoad,
} from './domain';
export const h = (v: unknown) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
  );
export const button = (label: string, action: string, data = '', cls = '') =>
  `<button type="button" class="${cls}" data-action="${action}" ${data}>${label}</button>`;
export const empty = (text: string) => `<div class="empty">${text}</div>`;
export const field = (label: string, name: string, value: unknown, type = 'text', extra = '') =>
  `<label>${h(label)}<input name="${name}" type="${type}" value="${h(value)}" ${extra}></label>`;
export function select(label: string, name: string, value: string, options: string[]) {
  return `<label>${h(label)}<select aria-label="${h(label)}" name="${name}">${options.map((o) => `<option ${o === value ? 'selected' : ''} value="${h(o)}">${h(o)}</option>`).join('')}</select></label>`;
}
export const minutes = (sec: number) => `about ${Math.max(1, Math.round(sec / 60))} min`;
export function dateLabel(date: string) {
  return new Date(date + 'T12:00:00').toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}
export function planView(s: State) {
  let html = `<div class="section-head"><div><div class="eyebrow">YOUR ROUTINE</div><h2>Make room for strength.</h2><p class="muted">Full-body training. One controlled set at a time.</p></div></div>`;
  if (s.active)
    html += `<article class="card next"><div class="eyebrow">WORKOUT IN PROGRESS</div><h3>${h(s.active.name)}</h3><p class="muted">Your sets are saved locally.</p>${button('Resume workout', 'go', 'data-tab="workout"', 'primary')}</article>`;
  if (!s.templates.length)
    html += `<article class="card"><h3>Build your first routine</h3><p>Start with an editable example or create your own. These are starting points, not a required schedule.</p><div class="actions">${button('+ Workout A', 'example', 'data-example="A"', 'primary')}${button('+ Workout B', 'example', 'data-example="B"')}</div><p class="muted">New to lifting? Start light, practice the movement, and leave a few good reps in reserve. Fewer sets are fine while you build a habit.</p></article>`;
  html += `<div class="actions spread">${button('+ Create template', 'new-template')}${button('+ Blank workout', 'blank', '', 'primary')}${button('Log a past workout', 'past')}</div>`;
  for (const t of s.templates) {
    html += `<article class="card"><div class="row"><div><div class="eyebrow">${minutes(estimateTemplate(t, s.exercises))} · ESTIMATE</div><h3>${h(t.name)}</h3></div>${button('Start', 'start', `data-id="${h(t.id)}"`, 'primary')}</div><p class="muted">${h(t.notes)}</p><div class="exlist">${t.exercises
      .map((p) => {
        const ex = s.exercises.find((e) => e.id === p.exerciseId)!;
        return `<div class="exrow"><span>${h(ex.name)}</span><span class="muted">${p.sets} × ${ex.metric === 'reps' ? `${p.repMin}–${p.repMax}` : ex.metric === 'duration' ? `${p.durationSec ?? 0}s` : `${p.distanceM ?? 0}m`}</span></div>`;
      })
      .join(
        '',
      )}</div><div class="actions">${button('Edit template', 'edit-template', `data-id="${h(t.id)}"`)}${button('Delete', 'delete-template', `data-id="${h(t.id)}"`, 'quiet danger')}</div></article>`;
  }
  html += `<details class="card"><summary>More editable examples</summary><p class="muted">Foundation sessions adapted from your original prototype.</p><div class="actions">${['A', 'B', 'C', 'D'].map((k) => button(`+ Foundation ${k}`, 'example', `data-example="foundation${k}"`)).join('')}</div></details>`;
  return html;
}
export function templateForm(t: Template, s: State) {
  return `<form id="template-form"><div class="grid">${field('Workout name', 'name', t.name, 'text', 'required maxlength="120"')}</div><label>Template notes<textarea name="notes">${h(t.notes)}</textarea></label><div id="template-rows">${t.exercises
    .map((p, i) => {
      const ex = s.exercises.find((e) => e.id === p.exerciseId)!;
      return `<section class="card template-ex" data-pid="${p.id}"><div class="row"><h3>${i + 1}. ${h(ex.name)}</h3><div class="actions">${button('↑', 'move-template', `data-id="${p.id}" data-dir="-1" aria-label="Move ${h(ex.name)} up"`)}${button('↓', 'move-template', `data-id="${p.id}" data-dir="1" aria-label="Move ${h(ex.name)} down"`)}</div></div><div class="grid">${field('Sets', p.id + '-sets', p.sets, 'number', 'min="1" max="100" required')}${ex.metric === 'reps' ? field('Minimum reps', p.id + '-min', p.repMin, 'number', 'min="1" max="1000" required') + field('Maximum reps', p.id + '-max', p.repMax, 'number', 'min="1" max="1000" required') : field(ex.metric === 'duration' ? 'Target seconds' : 'Target meters', p.id + '-target', ex.metric === 'duration' ? p.durationSec : p.distanceM, 'number', 'min="1" max="86400" required')}${field('Rest seconds', p.id + '-rest', p.restSec, 'number', 'min="0" max="3600" required')}${field(`Optional load (${s.preferences.unit})`, p.id + '-load', p.targetLoad, 'number', 'min="0" max="10000" step="any"')}</div>${field('Workout-specific setup', p.id + '-setup', p.setupNotes)}${field('Workout-specific instructions', p.id + '-instructions', p.instructions)}${button('Remove exercise', 'remove-template-ex', `data-id="${p.id}"`, 'quiet danger')}</section>`;
    })
    .join(
      '',
    )}</div><div class="actions">${button('+ Add exercise', 'template-add')}<button class="primary" type="submit">Save template</button></div></form>`;
}
function feedbackFields(f: WorkoutExercise['feedback'], attrs: string) {
  return `<div class="feedback"><div class="actions"><label class="check"><input type="checkbox" data-feedback="pain" ${attrs} ${f.pain ? 'checked' : ''}> Pain</label><label class="check"><input type="checkbox" data-feedback="discomfort" ${attrs} ${f.discomfort ? 'checked' : ''}> Discomfort</label></div><label>Feedback<select data-feedback="tag" ${attrs}>${['', 'Technique issue', 'Unusually easy', 'Unusually difficult', 'Equipment setup', 'Personal best', 'General comment'].map((tag) => `<option value="${h(tag)}" ${f.tags.includes(tag) ? 'selected' : ''}>${h(tag || 'Optional label')}</option>`).join('')}</select></label><label>Note<input data-feedback="note" ${attrs} value="${h(f.note)}" placeholder="What would help next time?"></label></div>`;
}
export function performanceView(s: State, ex: WorkoutExercise, w: Workout) {
  const prev = previousPerformance(s, ex.exerciseId, w.date, w.id);
  if (!prev)
    return `<p class="last muted">First recorded time. Try a few practice reps with bodyweight or a very light load. Choose a load you can control for the target reps with about 3 good reps left. Adjust after each set; you do not need a one-rep max.</p>`;
  const sets = prev.exercise.sets.filter((x) => x.status === 'completed');
  return `<aside class="last"><div class="eyebrow">LAST TIME · ${h(dateLabel(prev.workout.date))}</div><strong>${sets.map((x) => (ex.loadMode === 'bodyweight' ? 'BW' : `${h(x.load ?? '—')} ${prev.exercise.unit}`)).join(' / ')}</strong><div>${sets.map((x) => (prev.exercise.metric === 'reps' ? `${x.reps} reps` : prev.exercise.metric === 'duration' ? `${x.durationSec ?? '—'}s` : `${x.distanceM ?? '—'}m`)).join(' / ')}</div><div class="muted">RIR: ${sets.map((x) => x.rir ?? '—').join(' / ')}${prev.exercise.loadBasis ? ` · ${h(prev.exercise.loadBasis)}` : ''}</div>${sets.some((x) => x.source === 'legacy-target') ? '<p class="muted">Legacy reps were prescribed targets, not measured results.</p>' : ''}</aside>`;
}
export function workoutView(s: State, w: Workout, editing = false) {
  const total = w.exercises.reduce((n, e) => n + e.sets.length, 0),
    done = w.exercises.reduce(
      (n, e) => n + e.sets.filter((x) => x.status === 'completed').length,
      0,
    ),
    skipped = w.exercises.reduce(
      (n, e) => n + e.sets.filter((x) => x.status === 'skipped').length,
      0,
    );
  const completedExercises = w.exercises.filter((e) =>
    e.sets.every((x) => x.status !== 'pending'),
  ).length;
  let html = `${!editing && w.entryMode === 'retrospective' ? '<p class="last">Logging a completed workout. Set its date and duration under Workout details; rest timers stay off.</p>' : ''}<div class="row"><div><div class="eyebrow">${editing ? 'EDITING HISTORY · SAVES IMMEDIATELY' : 'ACTIVE WORKOUT'}</div><h2>${h(w.name)}</h2></div>${editing ? button('Done editing', 'close-history-edit', '', 'primary') : `<div class="clock" data-clock>${fmtTime(elapsed(w.clock))}</div>`}</div>`;
  if (!editing && w.entryMode === 'live')
    html += `<div class="actions">${button(w.clock.runningSince === null ? 'Resume clock' : 'Pause clock', 'clock-toggle')}${button('Reset clock', 'clock-reset', '', 'quiet')}</div><p class="muted" data-estimate>${minutes(estimateRemaining(w))} remaining · approximate finish ${new Date(Date.now() + estimateRemaining(w) * 1000).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</p>`;
  html += `<div class="progress" role="progressbar" aria-label="Workout progress" aria-valuenow="${done + skipped}" aria-valuemin="0" aria-valuemax="${total || 1}"><span style="width:${total ? ((done + skipped) / total) * 100 : 0}%"></span></div><p class="muted">${done}/${total} sets completed${skipped ? ` · ${skipped} skipped` : ''} · ${completedExercises}/${w.exercises.length} exercises finished</p>`;
  html += `<details class="card"><summary>Workout details</summary><div class="grid">${field('Workout name', 'workout-name', w.name, 'text', 'data-workout-field="name" required maxlength="120"')}${field('Workout date', 'workout-date', w.date, 'date', 'data-workout-field="date" required')}${editing || w.entryMode === 'retrospective' ? field('Duration (minutes)', 'workout-duration', Math.round(elapsed(w.clock) / 60000), 'number', 'data-workout-field="duration" min="0" max="1440"') : ''}</div></details>`;
  html += `<details class="rir-help"><summary>How many good reps were left? (RIR)</summary><p>RIR means reps in reserve. It is optional; an estimate is enough.</p><ul><li>3 = probably could have done 3 more good reps</li><li>2 = challenging but controlled, about 2 left</li><li>1 = very hard, about 1 left</li><li>0 = could not do another good repetition</li><li>4+ = plenty left</li></ul><p class="muted">You do not need to train to failure. Start conservatively while learning.</p></details>`;
  if (!w.exercises.length) html += empty('Add an exercise to get started.');
  for (const [xi, ex] of w.exercises.entries()) {
    const source = s.exercises.find((e) => e.id === ex.exerciseId)!;
    const nextSet = ex.sets.findIndex((x) => x.status === 'pending');
    const attrs = `data-ex="${ex.id}"`;
    html += `<details class="card exercise ${ex.id === w.focusId ? 'next' : ''}" ${editing || ex.id === w.focusId ? 'open' : ''}><summary><span><strong>${xi + 1}. ${h(ex.name)}</strong><small>${ex.sets.filter((x) => x.status === 'completed').length}/${ex.sets.length} sets · ${nextSet >= 0 ? `next: set ${nextSet + 1}` : 'finished'}</small></span></summary><div class="exercise-body">${performanceView(s, ex, w)}<p>${h(ex.instructions)}</p><details><summary>Visual, setup & form cues</summary>${source.media ? `<img class="demo" src="${h(source.media.asset)}" alt="${h(source.media.alt)}" loading="lazy"><p class="muted">Simplified position reference. Use the written cues for control and range.</p>` : ''}<p><strong>General setup:</strong> ${h(source.setup)}</p><p><strong>Form cues:</strong> ${h(source.cues)}</p></details>${ex.setupNotes ? `<p class="last">Template setup: ${h(ex.setupNotes)}</p>` : ''}<label>Personal setup · remembered for next time<input data-personal-setup ${attrs} value="${h(ex.personalSetup)}" placeholder="Seat 3, cable chest height…"></label><div class="row"><p class="muted">${ex.prescription.repMin}–${ex.prescription.repMax} target reps · ${ex.prescription.restSec}s rest</p><div class="actions">${!editing && w.entryMode === 'live' && ex.prescription.restSec > 0 ? button('Start rest', 'manual-rest', attrs) : ''}${button('↑', 'move-workout-ex', `${attrs} data-dir="-1" aria-label="Move exercise up"`)}${button('↓', 'move-workout-ex', `${attrs} data-dir="1" aria-label="Move exercise down"`)}</div></div>`;
    for (const [si, set] of ex.sets.entries()) {
      const a = `${attrs} data-set="${set.id}"`;
      html += `<section class="set ${set.status}" data-set-row="${set.id}"><div class="row"><strong>Set ${si + 1} / ${ex.sets.length}</strong><span class="status-label">${set.status === 'pending' ? 'Ready' : set.status === 'completed' ? '✓ Completed' : 'Skipped'}</span></div><div class="set-inputs">${ex.loadMode !== 'bodyweight' ? `<label>${ex.loadMode === 'assisted' ? 'Assistance' : h(ex.unit)} <small>${h(ex.loadBasis)}</small><div class="load-control">${button('−', 'adjust-load', `${a} data-delta="-1" aria-label="Decrease load"`)}<input aria-label="Set ${si + 1} weight" inputmode="decimal" type="number" min="0" max="10000" step="any" data-set-field="load" ${a} value="${h(set.load)}" placeholder="Load">${button('+', 'adjust-load', `${a} data-delta="1" aria-label="Increase load"`)}</div></label>` : `<div class="bodyweight">Bodyweight</div>`}<label>${ex.metric === 'reps' ? 'Reps' : ex.metric === 'duration' ? 'Seconds' : 'Meters'}<input aria-label="Set ${si + 1} ${ex.metric === 'reps' ? 'reps' : ex.metric === 'duration' ? 'seconds' : 'meters'}" inputmode="${ex.metric === 'reps' ? 'numeric' : 'decimal'}" type="number" min="0" max="${ex.metric === 'reps' ? 1000 : 86400}" step="${ex.metric === 'reps' ? 1 : 'any'}" data-set-field="${ex.metric === 'reps' ? 'reps' : ex.metric === 'duration' ? 'durationSec' : 'distanceM'}" ${a} value="${h(ex.metric === 'reps' ? set.reps : ex.metric === 'duration' ? set.durationSec : set.distanceM)}"></label><label>RIR <small>optional</small><input aria-label="Set ${si + 1} RIR" type="number" inputmode="numeric" min="0" max="10" step="1" placeholder="—" data-set-field="rir" ${a} value="${h(set.rir)}"></label></div><div class="actions">${set.status === 'pending' ? button('Save set ✓', 'complete-set', a, 'primary grow') + button('Skip', 'skip-set', a) : button(editing ? (set.status === 'skipped' ? 'Mark completed' : 'Mark skipped') : 'Mark unfinished', 'undo-set', a)}${button('Remove', 'remove-set', a, 'quiet danger')}</div><details><summary>Set feedback${set.feedback.pain || set.feedback.discomfort ? ' · ⚠' : ''}</summary>${feedbackFields(set.feedback, a)}</details></section>`;
    }
    html += `<div class="actions">${button('+ Add set', 'add-set', attrs)}${button('Remove exercise', 'remove-workout-ex', attrs, 'quiet danger')}</div><details><summary>Exercise feedback${ex.feedback.pain || ex.feedback.discomfort ? ' · ⚠' : ''}</summary>${feedbackFields(ex.feedback, attrs)}</details></div></details>`;
  }
  html += `<div class="actions">${button('+ Add exercise', 'workout-add', '', 'primary')}</div><label class="card block">Workout notes<textarea data-workout-field="notes" placeholder="Energy, technique, anything to remember…">${h(w.notes)}</textarea></label>`;
  if (!editing)
    html += `${button('Finish workout', 'finish', '', 'finish')}${button('Discard workout', 'discard', '', 'quiet danger')}`;
  return html;
}
export function historyDetail(w: Workout) {
  return `<div class="eyebrow">${dateLabel(w.date)} · ${fmtTime(elapsed(w.clock))}</div><h2>${h(w.name)}</h2>${w.exercises.map((ex) => `<section class="card"><h3>${h(ex.name)}</h3><div class="scroll"><table><thead><tr><th>Set</th><th>Load</th><th>${ex.metric === 'reps' ? 'Reps' : ex.metric === 'duration' ? 'Seconds' : 'Meters'}</th><th>RIR</th><th>Status</th></tr></thead><tbody>${ex.sets.map((s, i) => `<tr><td>${i + 1}</td><td>${ex.loadMode === 'bodyweight' ? 'BW' : `${h(s.load ?? '—')} ${ex.unit}`}</td><td>${h(ex.metric === 'reps' ? s.reps : ex.metric === 'duration' ? s.durationSec : s.distanceM)}</td><td>${h(s.rir ?? '—')}</td><td>${h(s.status)}${s.source === 'legacy-target' ? ' · legacy target' : ''}</td></tr>${s.feedback.note || s.feedback.pain || s.feedback.discomfort ? `<tr><td colspan="5" class="feedback-text">${s.feedback.pain ? '⚠ Pain. ' : ''}${s.feedback.discomfort ? 'Discomfort. ' : ''}${h(s.feedback.tags.join(', '))} ${h(s.feedback.note)}</td></tr>` : ''}`).join('')}</tbody></table></div>${ex.loadBasis ? `<p class="muted">Load basis: ${h(ex.loadBasis)}</p>` : ''}${ex.personalSetup ? `<p class="setup-text">Setup: ${h(ex.personalSetup)}</p>` : ''}<p class="feedback-text">${ex.feedback.pain ? '⚠ Pain. ' : ''}${ex.feedback.discomfort ? 'Discomfort. ' : ''}${h(ex.feedback.tags.join(', '))} ${h(ex.feedback.note)}</p>${meaningfulVolume(ex) !== null ? `<p class="muted">Volume: ${Math.round(meaningfulVolume(ex)!)} ${ex.unit}·reps (${h(ex.loadBasis)}). Compare only with the same exercise and load basis.</p>` : ''}</section>`).join('')}<p class="prewrap">${h(w.notes)}</p><div class="actions">${button('Edit workout', 'edit-history', `data-id="${w.id}"`)}${button('Delete workout', 'delete-history', `data-id="${w.id}"`, 'quiet danger')}</div>`;
}
export function historyView(s: State, mode: string, exerciseId: string) {
  let html = `<div class="eyebrow">YOUR TRAINING</div><h2>History & progress</h2><div class="actions subnav">${['Workouts', 'Exercise', 'Feedback', 'Progress'].map((m) => button(m, 'history-mode', `data-mode="${m}"`, m === mode ? 'selected' : '')).join('')}</div>`;
  if (mode === 'Workouts') {
    html += `<p class="muted">Need to log something you already did? Choose Log a past workout from Plan, then set its date and duration.</p>`;
    return (
      html +
      (s.workouts.length
        ? s.workouts
            .slice()
            .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt)
            .map(
              (w) =>
                `<article class="card"><div class="row"><div><div class="eyebrow">${dateLabel(w.date)}</div><h3>${h(w.name)}</h3><p class="muted">${w.exercises.length} exercises · ${w.exercises.reduce((n, e) => n + e.sets.filter((x) => x.status === 'completed').length, 0)} completed sets · ${fmtTime(elapsed(w.clock))}</p></div>${button('View', 'view-history', `data-id="${w.id}"`)}</div></article>`,
            )
            .join('')
        : empty('Your completed workouts will appear here.'))
    );
  }
  if (mode === 'Feedback') {
    html += `<p class="muted">Pain and discomfort stay visible here. These records do not diagnose injuries.</p>`;
    const rows = s.workouts.flatMap((w) =>
      w.exercises.flatMap((e) =>
        [
          { f: e.feedback, label: e.name },
          ...e.sets.map((set, i) => ({ f: set.feedback, label: `${e.name} · set ${i + 1}` })),
        ]
          .filter((r) => r.f.pain || r.f.discomfort || r.f.note || r.f.tags.length)
          .map(
            (r) =>
              `<article class="card"><div class="eyebrow">${dateLabel(w.date)}</div><h3>${h(r.label)}</h3><p class="${r.f.pain || r.f.discomfort ? 'feedback-text' : ''}">${r.f.pain ? '⚠ Pain · ' : ''}${r.f.discomfort ? 'Discomfort · ' : ''}${h(r.f.tags.join(', '))}</p><p class="prewrap">${h(r.f.note)}</p>${button('View workout', 'view-history', `data-id="${w.id}"`)}</article>`,
          ),
      ),
    );
    return html + (rows.join('') || empty('No exercise or set feedback recorded yet.'));
  }
  if (mode === 'Exercise') {
    html += `<label>Exercise<select id="history-exercise"><option value="">Choose an exercise</option>${s.exercises.map((e) => `<option value="${h(e.id)}" ${e.id === exerciseId ? 'selected' : ''}>${h(e.name)}</option>`).join('')}</select></label>`;
    if (!exerciseId) return html;
    const hint = suggestion(s, exerciseId);
    if (hint)
      html += `<aside class="last"><div class="eyebrow">NEXT TIME · SUGGESTION</div><p>${h(hint.message)}</p><p class="muted">Your targets stay unchanged until you edit them.</p></aside>`;
    const rows = s.workouts
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date) || b.startedAt - a.startedAt)
      .flatMap((w) =>
        w.exercises.filter((e) => e.exerciseId === exerciseId).map((ex) => ({ w, ex })),
      );
    html +=
      rows
        .map(
          ({ w, ex }) =>
            `<article class="card"><div class="eyebrow">${dateLabel(w.date)}</div><h3>${h(w.name)}</h3><p>${
              ex.sets
                .filter((x) => x.status === 'completed')
                .map(
                  (x) =>
                    `${ex.loadMode === 'bodyweight' ? 'BW' : `${h(x.load ?? '—')} ${ex.unit}`} × ${h(ex.metric === 'reps' ? x.reps : ex.metric === 'duration' ? `${x.durationSec ?? '—'}s` : `${x.distanceM ?? '—'}m`)} (RIR ${x.rir ?? '—'})`,
                )
                .join('<br>') || 'No completed sets'
            }</p>${button('View workout', 'view-history', `data-id="${w.id}"`)}</article>`,
        )
        .join('') || empty('No history for this exercise yet.');
    if (rows.length) {
      const ex = s.exercises.find((e) => e.id === exerciseId)!;
      if (ex.metric === 'reps' && ex.loadMode === 'external') {
        const all = rows.flatMap((r) =>
          r.ex.sets
            .filter(
              (x) =>
                x.status === 'completed' &&
                x.source === 'entered' &&
                x.load !== null &&
                x.reps !== null,
            )
            .map((set) => ({
              load: convertLoad(set.load!, r.ex.unit, s.preferences.unit),
              reps: set.reps!,
            })),
        );
        const best = all.slice().sort((a, b) => b.load - a.load || b.reps - a.reps)[0];
        if (best)
          html += `<p class="muted">Heaviest recorded set: ${best.load} ${s.preferences.unit} × ${best.reps} reps. Load basis: ${h(rows[0].ex.loadBasis)}.</p>`;
        const trend = rows
          .slice()
          .reverse()
          .map(({ w, ex }) => ({
            date: w.date,
            value: Math.max(
              0,
              ...ex.sets
                .filter(
                  (x) =>
                    x.status === 'completed' &&
                    x.source === 'entered' &&
                    x.load !== null &&
                    x.reps !== null &&
                    x.reps >= 1 &&
                    x.reps <= 10,
                )
                .map((x) => convertLoad(x.load!, ex.unit, s.preferences.unit) * (1 + x.reps! / 30)),
            ),
          }))
          .filter((x) => x.value > 0);
        if (trend.length)
          html += `<article class="card"><h3>Estimated rep-max trend</h3><p class="muted">Rough Epley estimate from sets of 1–10 reps. Fatigue, technique, and RIR affect it; do not use it as a required training load.</p>${sparkline(
            trend.map((x) => x.value),
            'Estimated rep max',
          )}<div class="scroll"><table><thead><tr><th>Date</th><th>Approx. ${s.preferences.unit}</th></tr></thead><tbody>${trend.map((x) => `<tr><td>${dateLabel(x.date)}</td><td>${Math.round(x.value)}</td></tr>`).join('')}</tbody></table></div></article>`;
      }
    }
    return html;
  }
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (7 - i) * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 7);
    return {
      label: start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      count: s.workouts.filter((w) => {
        const date = new Date(w.date + 'T12:00:00');
        return date >= start && date < end;
      }).length,
    };
  });
  html += `<article class="card"><h3>Weekly training frequency</h3><p class="muted">Completed workouts per week, starting Monday.</p><div class="bars" role="img" aria-label="Weekly workout counts: ${weeks.map((w) => `${h(w.label)}: ${w.count}`).join(', ')}">${weeks.map((w) => `<div><strong>${w.count}</strong><span style="height:${Math.max(3, w.count * 16)}px"></span><small>${h(w.label)}</small></div>`).join('')}</div></article>`;
  const bw = s.bodyweight.slice().sort((a, b) => a.date.localeCompare(b.date));
  html += `<article class="card"><h3>Bodyweight trend</h3><p class="muted">Day-to-day changes are noisy. Look for longer-term patterns.</p>${
    bw.length
      ? sparkline(
          bw.map((e) => convertLoad(e.weight, e.unit, s.preferences.unit)),
          'Bodyweight trend',
        )
      : empty('Add bodyweight entries in your profile.')
  }<p class="muted">${bw.length} recorded entries</p></article>`;
  return html;
}
export function sparkline(values: number[], label: string) {
  const lo = Math.min(...values),
    hi = Math.max(...values);
  const points = values
    .map(
      (v, i) =>
        `${10 + (i / Math.max(1, values.length - 1)) * 280},${85 - ((v - lo) / (hi - lo || 1)) * 65}`,
    )
    .join(' ');
  return `<svg class="trend" viewBox="0 0 300 100" role="img" aria-label="${h(label)}; ${values.map((v) => Math.round(v)).join(', ')}"><line x1="10" x2="290" y1="85" y2="85" stroke="#30363d"/><polyline points="${points}" fill="none" stroke="#58a6ff" stroke-width="3"/>${values.map((v, i) => `<circle cx="${10 + (i / Math.max(1, values.length - 1)) * 280}" cy="${85 - ((v - lo) / (hi - lo || 1)) * 65}" r="3" fill="#58a6ff"/>`).join('')}</svg>`;
}
export function exerciseCard(ex: Exercise) {
  return `<article class="card library-ex" data-search="${h([ex.name, ex.pattern, ...ex.equipment, ...ex.primary].join(' ').toLowerCase())}"><div class="row"><div><div class="eyebrow">${h(ex.pattern)} · ${h(ex.category)}</div><h3>${h(ex.name)}</h3></div>${button('Details', 'exercise-details', `data-id="${h(ex.id)}"`)}</div><p class="muted">${h(ex.primary.join(', '))} · ${h(ex.equipment.join(', '))}</p></article>`;
}
