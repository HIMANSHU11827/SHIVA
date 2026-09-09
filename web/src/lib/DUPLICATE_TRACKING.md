# DUPLICATE_TRACKING — SHIVA-FIX HUD frontend

Tracked duplicate pairs (web vs .new, verified 2026-09-07):

1. web/src/lib/cli-commands.ts vs cli-commands.ts.new — 18190 bytes (identical)
2. web/src/lib/slashExec.ts (18741 bytes) vs slashExec.ts.new (19001 bytes) — lazy-import refactor
3. web/src/components/SlashPopover.tsx vs SlashPopover.tsx.new — 10885 bytes (identical)
4. web/src/lib/cli-commands.ts vs shiva_cli/commands.py — registry mirror (single source)
5. web/src/lib/slashExec.ts vs shiva_cli/slash_exec.py — pipeline mirror (EXECUTORS)

Resolution plan: Single source should be shiva_cli/commands.py, delete .new after merge, verified via SHIVA-FIX-0026..0030
Do not delete .new until merge confirmed; keep web/src/lib/*.new for audit.
Note: pop-gather.ts / hud-pops.ts define 25 pops widgetData contract (no .new duplicates).
