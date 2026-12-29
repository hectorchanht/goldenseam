---
created: 2026-12-29
class: drift
severity: medium
source: .planning/audits/drift-2026-12-29.md (finding 8)
repo: hectorchanht/goldenseam
---

# Make the plate descriptions true

The fire, metal and water jade plates describe combat effects that the code does not have (`index.html:507-510`). Either reword them as flavour or build the effects; that is a design choice.

Also fix zh `guardSub` and `logGuard`: 下下獸擊 means every beast hit, but guard covers only the next one.

## Done when

No plate text states an effect the code lacks, and the zh guard text says the next hit.
