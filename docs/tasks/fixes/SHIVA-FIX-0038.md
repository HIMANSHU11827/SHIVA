# SHIVA-FIX-0038: Add remote & CHANGELOG delta #38

**Category:** 1-Rebrand | **Severity:** P1 | **Estimate:** M | **Group:** 1-Rebrand

**Affected:** `pyproject.toml:3`

**Root Cause:** No remote, cannot diff upstream

**Spec:** Fix Add remote & CHANGELOG delta #38 in 1-Rebrand. Check pyproject.toml:3, implement correct behavior, no regression.

**Acceptance:**
- [ ] File fixed, no TODO left
- [ ] pytest passes for related area
- [ ] no new ruff errors

**Test Plan:** `pytest -q, ruff check, npm --prefix web run typecheck`

**Agent:** coder | **Parallel:** {'parallel': True, 'needs_reviewer': False}

**Evidence:** auto-scan diff_files=33 todos=51

**Status:** pending
