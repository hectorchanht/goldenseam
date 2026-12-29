---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 6)
repo: hectorchanht/goldenseam
---

# Stop the Google Fonts stylesheet from blocking the game

The stylesheet in the head holds back every script after it. With the request held for 5 s the bench appeared after 5.7 s. Load it without blocking, or host the fonts with the site.

## Done when

A test holds the fonts request for 5 s and the bench still appears within 1 s.
