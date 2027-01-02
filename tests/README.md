# Tests

`cd tests && npm install && npm test` runs every suite (Playwright, Chromium). `BUG` lines are reported bugs still open.

New browser suite: import the setup from `lib/harness.mjs`, then add the suite to `test` in `package.json`.

## Does the new suite catch anything?

1. Add a few breaks for it to `BREAKS` in `mutation.mjs`: a name, a text in `index.html`, its replacement.
2. Run `npm run mutation -- <suite>` (default `arrival`, several minutes). It works on a temporary copy of the page.
3. `MISSED` = the suite stays green on a broken page: add a check. `STALE` = the page changed: update the text.
