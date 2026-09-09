# SHIVA-FIX-0002: Bump version 0.20.6->0.20.7-shiva #2

**Category:** 1-Rebrand | **Severity:** P1 | **Estimate:** M | **Group:** 1-Rebrand

**Affected:** `pyproject.toml:5`

**Root Cause:** Version not bumped despite 3.5k LOC divergence

**Spec:** Fix Bump version 0.20.6->0.20.7-shiva #2 in 1-Rebrand. Check pyproject.toml:5, implement correct behavior, no regression.

**Acceptance:**
- [ ] File fixed, no TODO left
- [ ] pytest passes for related area
- [ ] no new ruff errors

**Test Plan:** `pytest -q, ruff check, npm --prefix web run typecheck`

**Agent:** coder | **Parallel:** {'parallel': True, 'needs_reviewer': False}

**Evidence:** auto-scan diff_files=33 todos=51

**Status:** done

## Verification (2026-09-07, multi-agent)
- `pyproject.toml:5` version `0.20.7-shiva` verified via `tomllib`
- `pyproject.toml:509` ruff `select = ["PLW1514","ASYNC210","ASYNC220","ASYNC221","ASYNC251"]` restored per #91912
- `npm --prefix web run typecheck` passed (tsc --noEmit exit 0)
- parallel_group `1-Rebrand` file ownership respected
