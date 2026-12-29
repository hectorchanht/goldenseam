# Bench can show a wrong total and a chain that disagrees with it

Severity: medium. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F3: w1, w2).

**Problem:** A second change during the full-circuit count-up leaves the old total on screen, 94 for a real 145 (w1). `computeArmour` links across an empty slot, the arrows do not (w2).

**Suggested fix:** w1: stop the old count-up when the bench redraws. w2 is a rule choice: links skip empty slots (draw them) or do not (change the sum and its pinned test).

**Done when:** w1 and w2 print XPASS; move them to `check`.
