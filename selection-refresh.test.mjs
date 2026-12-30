import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { checkRefreshSelection } from './selection-refresh.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
let browser;
before(async () => { browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'msedge'}); });
after(async () => browser?.close());

async function exercise({
  mode = 'good', tag = 'input', start = 5, end = start, direction = 'none',
  value = 'half a na', typeAfter, expected,
} = {}) {
  const page = await browser.newPage();
  try {
    const markup = tag === 'textarea' ? '<textarea id="field"></textarea>' :
      tag === 'number' ? '<input type="number" id="field">' : '<input id="field">';
    await page.setContent('<div id="panel">' + markup + '</div><output id="revision">1</output>');
    await page.locator('#field').fill(value);
    await page.locator('#field').evaluate((el, data) => {
      el.focus();
      if (el.selectionStart !== null) el.setSelectionRange(data.start, data.end, data.direction);
      window.refreshFixture = () => {
        const panel = document.querySelector('#panel');
        const old = document.querySelector('#field');
        const saved = old.value, from = old.selectionStart, to = old.selectionEnd, dir = old.selectionDirection;
        panel.innerHTML = data.markup;
        const next = document.querySelector('#field');
        next.value = data.mode === 'value' ? 'changed' : saved;
        if (data.mode !== 'focus') next.focus({preventScroll: true});
        if (data.mode === 'good' || data.mode === 'direction' ||
            data.mode === 'end' || data.mode === 'value' || data.mode === 'focus') {
          if (next.selectionStart !== null) next.setSelectionRange(from,
            data.mode === 'end' ? from : to, data.mode === 'direction' ? 'forward' : dir);
        } else if (data.mode === 'start') next.setSelectionRange(0, to, dir);
        document.querySelector('#revision').textContent = '2';
      };
    }, {start, end, direction, mode, markup});
    await checkRefreshSelection(page, {
      before: '#field',
      refresh: () => page.evaluate(() => window.refreshFixture()),
      waitForRefresh: () => page.getByText('2', {exact:true}).waitFor(),
    });
    if (typeAfter) {
      await page.keyboard.insertText(typeAfter);
      assert.equal(await page.locator('#field').inputValue(), expected);
    }
  } finally { await page.close(); }
}
test('caret in input is retained and typing resumes at the original place', () =>
  exercise({start:5, typeAfter:'X', expected:'half Xa na'}));
test('caret at end of input survives a redraw', () => exercise({start:9, typeAfter:'me', expected:'half a name'}));
test('backward textarea selection including line break survives and is replaced', () =>
  exercise({tag:'textarea', value:'alpha\nbeta', start:3, end:8, direction:'backward', typeAfter:'!', expected:'alp!ta'}));
test('forward range is restored', () => exercise({start:1, end:4, direction:'forward'}));
test('replacement that restores focus only moves caret', () =>
  assert.rejects(exercise({mode:'focus-only', start:2, end:4}), /selection start/));
test('rejects lost focus', () => assert.rejects(exercise({mode:'focus'}), /lost focus/));
test('rejects changed value', () => assert.rejects(exercise({mode:'value'}), /changed field value/));
test('rejects changed start', () => assert.rejects(exercise({mode:'start', start:2, end:4, direction:'forward'}), /selection start/));
test('rejects changed end', () => assert.rejects(exercise({mode:'end', start:2, end:4, direction:'forward'}), /selection end/));
test('rejects changed direction', () => assert.rejects(exercise({mode:'direction', start:2, end:4, direction:'backward'}), /selection direction/));
test('unsupported number inputs fail explicitly', () => assert.rejects(exercise({tag:'number', value:'12'}), /supporting text selection/));
