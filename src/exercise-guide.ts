import type { Exercise } from './model';
import { h } from './html';

// View preferences only: workout results and timers remain in the persistent store.
const selectedFrames = new Map<string, number>();
const disclosures = new Map<string, boolean>();

export function exerciseGuide(ex: Exercise, key: string): string {
  const media = ex.media;
  let visual = '';
  if (media?.kind === 'photos') {
    const selected = selectedFrames.get(key) ?? 0;
    visual = `<div class="photo-guide" data-media-key="${h(key)}"><p class="eyebrow">OFFLINE PHOTO GUIDE · TWO STILL POSITIONS</p><div class="frame-controls" role="group" aria-label="Demonstration position">${media.frames.map((frame, i) => `<button type="button" data-action="media-frame" data-frame="${i}" aria-pressed="${selected === i}">${h(frame.label)}</button>`).join('')}</div>${media.frames.map((frame, i) => `<figure data-frame-panel="${i}" ${selected === i ? '' : 'hidden'}><img class="demo photo-demo" src="${h(frame.asset)}" alt="${h(frame.alt)}" width="600" height="400" loading="lazy"><figcaption>${h(frame.caption)}</figcaption></figure>`).join('')}<p class="muted media-credit">Photos: ${h(media.attribution.name)} · ${h(media.attribution.license)} / public domain. Source and full license are bundled with the app.</p></div>`;
  } else if (media?.kind === 'illustration') {
    visual = `<figure><img class="demo" src="${h(media.asset)}" alt="${h(media.alt)}" loading="lazy"><figcaption class="muted">Simplified position reference. Follow the written steps for control and range.</figcaption></figure>`;
  }
  return `${visual}<div class="guide-steps"><section><h4>1. Set up</h4><p>${h(ex.setup || 'Choose a stable position and a load you can control.')}</p></section><section><h4>2. Move</h4><p>${h(ex.instructions || 'Add your movement instructions in the exercise notes.')}</p></section><section><h4>3. Check your form</h4><p>${h(ex.cues || 'Move under control through a comfortable range.')}</p></section></div><p class="muted">Learning the movement? Start with bodyweight or a light load and leave a few good reps in reserve. Stop the set if it causes pain.</p>`;
}
export function guideDisclosure(ex: Exercise, key: string, firstTime = false): string {
  return `<details class="exercise-guide" data-guide-key="${h(key)}" ${(disclosures.get(key) ?? firstTime) ? 'open' : ''}><summary>Visual, setup & form cues</summary>${exerciseGuide(ex, key)}</details>`;
}
export function rememberGuideDisclosure(event: Event) {
  const details = event.target;
  if (details instanceof HTMLDetailsElement && details.isConnected && details.dataset.guideKey)
    disclosures.set(details.dataset.guideKey, details.open);
}
export function changeGuideFrame(button: HTMLButtonElement) {
  const guide = button.closest<HTMLElement>('[data-media-key]');
  const frame = Number(button.dataset.frame);
  if (!guide || (frame !== 0 && frame !== 1)) return;
  selectedFrames.set(guide.dataset.mediaKey!, frame);
  guide.querySelectorAll<HTMLButtonElement>('[data-frame]').forEach((control) => {
    control.setAttribute('aria-pressed', String(Number(control.dataset.frame) === frame));
  });
  guide.querySelectorAll<HTMLElement>('[data-frame-panel]').forEach((panel) => {
    panel.hidden = Number(panel.dataset.framePanel) !== frame;
  });
}
