import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function saved(page: Page) {
  await expect(page.locator('#save-state')).toHaveText('Saved locally');
}
async function start(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '+ Workout A', exact: true }).click();
  await saved(page);
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Workout A', exact: true })).toBeVisible();
}

test('log, recover, finish, compare, export and restore while offline', async ({
  page,
  context,
}, testInfo) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await start(page);
  let exercise = page.locator('.exercise[open]');
  await exercise
    .getByLabel('Personal setup · remembered for next time')
    .fill('Bench near wall, seat 3');
  await exercise.getByLabel('Set 1 weight', { exact: true }).fill('20');
  await exercise.getByLabel('Set 1 reps', { exact: true }).fill('9');
  await exercise.getByLabel('Set 1 RIR', { exact: true }).fill('3');
  await exercise.getByRole('button', { name: 'Save set ✓', exact: true }).first().click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  const rest = await page.getByRole('timer').textContent();
  await saved(page);
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: `artifacts/${testInfo.project.name}-workout.png`, fullPage: true });
  await page.reload();
  await page.getByRole('main').getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(page.getByRole('timer')).toHaveText(rest!);
  exercise = page.locator('.exercise[open]');
  await expect(exercise.getByLabel('Personal setup · remembered for next time')).toHaveValue(
    'Bench near wall, seat 3',
  );
  await expect(exercise.getByLabel('Set 1 reps', { exact: true })).toHaveValue('9');
  await expect(exercise.getByLabel('Set 1 RIR', { exact: true })).toHaveValue('3');
  await page.getByRole('button', { name: 'Skip', exact: true }).last().click();
  await exercise.getByText('Set feedback', { exact: true }).first().click();
  await exercise.locator('[data-feedback="pain"]').first().check();
  await exercise
    .locator('[data-feedback="note"]')
    .first()
    .fill('Shoulder discomfort <b>literal text</b>');
  await saved(page);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Finish workout', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'History & progress' })).toBeVisible();
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await expect(
    page.getByRole('dialog').getByText('Shoulder discomfort <b>literal text</b>'),
  ).toBeVisible();
  await expect(page.getByRole('dialog').locator('b')).toHaveCount(0);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  exercise = page.locator('.exercise[open]');
  await expect(exercise.getByText('9 reps', { exact: true })).toBeVisible();
  await expect(exercise.getByLabel('Set 1 weight', { exact: true })).toHaveValue('20');
  await expect(exercise.getByLabel('Set 1 RIR', { exact: true })).toHaveValue('');
  await page.getByRole('button', { name: 'Data', exact: true }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export backup', exact: true }).click();
  const download = await downloadPromise;
  const backup = await readFile((await download.path())!, 'utf8');
  const parsed = JSON.parse(backup);
  expect(parsed.data.workouts).toHaveLength(1);
  expect(parsed.data.active).not.toBeNull();
  const fileChooserPromise = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose backup to restore' }).click();
  await (
    await fileChooserPromise
  ).setFiles({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await expect(page.getByRole('dialog').getByText('1 workouts')).toBeVisible();
  await page.getByRole('button', { name: 'Restore this backup' }).click();
  await saved(page);
  // Bundle the app first, then block network requests to verify no remote dependencies.
  await context.route(/https?:\/\/(?!localhost)/, (route) => route.abort());
  await page.getByRole('button', { name: 'Exercises', exact: true }).click();
  await page.getByRole('button', { name: 'Details', exact: true }).first().click();
  await expect(page.getByRole('dialog').locator('img')).toBeVisible();
  expect(
    await page
      .getByRole('dialog')
      .locator('img')
      .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
  ).toBe(true);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: `artifacts/${testInfo.project.name}-library.png`, fullPage: true });
  expect(errors).toEqual([]);
});

