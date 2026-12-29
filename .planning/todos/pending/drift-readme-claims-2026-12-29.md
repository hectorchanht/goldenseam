# README claims that no longer match the code

Severity: medium. Filed 2026-12-29. Source: `.planning/audits/drift-2026-12-29.md` (F4).

**Problem:** Coach slot (`README.md:18`), who reads `DIFFS` (`:20`), 5 of 13 suites and no browser install step (`:39-44`), deploy scripts missing on this Mac (`:11`, `:13`).

**Suggested fix:** Correct both README.md and README.en.md. Find out where `gh-push-dist.py` lives and whether it is still the way to ship; a dist push might drop `tests/`, `functions/` and `.planning/`, so check that first.

**Done when:** Each named line matches the code, and `series-label.mjs` still passes.
