---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 2)
repo: hectorchanht/goldenseam
---

# Run the test suites in CI and pin Playwright

Only `dawn-publish.yml` runs on a push, and a push to `main` deploys. Add a workflow that runs `cd tests && npm ci && npx playwright install chromium && npm test`, and commit a lockfile. Fix `drift-icon-law-flaky` first, or CI will fail at random.

Cloudflare Pages deploys on its own, so a red run does not stop a deploy: work on a branch and merge when green.

## Done when

A push to any branch shows the result of all 11 suites, and the Playwright version is fixed by the lockfile.
