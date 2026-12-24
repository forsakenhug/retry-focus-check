import assert from 'node:assert/strict';

export async function checkRetry(page, { retry, status, heading, settle, result, expected, moveFocus }) {
  const active = (selector) => page.evaluate(sel => document.querySelector(sel) === document.activeElement, selector);
  await page.locator(retry).focus();
  await page.keyboard.press('Enter');
  assert.equal(await active(retry), true, 'retry lost focus while pending');
  const region = page.locator(status);
  assert.equal(await region.evaluate(el => el.getAttribute('role')), 'status', 'missing status semantics');
  assert.match((await region.textContent()).trim(), expected.pending, 'pending status');
  if (moveFocus) await page.locator(moveFocus).focus();
  await settle(result);
  assert.match((await region.textContent()).trim(), expected[result], 'completion status');
  assert.equal(await active(moveFocus ?? (result === 'success' ? heading : retry)), true, 'wrong focus after completion');
}
