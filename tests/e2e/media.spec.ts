import { test, expect } from '@playwright/test';
import { emptyState, exampleTemplate } from '../../src/catalog';
import { beginWorkout } from '../../src/domain';
import { photoLibrary } from '../../src/media-library';

function v1Workout() {
  const s = emptyState();
  s.profile.notes = 'Original profile';
  s.exercises.find((e) => e.id === 'squat')!.personalSetup = 'My stance';
  s.templates.push(exampleTemplate('A', s.exercises));
  beginWorkout(s, s.templates[0], Date.now(), '2026-12-12');
  s.active!.exercises[0].sets[0].load = 15;
  s.active!.exercises[0].sets[0].reps = 8;
  s.active!.notes = 'Do not lose my session';
  const old = JSON.parse(JSON.stringify(s));
  old.schemaVersion = 1;
  for (const ex of old.exercises)
    if (ex.media?.kind === 'photos')
      ex.media = { kind: 'illustration', asset: `/media/${ex.id}.svg`, alt: 'Original reference' };
  return old;
}

test('upgrades an existing workout and keeps guide controls stable while logging', async ({
  page,
}, info) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: '+ Workout A', exact: true })).toBeVisible();
  const old = v1Workout();
  await page.evaluate(async (value) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open('liftlog', 1);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('state', 'readwrite');
      tx.objectStore('state').put(JSON.stringify(value), 'current');
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }, old);
  await page.reload();
  await page.getByRole('main').getByRole('button', { name: 'Resume', exact: true }).click();
  const exercise = page.locator('.exercise[open]');
  const guide = exercise.locator('.exercise-guide');
  await expect(guide).toHaveAttribute('open', '');
  await expect(exercise.getByLabel('Set 1 weight', { exact: true })).toHaveValue('15');
  await expect(exercise.getByLabel('Set 1 reps', { exact: true })).toHaveValue('8');
  await expect(exercise.getByLabel('Personal setup · remembered for next time')).toHaveValue(
    'My stance',
  );
  await expect(page.locator('[data-workout-field="notes"]')).toHaveValue('Do not lose my session');
  await guide.getByRole('button', { name: 'Finish position', exact: true }).click();
  await expect(guide.getByRole('button', { name: 'Finish position', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(guide.locator('figure:not([hidden]) img')).toHaveAttribute(
    'src',
    '/media/photos/squat/finish.jpg',
  );
  await expect(guide.getByRole('heading', { name: '1. Set up', exact: true })).toBeVisible();
  await page.screenshot({ path: `artifacts/${info.project.name}-photo-guide.png`, fullPage: true });
  await exercise.getByRole('button', { name: 'Save set ✓', exact: true }).first().click();
  await expect(page.locator('#save-state')).toHaveText('Saved locally');
  await expect(guide.getByRole('button', { name: 'Finish position', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await guide.locator('summary').click();
  await expect(guide).not.toHaveAttribute('open');
  await exercise.getByRole('button', { name: '+ Add set', exact: true }).click();
  await expect(guide).not.toHaveAttribute('open');
  // Verify the v1 checkpoint was retained unchanged and the upgraded data saved.
  const records = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve) => {
      const req = indexedDB.open('liftlog', 1);
      req.onsuccess = () => resolve(req.result);
    });
    const read = (key: string) =>
      new Promise<string>((resolve) => {
        const req = db.transaction('state').objectStore('state').get(key);
        req.onsuccess = () => resolve(req.result);
      });
    const current = await read('current'),
      prior = await read('recovery');
    db.close();
    return { current: JSON.parse(current), prior: JSON.parse(prior) };
  });
  expect(records.prior).toEqual(old);
  expect(records.current.schemaVersion).toBe(2);
  expect(records.current.active.exercises[0].sets[0].status).toBe('completed');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('every selected photo pair and its explanation works without remote requests', async ({
  page,
  context,
}) => {
  const remote: string[] = [];
  await context.route('**/*', async (route) => {
    if (new URL(route.request().url()).hostname !== 'localhost') {
      remote.push(route.request().url());
      await route.abort();
    } else await route.continue();
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Exercises', exact: true }).click();
  for (const id of Object.keys(photoLibrary)) {
    await page.locator(`.library-ex [data-id="${id}"]`).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Unlicense / public domain');
    for (const label of ['Start position', 'Finish position']) {
      await dialog.getByRole('button', { name: label, exact: true }).click();
      const img = dialog.locator('figure:not([hidden]) img');
      await expect(img).toBeVisible();
      await expect
        .poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
        .toBe(true);
      await expect(img).toHaveAttribute('alt', /Male demonstrator:/);
    }
    await expect(
      dialog.getByRole('heading', { name: '3. Check your form', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
  }
  expect(remote).toEqual([]);
});
