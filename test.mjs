import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { checkRetry } from './retry-focus.mjs';
import { checkPagerBoundary } from './pager-boundary.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
let browser;
before(async () => {browser = await chromium.launch({channel: process.env.BROWSER_CHANNEL || 'msedge'});});
after(async () => browser?.close());

async function exercise(result, { mode = 'good', moveFocus, repeat } = {}) {
  const page = await browser.newPage();
  try {
    await page.setContent(`<h1 id="log" tabindex="-1">Dive log</h1>
      <button id="retry">Try again</button><button id="elsewhere">Settings</button>
      <p id="status" role="${mode === 'silent' ? 'none' : 'status'}"></p>
      <script>
        let count = 0;
        const retry = document.querySelector('#retry'), status = document.querySelector('#status');
        retry.onclick = () => {
          if (retry.getAttribute('aria-disabled') === 'true') return;
          count++;
          if ('${mode}' === 'remove') retry.remove();
          retry.setAttribute('aria-disabled', 'true');
          status.textContent = 'Trying again';
        };
        window.finish = (outcome) => {
          retry.removeAttribute('aria-disabled');
          if (outcome === 'success') {
            const ownedFocus = document.activeElement === retry;
            retry.remove();
            if (ownedFocus && '${mode}' !== 'lost') document.querySelector('#log').focus();
          }
          status.textContent = outcome === 'success' ? 'Log loaded' : 'Could not load';
        };
      </script>`);
    await checkRetry(page, {
      retry: '#retry', status: '#status', heading: '#log', result, moveFocus,
      expected: {pending: /^Trying again$/, success: /^Log loaded$/, failure: /^Could not load$/},
      settle: async outcome => {
        if (repeat) {
          await page.keyboard.press('Enter'); await page.keyboard.press('Space');
          assert.equal(await page.evaluate(() => count), 1, 'second request started while pending');
        }
        await page.evaluate(value => window.finish(value), outcome);
      },
    });
  } finally { await page.close(); }
}
test('success transfers retry focus to the heading', () => exercise('success'));
test('failure leaves retry focused', () => exercise('failure'));
test('success leaves user-moved focus alone', () => exercise('success', { moveFocus: '#elsewhere' }));
test('repeat Enter and Space do not start another load', () => exercise('failure', {repeat:true}));
test('rejects removed retry button during loading', () => assert.rejects(exercise('success', {mode:'remove'}), /retry lost focus/));
test('rejects missing heading focus on success', () => assert.rejects(exercise('success', {mode:'lost'}), /wrong focus/));
test('rejects missing status semantics', () => assert.rejects(exercise('success', {mode:'silent'}), /missing status semantics/));

async function exercisePager(side, mode) {
  const page = await browser.newPage();
  try {
    await page.setContent(`<main><h1 tabindex="-1" id="results">Page 2 of 3</h1>
      <nav aria-label="Pages"><button id="step">${side === 'first' ? 'Previous' : 'Next'}</button></nav>
      </main><script>
      let navigationCount = 0;
      const control = document.querySelector('#step'), results = document.querySelector('#results');
      control.onclick = () => {
        if ('${mode}' !== 'repeat' && control.getAttribute('aria-disabled') === 'true') return;
        navigationCount++;
        results.textContent = 'Page ${side === 'first' ? '1' : '3'} of 3';
        if ('${mode}' === 'native') control.disabled = true;
        if ('${mode}' === 'fallback') { control.remove(); results.focus(); }
        if ('${mode}' === 'removed') control.replaceWith(control.cloneNode(true));
        if ('${mode}' !== 'silent') control.setAttribute('aria-disabled', 'true');
      };</script>`);
    await checkPagerBoundary(page, {
      button: '#step',
      focusAfter: mode === 'fallback' ? '#results' : '#step',
      waitForPage: async () => {
        await page.getByRole('heading', { name: `Page ${side === 'first' ? '1' : '3'} of 3` }).waitFor();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      },
      assertBoundaryUnchanged: async () => {
        assert.equal(await page.evaluate(() => navigationCount), 1, 'extra boundary navigation');
      },
    });
  } finally { await page.close(); }
}
test('the first-page button keeps focus and rejects repeats', () => exercisePager('first', 'retained'));
test('the last-page button keeps focus and rejects repeats', () => exercisePager('last', 'retained'));
test('explicit focus transfer to the result heading passes', () => exercisePager('last', 'fallback'));
test('rejects focus loss caused by a native disabled button', () => assert.rejects(exercisePager('last', 'native'), /pager lost keyboard focus/));
test('rejects replacement of the focused button with a lookalike', () => assert.rejects(exercisePager('first', 'removed'), /pager lost keyboard focus/));
test('rejects a boundary button without aria-disabled', () => assert.rejects(exercisePager('first', 'silent'), /announce its unavailable state/));
test('rejects repeated boundary navigation despite aria-disabled', () => assert.rejects(exercisePager('last', 'repeat'), /extra boundary navigation/));
