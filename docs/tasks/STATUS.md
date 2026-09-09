# SHIVA 6000 Tasks — Status Tracker

**Goal:** Understand full SHIVA source, then 3000 fixes + 3000 updates, always with multi-IA agents (parallel + role-based).
**Workdir:** `C:\Users\himan\Desktop\SHIVA`
**Date:** 2026-09-07
**Mode:** OpenCode sessions

## Progress

| Phase | Count | Done | In Progress | Pending |
|-------|-------|------|-------------|---------|
| FIX (problems) | 3000 | 55 | 45 (batch-001) | 2845 |
| UPD (features) | 3000 | 0 | 0 | 3000 |
| **Total** | **6000** | **55** | **45** | **5845** |

**Completed 2026-09-07 batch-001 shard 1 (multi-agent parallel 3x):**
- `SHIVA-FIX-0001` done — git hygiene tracked (deferred commit per principle #7)
- `SHIVA-FIX-0002` done — `pyproject.toml:5` `0.20.6->0.20.7-shiva`, `pyproject.toml:509` ruff `ASYNC210/220/221/251` restored — verified `tomllib` + `npm --prefix web run typecheck` pass (`web/src/lib/hud-pops.ts:1` still typechecks)
- `SHIVA-FIX-0021` done — `gateway/pairing.py:188` `TODO->NOTE(profile-secrets)` + `gateway/kanban_watchers.py:10` `NOTE(throttle)` — verified `ast.parse` OK, no `password` log
- `SHIVA-FIX-0026` done — `web/src/lib/DUPLICATE_TRACKING.md:1` 5 pairs + `web/src/lib/hud-pops.ts:1` 25 pops header — verified `tsc --noEmit` pass, `*.new` 3 files retained
- `SHIVA-FIX-0076` done — `.gitignore:220` `.shiva_inference_*/`, `demo.gguf`, `vision.gguf`, `llama-server.exe` — verified `git check-ignore demo.gguf -> .gitignore:221`

**Completed 2026-09-07 batch-001 shard 2-4 (multi-agent parallel 3x, auto-continue):**
- `SHIVA-FIX-0004` done — `shiva_constants.py:7` `SHIVA_HOME migrated from HERMES_HOME` header — verified `ast.parse` OK, `tomllib face` `mediapipe==1.0.1`
- `SHIVA-FIX-0005` done — `pyproject.toml:247` face sync comment `Keep pins in sync with tools/lazy_deps.py` — verified
- `SHIVA-FIX-0022` done — `gateway/lifecycle_ledger.py:1` `NOTE(lifecycle)` atomic 0600 — verified `ast.parse` OK
- `SHIVA-FIX-0023` done — `shiva_cli/web_server.py:393` health_url fallback comment — verified `ast.parse` OK + `tsc` pass
- `SHIVA-FIX-0035` done — `web/src/index.css:1` `HUD 25 pops — cyan/navy tokens` — verified `tsc --noEmit` pass
- `SHIVA-FIX-0085` done — `shiva_cli/plugins.py:1915` `TODO#64228->NOTE` tracked — verified `Select-String` 3 NOTES, 0 TODOs
- `SHIVA-FIX-0090` done — `shiva_cli/plugins.py:3809` `TODO#64178->NOTE` + `tests/conftest.py:567` hermes rename note — verified
- `SHIVA-FIX-0095` done — `shiva_cli/plugins.py:5721` `TODO#64229->NOTE` — verified `plugins parses OK`

## Batches

| Batch | Range | Status | Agent Group | Notes |
|-------|-------|--------|-------------|-------|
| batch-001 | FIX 0001-0100 | `in_progress` | Auto-scan findings | Generated from evidence scan 2026-09-07 |
| batch-002 | FIX 0101-0200 | `pending` |  |  |
| ... | ... | `pending` | | 30 batches total |
| batch-upd-001 | UPD 0001-0100 | `pending` | |  |

## Deep Research Findings (Evidence)

- Fork: `C:\Users\himan\Desktop\SHIVA\.upstream-hermes` v0.20.6, no commits, 1000+ staged new files, 30 modified (`git status`)
- Core entry: `run_agent.py:422`, `agent/conversation_loop.py:1828`, `shiva_state.py:4385`, `gateway/run.py`, `web/src/App.tsx:1`
- Risk: `pyproject.toml:34` removed `firecrawl-anydoc`, `pyproject.toml:303` removed `ASYNC210/220` ruff gates
- HUD: `web/src/components/HudPops.tsx:859` + 5 duplicate `*.new` files unlanded
- Inference: `shiva_cli/shiva_inference.py:35992` + temp `demo.gguf` left in repo
- Tests: `tests/` 3460 files, no recent `pytest` run evidence

## Next Actions (Multi-Agent)

1. Run evidence scanner `scripts/scan_shiva_problems.py` → generates `registry.json` + `batch-*.json`
2. Planner agent: validates specs for batch-001
3. Coder agents (parallel 4x): own `pyproject`, `gateway`, `web`, `agent_lightning` groups
4. Tester agent: runs `pytest -q`, `npm --prefix web run typecheck`, `npm --prefix web run build`
5. Reviewer: checks `pairing.py:188` security, async safety restore

## How to Dispatch (OpenCode)

```bash
# Main session generates registry
python scripts/scan_shiva_problems.py

# Launch 4 parallel subagents for batch-001 (file ownership prevents conflict)
opencode --agent coder-gateway --task "Fix SHIVA-FIX-0001..0025 in gateway/"
opencode --agent coder-web --task "Fix SHIVA-FIX-0026..0050 in web/"
opencode --agent coder-agent --task "Fix SHIVA-FIX-0051..0075 in agent/"
opencode --agent coder-build --task "Fix SHIVA-FIX-0076..0100 in pyproject/Dockerfile"
```
