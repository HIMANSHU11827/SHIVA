# SHIVA Task Spec Template — For Each of 6000 Items (3000 Fixes + 3000 Updates)

Use this template for EVERY task. Required for multi-agent execution (parallel + role-based).

## 12 Required Fields

```yaml
id: SHIVA-FIX-0001        # FIX for problems, UPD for features/updates
category: "1-Rebrand"     # 10 categories (see below)
title: "Short title 5-8 words"
severity: P0|P1|P2|P3      # P0=critical, P1=high, P2=medium, P3=low
affected_files:           # file_path:line_number format
  - "pyproject.toml:34"
  - "tools/file_tools.py:120"
root_cause: "Why it broke / why needed"
spec: "What should happen — inputs, outputs, behavior, constraints"
acceptance_criteria:      # Testable checklist
  - "uv sync passes"
  - "pytest tests/test_... passes"
agent_role: coder|tester|reviewer|planner|docs  # role-based assignment
parallel_group: "A-Gateway"  # for parallel subagents, file ownership
priority: 1-10
estimate: S|M|L|XL         # S=1h, M=4h, L=1d, XL=3d
dependencies: ["SHIVA-FIX-0002"]  # must complete first
test_plan: "Commands to run"
multi_agent: { parallel: true, needs_reviewer: true }
```

## 10 Categories (from deep research 2026-09-07)

| Cat | Name | Fixes | Updates | Key Files |
|-----|------|-------|---------|-----------|
| 1 | Rebrand Drift & Fork Hygiene | 300 | 300 | `pyproject.toml:3`, `shiva_cli/`, `gateway/run.py:2280` |
| 2 | Supply-Chain / Async Safety | 400 | 300 | `pyproject.toml:298`, `tools/lazy_deps.py` |
| 3 | Agent Lightning RL Stack | 300 | 400 | `agent/agent_lightning/*.py:1` (7 files, 3.5k LOC) |
| 4 | Local Inference Runtime | 300 | 300 | `shiva_cli/shiva_inference.py:1`, `shiva_inference_runner.py` |
| 5 | Gateway Stability | 300 | 300 | `gateway/pairing.py:188`, `gateway/run.py`, `shiva_cli/web_server.py:355` |
| 6 | HUD Frontend (25 Pops) | 400 | 400 | `web/src/components/HudPops.tsx:1` (859 lines), `web/src/lib/pop-gather.ts` |
| 7 | Build / Tooling | 200 | 300 | `Dockerfile:1`, `uv.lock`, `web/vite.config.ts:8` |
| 8 | Security / Profile Isolation | 300 | 300 | `shiva_cli/plugins.py:1915,3809`, `gateway/pairing.py:188` |
| 9 | Testing & CI | 300 | 200 | `tests/` 3460 files, `tests-js/` |
| 10 | Docs & Contracts | 200 | 200 | `docs/`, `README.md`, `design-qa.md` |

## File Locations

- Fixes: `docs/tasks/fixes/SHIVA-FIX-XXXX.md`
- Updates: `docs/tasks/updates/SHIVA-UPD-XXXX.md`
- Registry: `docs/tasks/registry.json` (machine-readable)
- Batches: `docs/tasks/batches/batch-001.json` (100 tasks per batch, 30 batches for 3000)
- State: `docs/tasks/STATUS.md` (progress tracking)

## Multi-Agent Execution Rules

1. **Parallel:** Subagents own file groups — never edit same file concurrently. Check `parallel_group`.
2. **Role-based:** Planner creates spec → Coder edits → Tester runs `pytest`/`npm run typecheck` → Reviewer checks security/async → Docs updates.
3. **Evidence:** Every completion must have `verification: {command, result}` — no "fake done".
4. **OpenCode Sessions:** Main session dispatches batch JSON to subagents via `opencode run` or `task` tool. Each subagent works in isolated turn but shares `registry.json`.

## Naming

- `SHIVA-FIX-0001` to `SHIVA-FIX-3000`
- `SHIVA-UPD-0001` to `SHIVA-UPD-3000`
- Batches: `batch-001` (FIX 1-100), ... `batch-030` (FIX 2901-3000), `batch-upd-001` etc.
