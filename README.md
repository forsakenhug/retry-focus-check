# Retry Focus Check

A Playwright assertion helper for a retry flow that removes a button on success. It exercises the button with Enter, checks pending focus and status text, then checks heading focus on success, retry focus on failure, or unchanged focus if the user moved away.

## Run the synthetic fixtures

Use Node.js 22+ with Playwright available. Install it locally with `npm install`, then run `npm test` with Microsoft Edge installed. Alternatively use `BROWSER_CHANNEL=chrome` for installed Chrome. If Playwright is already installed elsewhere, set `PLAYWRIGHT_MODULE` to the file URL of its entry point.

Import `checkRetry` from `retry-focus.mjs` in your own controlled test. Pass your Playwright page, CSS selectors for `retry`, `status`, and `heading`, a `settle(result)` callback to resolve a mocked response and wait for the UI update, the `result` ('success' or 'failure'), and an `expected` map of regular expressions for 'pending', 'success' and 'failure'. The optional `moveFocus` selector models the user leaving the retry button while waiting.

The pending button can stay focusable with `aria-disabled` if the handler also blocks repeat requests; the suite tests that behavior in its fixture. Removing a focused button early and forgetting to transfer focus on success both fail. A pre-mounted status element provides the DOM semantics checked here; this is not a visual or screen-reader announcement test. The fixtures are standalone and make no requests to an upstream application.

### Check keyboard focus at the first or last page

```js
import { checkPagerBoundary } from './pager-boundary.mjs';

await checkPagerBoundary(page, {
  button: '#next',
  waitForPage: () => confirmLastPageRendered(),
  assertBoundaryUnchanged: () => confirmNoExtraNavigation(),
});
```

Start one page before the boundary. `waitForPage` must assert that the expected
page or result is loaded. By default the same button must keep focus and
expose `aria-disabled="true"`. If your UI transfers focus by design, pass
`focusAfter` with the intended target selector instead. When focus stays on
the button, the optional `assertBoundaryUnchanged` callback verifies that
repeated Enter and Space did not request another page.

The tests use synthetic pages in Edge. This helper does not test screen
reader announcements or certify accessibility.

The boundary check was also exercised against the real React Pager and Base UI
button from [rss2torznab 04fd4f5](https://github.com/rknightion/rss2torznab/tree/04fd4f5133cbe2c9f2e5e0654b8855fd3e6c5464)
in a local fixture with fictional paging data. Edge moved focus to the body
after Previous reached page 1 and after Next reached page 3. With only
`focusableWhenDisabled` added to the two buttons in a local control, both
retained focus and neither repeated Enter nor Space navigated again. This
exercises the shared Pager, not the full console or any other issue scenario.


### Check a numbered page when it becomes current

```js
import { checkCurrentPage } from './pager-boundary.mjs';

await checkCurrentPage(page, {
  button: 'button[aria-label="Go to page 3"]',
  waitForPage: () => confirmPageThreeRendered(),
  assertUnchanged: () => confirmNoExtraNavigation(),
});
```

Start on a different page with focus before the target in the normal tab
order. The helper uses Tab and Enter (not programmatic focus), checks that
the requested number becomes `aria-current="page"` without losing focus, and
checks repeated Enter and Space. This pattern does not require
`aria-disabled` on the current page if the application already ignores repeat
activation.

An isolated Chromium fixture on [Lakira dev 6d356a1](https://github.com/dimaszisby/lakira-frontend/tree/6d356a104d46845a2775841620b38beefbe1e388)
reproduced focus loss at page number 3 and with Next/Previous arriving at an
end. A local control kept those buttons focusable and ignored repeated
activation. This exercises the shared Pagination component, not the Metrics
page, Load more flow, or assistive technology announcements.

## Focus across a background refresh

Use a selector tied to a logical item rather than a row number or a button
label shared by several rows. Put focus on the control before the check.

```js
import { checkRefreshFocus } from './refresh-focus.mjs';

await checkRefreshFocus(page, {
  before: '[data-download-id="7"] button.retry',
  refresh: () => page.evaluate(() => window.refreshDownloads()),
  waitForRefresh: () => page.locator('[data-revision="2"]').waitFor(),
});
```

For a periodic refresh, pass a no-op trigger and wait for a marker written
by the next render. If the focused item disappears, an explicit `after`
selector can assert a deliberate fallback. A moved item with the same label
is not considered the same control unless its stable selector still matches.

In a local fixture using the polling attributes, retry button and vendored
HTMX 2.0.11 from [Zuppa #112](https://github.com/Superredstone/Zuppa/issues/112),
the second live poll moved focus to BODY. The same fixture with unique, stable
IDs per download and action preserved focus during a reorder. This isolates
the keyboard behavior: it did not run Zuppa's backend or test screen-reader
announcements.

### Check a manual refresh with a busy button

Call checkManualRefresh from refresh-focus.mjs after reaching the refresh
button via Tab. Provide its selector, an independent requestCount callback and
a settle callback that resolves the controlled request. The helper checks that
Enter starts one request, that native keyboard focus stays while busy, and that
repeated Enter and Space do not start extra requests. Set expectedAfter when
completion intentionally moves focus to another element.

In an isolated Edge fixture with the manualRefresh and setStale functions from
[graph2otel d9b7858](https://github.com/rknightion/graph2otel/tree/d9b7858222aadd4ef28ef5c326bcb6817030c531),
focus fell to BODY both during and after manual refresh, and when the focused
retry banner closed. A local control kept Refresh focusable and transferred
focus only if it was still inside the closing banner. The fixture used a
controlled promise, not the full console, live data or a screen reader.

### Preserve a text field's caret during a refresh

For a text input or textarea that should keep its text and selection across
an unrelated render, use the separate assertion in selection-refresh.mjs:

```js
import { checkRefreshSelection } from './selection-refresh.mjs';
await checkRefreshSelection(page, {
  before: '#search',
  refresh: () => page.evaluate(() => window.refreshResults()),
  waitForRefresh: () => page.locator('[data-revision="2"]').waitFor(),
});
```

Focus the field and set a caret or selection first. The helper reads the
value, selection start/end, direction and actual DOM focus both before and
after the refresh. Use a stable selector (or explicit after selector).
The caller must provide a completion marker that identifies the new render
and does not already match the old DOM. A deterministic no-op trigger is
suitable for an autonomous update. For text inputs supporting the DOM
selection APIs and textareas only, not contenteditable or number fields.
It does not simulate model execution, screen readers or IME composition.

[Multimodal.cpp #1124](https://github.com/KittenML/multimodal.cpp/issues/1124)
was reproduced in an offline Edge fixture using the exact single swap
function from main 38d8bae4. The existing focus-only check passed; the new
assertion caught both a caret moved from 9 to 0 in a plain input and a
backward selection [2,5] collapsed to 0 in a textarea. Subsequent typing
landed at the beginning instead of resuming at the caret or replacing the
range. The test isolates the DOM helper, not the full Playground or a
running model.
