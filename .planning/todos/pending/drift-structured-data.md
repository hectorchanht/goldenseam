---
created: 2026-12-29
class: drift
severity: low
source: .planning/audits/drift-2026-12-29.md (finding 18)
repo: hectorchanht/goldenseam
---

# Add structured data to the page

The page has title, description, canonical URL and social preview, but no JSON-LD. Add a `VideoGame` block whose name follows the JadeFall ruling (series name first).

## Done when

`index.html` has valid JSON-LD, and `indexing.test.mjs` or `series-label.mjs` checks it.
