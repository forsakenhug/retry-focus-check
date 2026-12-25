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


/**
 * Check that a numbered pager button stays focused when it becomes current.
 * Start the fixture before the button in the normal keyboard tab order.
 */
export async function checkCurrentPage(page, {
  button, waitForPage, assertUnchanged, maxTabs = 12,
}) {
  const target = page.locator(button);
  await target.waitFor({ state: 'visible' });
  const isFocused = () => target.evaluate(el => el === document.activeElement);
  for (let n = 0; n < maxTabs && !(await isFocused()); n++) {
    await page.keyboard.press('Tab');
  }
  assert.equal(await isFocused(), true, 'numbered page was not reachable by Tab');
  assert.equal(await target.getAttribute('aria-current'), null, 'numbered page was already current');
  assert.equal(await target.isEnabled(), true, 'numbered page was not actionable');
  await page.keyboard.press('Enter');
  await waitForPage();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await target.getAttribute('aria-current'), 'page', 'target did not become the current page');
  assert.equal(await isFocused(), true, 'current page lost keyboard focus');
  assert.equal(await target.evaluate(el => el.matches(':disabled')), false, 'current page became natively disabled');
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space');
  await assertUnchanged();
  assert.equal(await isFocused(), true, 'current page lost keyboard focus');
}
