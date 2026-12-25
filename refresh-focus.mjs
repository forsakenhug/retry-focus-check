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
