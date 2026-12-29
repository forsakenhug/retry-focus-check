import assert from 'node:assert/strict';

/**
 * Check focus across one background refresh. Register the completion observer
 * before triggering the refresh, and resolve it only after the new DOM exists.
 * Use selectors that identify a logical item even if the list reorders.
 */
export async function checkRefreshFocus(page, {
  before, after = before, refresh, waitForRefresh,
}) {
  const activeBefore = page.locator(before);
  assert.equal(await activeBefore.count(), 1, 'ambiguous or missing initial control');
  assert.equal(await activeBefore.evaluate(el => el === document.activeElement), true,
    'put keyboard focus on the expected control before checking');
  const swapped = waitForRefresh();
  await Promise.all([swapped, Promise.resolve().then(refresh)]);
  const activeAfter = page.locator(after);
  assert.equal(await activeAfter.count(), 1, 'ambiguous or missing control after refresh');
  assert.equal(await activeAfter.evaluate(el => el === document.activeElement), true,
    'background refresh moved keyboard focus');
}

/**
 * The caller focuses the refresh button via keyboard and supplies the
 * completion control and independent request counter for a test fixture.
 */
export async function checkManualRefresh(page, {
  button, expectedAfter = button, settle, requestCount,
}) {
  const control = page.locator(button);
  assert.equal(await control.count(), 1, 'missing or ambiguous refresh control');
  const focused = (selector) => page.locator(selector).evaluate(el =>
    new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(
      () => resolve(document.activeElement === el)))));
  assert.equal(await focused(button), true, 'put keyboard focus on the refresh button first');
  const before = await requestCount();
  await page.keyboard.press('Enter');
  await page.waitForFunction(sel => document.querySelector(sel)?.getAttribute('aria-busy') === 'true', button);
  assert.equal(await focused(button), true, 'refresh lost focus while busy');
  assert.equal(await requestCount(), before + 1, 'activation did not start exactly one request');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  assert.equal(await requestCount(), before + 1, 'a repeat key started a second request');
  await settle();
  await page.waitForFunction(sel => document.querySelector(sel)?.getAttribute('aria-busy') !== 'true', button);
  assert.equal(await focused(expectedAfter), true, 'refresh did not leave focus on the expected control');
}
