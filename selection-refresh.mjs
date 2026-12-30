import assert from 'node:assert/strict';

async function state(page, selector, phase) {
  const field = page.locator(selector);
  assert.equal(await field.count(), 1, `missing or ambiguous editable field ${phase}`);
  const actual = await field.evaluate(el => {
    return {
      focused: document.activeElement === el,
      value: el.value,
      start: el.selectionStart,
      end: el.selectionEnd,
      direction: el.selectionDirection,
    };
  });
  assert.equal(actual.focused, true, `editable field lost focus ${phase}`);
  assert.equal(typeof actual.value, 'string', 'expected text input or textarea');
  assert.equal(typeof actual.start, 'number', 'expected a field supporting text selection');
  assert.equal(typeof actual.end, 'number', 'expected a field supporting text selection');
  return actual;
}

/**
 * Verify text and caret survive a background render with no intended edit.
 * For an autonomous refresh pass a no-op trigger and wait for its DOM marker.
 * The caller focuses the field and chooses a caret or selected range beforehand.
 */
export async function checkRefreshSelection(page, {
  before, after = before, refresh, waitForRefresh,
}) {
  const initial = await state(page, before, 'before refresh');
  const ready = waitForRefresh();
  await Promise.all([ready, Promise.resolve().then(refresh)]);
  const final = await state(page, after, 'after refresh');
  assert.equal(final.value, initial.value, 'refresh changed field value');
  assert.equal(final.start, initial.start, 'refresh moved selection start');
  assert.equal(final.end, initial.end, 'refresh moved selection end');
  assert.equal(final.direction, initial.direction, 'refresh changed selection direction');
}
