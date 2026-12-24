# Retry Focus Check

A Playwright assertion helper for a retry flow that removes a button on success. It exercises the button with Enter, checks pending focus and status text, then checks heading focus on success, retry focus on failure, or unchanged focus if the user moved away.

## Run the synthetic fixtures

Use Node.js 22+ with Playwright available. Install it locally with `npm install`, then run `npm test` with Microsoft Edge installed. Alternatively use `BROWSER_CHANNEL=chrome` for installed Chrome. If Playwright is already installed elsewhere, set `PLAYWRIGHT_MODULE` to the file URL of its entry point.

Import `checkRetry` from `retry-focus.mjs` in your own controlled test. Pass your Playwright page, CSS selectors for `retry`, `status`, and `heading`, a `settle(result)` callback to resolve a mocked response and wait for the UI update, the `result` ('success' or 'failure'), and an `expected` map of regular expressions for 'pending', 'success' and 'failure'. The optional `moveFocus` selector models the user leaving the retry button while waiting.

The pending button can stay focusable with `aria-disabled` if the handler also blocks repeat requests; the suite tests that behavior in its fixture. Removing a focused button early and forgetting to transfer focus on success both fail. A pre-mounted status element provides the DOM semantics checked here; this is not a visual or screen-reader announcement test. The fixtures are standalone and make no requests to an upstream application.
