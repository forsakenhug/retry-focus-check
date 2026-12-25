import assert from 'node:assert/strict';

/**
 * Check a keyboard navigation that lands on a boundary. Select one direction,
 * wait for the requested page, and verify retained or intentionally moved focus.
 * assertBoundaryUnchanged should check the page and any request counter.
 */
export async function checkPagerBoundary(page, {
  button, waitForPage, focusAfter = button, assertBoundaryUnchanged,
}) {
  const control = page.locator(button);
  const destination = page.locator(focusAfter);
  const isFocused = locator => locator.evaluate(el => el === document.activeElement);
  await control.focus();
  assert.equal(await isFocused(control), true, 'could not focus the pager button before navigation');
  assert.equal(await control.isEnabled(), true, 'pager button was already unavailable');
  await page.keyboard.press('Enter');
  await waitForPage();
  assert.equal(await isFocused(destination), true, 'pager lost keyboard focus at the boundary');

  if (focusAfter === button) {
    assert.equal(await control.getAttribute('aria-disabled'), 'true',
      'retained boundary button should announce its unavailable state');
    if (assertBoundaryUnchanged) {
      await page.keyboard.press('Enter');
      await page.keyboard.press('Space');
      await assertBoundaryUnchanged();
    }
  }
}