test('profile, editable template, blank workout, custom exercise and invalid restore', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Your profile', exact: true }).click();
  await page.getByLabel('Height (cm)', { exact: true }).fill('180');
  await page.getByLabel('Available equipment', { exact: true }).fill('Dumbbells, bench');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await saved(page);
  await page.getByLabel('Weight (lb)', { exact: true }).fill('180');
  await page.getByRole('button', { name: 'Add bodyweight entry' }).click();
  await saved(page);
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await page.getByRole('button', { name: '+ Workout B', exact: true }).click();
  await saved(page);
  await page.getByRole('button', { name: 'Edit template', exact: true }).click();
  await page.getByLabel('Workout name', { exact: true }).fill('My B');
  await page.getByRole('button', { name: 'Save template', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My B', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '+ Blank workout', exact: true }).click();
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  await page.getByRole('button', { name: '+ Create a custom exercise', exact: true }).click();
  await page.getByLabel('Exercise name', { exact: true }).fill('My push-up');
  await page.getByLabel('Load type', { exact: true }).selectOption('bodyweight');
  await page.getByRole('button', { name: 'Save custom exercise', exact: true }).click();
  await page.getByRole('button', { name: 'My push-up', exact: false }).click();
  await expect(page.getByText('1. My push-up', { exact: true })).toBeVisible();
  await page.getByLabel('Set 1 reps', { exact: true }).fill('6');
  await page.getByRole('button', { name: 'Save set ✓', exact: true }).first().click();
  await saved(page);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Finish workout', exact: true }).click();
  await page.getByRole('button', { name: 'Data', exact: true }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Choose backup to restore' }).click();
  await (
    await chooser
  ).setFiles({
    name: 'invalid.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"app":"liftlog","schemaVersion":99}'),
  });
  await expect(page.getByRole('status')).toContainText('unsupported');
  await page.getByRole('button', { name: 'History', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Unplanned workout', exact: true })).toBeVisible();
});

test('retrospective logging and adding results to historical workouts', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Log a past workout', exact: true }).click();
  await page.getByText('Workout details', { exact: true }).click();
  await page.getByLabel('Workout date', { exact: true }).fill('2026-11-15');
  await page.getByLabel('Duration (minutes)', { exact: true }).fill('45');
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  await page.getByRole('button', { name: /^Box Squat/ }).click();
  await page.getByLabel('Set 1 reps', { exact: true }).fill('6');
  await page.getByRole('button', { name: 'Save set ✓', exact: true }).first().click();
  await saved(page);
  await expect(page.getByRole('timer')).toHaveCount(0);
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'Finish workout', exact: true }).click();
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('45:00');
  await page.getByRole('button', { name: 'Edit workout', exact: true }).click();
  await page.getByRole('button', { name: '+ Add set', exact: true }).click();
  const addedSet = page.locator('.set').last();
  await addedSet.locator('[data-set-field="reps"]').fill('5');
  await addedSet.getByRole('button', { name: 'Mark completed', exact: true }).click();
  await page.getByRole('button', { name: '+ Add exercise', exact: true }).click();
  await page.getByRole('button', { name: /^Glute Bridge/ }).click();
  const bridge = page.locator('.exercise').last();
  await bridge.getByLabel('Set 1 reps', { exact: true }).fill('10');
  await bridge.getByRole('button', { name: 'Mark completed', exact: true }).first().click();
  await saved(page);
  // Queue an input and navigate in the same event loop turn: the save must keep
  // targeting this historical workout after its editor has closed.
  await page.evaluate(() => {
    const input = document.querySelector<HTMLInputElement>('[data-workout-field="name"]')!;
    input.value = 'Past workout edited';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    document.querySelector<HTMLButtonElement>('[data-action="close-history-edit"]')!.click();
  });
  await saved(page);
  await page.getByRole('button', { name: 'View', exact: true }).click();
  await expect(
    page.getByRole('dialog').getByRole('heading', { name: 'Glute Bridge' }),
  ).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('Nov 15, 2026');
  await expect(
    page.getByRole('dialog').getByRole('heading', { name: 'Past workout edited' }),
  ).toBeVisible();
  await expect(page.getByRole('status')).not.toContainText('Invalid backup');
});
