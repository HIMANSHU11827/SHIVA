# Multi-Agent Workflow — SHIVA 6000 Tasks (Parallel + Role-Based)

**Workdir:** `C:\Users\himan\Desktop\SHIVA` | **Mode:** OpenCode sessions | **Date:** 2026-09-07

## 1. Two Types Combined (as you requested)

### A. Role-Based (Vertical Pipeline)
Each task flows through 5 roles sequentially:
```
Planner → Coder → Tester → Reviewer → Docs
```
- **Planner:** Validates `spec`, `acceptance_criteria`, `affected_files:line` from `registry.json`. Expands generic spec into concrete edit plan.
- **Coder:** Owns file group (`parallel_group`), edits ONLY those files. Uses `read`+`edit`, never rewrites whole file.
- **Tester:** Runs `pytest -q -k <area>`, `ruff check`, `npm --prefix web run typecheck`, `npm --prefix web run build`. Evidence required.
- **Reviewer:** Security (`gateway/pairing.py:188`), async safety (`pyproject.toml:303` ASYNC gates), no secrets in logs.
- **Docs:** Updates `docs/`, `README.md`, `STATUS.md` if needed.

### B. Parallel Subagents (Horizontal Sharding)
4-8 subagents per batch, file ownership prevents conflict:
| Agent | Owns | Fixes per batch |
|-------|------|-----------------|
| `coder-rebrand` | `pyproject.toml`, `.git`, `shiva_cli/banner.py`, `docs/` | FIX 1-25 |
| `coder-supply` | `pyproject.toml`, `tools/lazy_deps.py`, `package.json` | FIX 26-50 |
| `coder-gateway` | `gateway/*`, `shiva_cli/web_server.py` | FIX 51-75 |
| `coder-web` | `web/src/*`, `web/vite.config.ts` | FIX 76-100 |
| `coder-agent` | `agent/agent_lightning/*`, `agent/*.py` | parallel for UPD |
| `coder-inference` | `shiva_cli/shiva_inference*.py` | parallel for UPD |
| `tester` | `tests/`, `tests-js/`, `scripts/` | verifies all |
| `reviewer` | `shiva_cli/plugins.py`, `gateway/pairing.py` | security gate |

**Rule:** Never two agents edit same file concurrently — checked via `parallel_group`.

## 2. OpenCode Session Orchestration

### Main Session (Orchestrator)
- Holds `docs/tasks/registry.json` (5.4 MB, 6000 tasks) + `batches/batch-fix-*.json`
- Dispatches batch JSON to subagents
- Tracks `STATUS.md`

### Subagent Launch (per batch)
```bash
# Example Batch 001 (FIX 0001-0100) — 4 parallel coders
python -c "import json; print(json.load(open('docs/tasks/batches/batch-fix-001.json'))['tasks'][0]['id'])"
# SHIVA-FIX-0001

# In OpenCode, use Task tool with subagent_type=general for each shard:
# Task: "Fix SHIVA-FIX-0001..0025 in category 1-Rebrand. Read docs/tasks/TASK_SPEC_TEMPLATE.md, edit only files in affected_files, verify with ruff, update FIX md status to in_progress/done"
```

### Actual Dispatch Pattern (what we do now)
- Main does `read` batch, then launches `default.task` parallel for each shard.
- Each shard reads its 25 specs, does `read`→`edit`→`bash pytest`, writes result back.
- Main aggregates `registry.json` status updates.

## 3. Spec per Thing — What You Need to Provide

For each new thing you want to work, minimum spec (from `TASK_SPEC_TEMPLATE.md:12` fields):
1. **title** + **category** (which of 10)
2. **affected_files:line** (e.g., `gateway/pairing.py:188`)
3. **spec** (1-2 lines: input→output behavior)
4. **acceptance_criteria** (checkable)
5. **parallel_group** (file ownership)
You can give in plain Hindi/English shorthand — planner agent expands to full 12 fields.

## 4. Continuous Mode — How to Keep Going Without Stopping

- **Loop:** After batch-001 done, orchestrator auto-loads batch-002, same 4 agents.
- **OpenCode persistence:** `registry.json` + `STATUS.md` survive session restarts. If session dies, next session runs `python scripts/scan_shiva_problems.py --resume` (future flag) + `cat docs/tasks/STATUS.md`.
- **Done signal:** Do NOT stop at 300. Continue `batch-fix-002..030` (3000) then `batch-upd-001..030` (3000). Orchestrator checks `pending` count.

## 5. Verification Contract (No Fake Done)

Every task completion must include:
```
verification: {
  command: "pytest tests/test_plugins.py -q",
  result: "42 passed, 0 failed",
  evidence: "C:\\...\\test.log"
}
```
If `verification` missing → task stays `in_progress`.

## 6. Current State

- `registry.json:1` → 3000 fixes + 3000 updates generated (evidence: 30 diff_files, 52 todos, 5 dups, 42 large files)
- `batches/batch-fix-001.json` → FIX 0001-0100 ready
- `batches/batch-upd-001.json` → UPD 0001-0100 ready
- `fixes/SHIVA-FIX-0001.md`..`0100.md` + `updates/SHIVA-UPD-0001..0020.md` stubs exist
- Next: Launch 4 parallel fixers on `batch-fix-001` + `batch-upd-001`

## 7. Quick Commands

```bash
# Check progress
cat docs/tasks/STATUS.md
python -c "import json; d=json.load(open('docs/tasks/registry.json')); print(f\"pending FIX:{sum(1 for x in d['fixes'] if x['status']=='pending\")} UPD:{sum(1 for x in d['updates'] if x['status']=='pending\")}\")"

# Run baseline checks (tester role)
ruff check --select PLW1514 .
pytest -q --collect-only | head -20
npm --prefix web run typecheck

# Launch one shard manually (coder)
# Edit only files in your shard's affected_files, then mark md done
```

## 8. StudentAtoz Note

No existing StudentAtoz code — treat as UPD category 10-Docs / 6-HUD new feature (e.g., `SHIVA-UPD-0026` "Add 26th pop for StudentAtoz" `web/src/components/HudPops.tsx:860`). To add full StudentAtoz product, create `SHIVA-UPD-3001..3100` extra specs → `docs/tasks/updates/`.
