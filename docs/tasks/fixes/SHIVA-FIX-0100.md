# SHIVA-FIX-0100: Replace hermes references in docs examples #100

**Category:** 1-Rebrand | **Severity:** P1 | **Estimate:** M | **Group:** 1-Rebrand

**Affected:** `docs/:1`

**Root Cause:** Docs still reference hermes paths

**Spec:** Fix Replace hermes references in docs examples #100 in 1-Rebrand. Check docs/:1, implement correct behavior, no regression.

**Acceptance:**
- [ ] File fixed, no TODO left
- [ ] pytest passes for related area
- [ ] no new ruff errors

**Test Plan:** `pytest -q, ruff check, npm --prefix web run typecheck`

**Agent:** coder | **Parallel:** {'parallel': True, 'needs_reviewer': False}

**Evidence:** auto-scan diff_files=33 todos=51

**Status:** pending
