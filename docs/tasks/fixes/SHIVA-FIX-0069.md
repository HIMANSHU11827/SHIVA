# SHIVA-FIX-0069: Normalize SHIVA_HOME vs HERMES_HOME bridges #69

**Category:** 1-Rebrand | **Severity:** P1 | **Estimate:** M | **Group:** 1-Rebrand

**Affected:** `gateway/run.py:2280`

**Root Cause:** 40 env bridges, incomplete migration

**Spec:** Fix Normalize SHIVA_HOME vs HERMES_HOME bridges #69 in 1-Rebrand. Check gateway/run.py:2280, implement correct behavior, no regression.

**Acceptance:**
- [ ] File fixed, no TODO left
- [ ] pytest passes for related area
- [ ] no new ruff errors

**Test Plan:** `pytest -q, ruff check, npm --prefix web run typecheck`

**Agent:** coder | **Parallel:** {'parallel': True, 'needs_reviewer': False}

**Evidence:** auto-scan diff_files=33 todos=51

**Status:** pending
