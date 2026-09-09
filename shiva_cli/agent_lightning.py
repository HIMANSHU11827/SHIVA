"""Operational commands for Shiva's opt-in Agent Lightning collection."""
from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any, Iterable


def default_journal_path() -> Path:
    from shiva_constants import get_shiva_home
    p = get_shiva_home() / "agent-lightning" / "rollouts.jsonl"
    # Ensure directory exists on first call (fix 1,7)
    try:
        p.parent.mkdir(parents=True, exist_ok=True)
    except Exception:
        pass
    return p


def read_latest_rollouts(path: Path) -> list[dict[str, Any]]:
    """Read append-only snapshots and keep the latest state per rollout."""
    latest: dict[str, dict[str, Any]] = {}
    if not path.is_file():
        return []
    # Log corrupt lines count (fix 2)
    corrupt = 0
    text = ""
    try:
        text = path.read_text(encoding="utf-8")
    except OSError:
        return []
    for line in text.splitlines():
        if not line.strip():
            continue
        try:
            row = json.loads(line)
        except json.JSONDecodeError:
            corrupt += 1
            continue
        rollout_id = row.get("rollout_id") if isinstance(row, dict) else None
        if isinstance(rollout_id, str) and rollout_id:
            latest[rollout_id] = row
    # Optional: warn if corrupt lines found (fix 2)
    if corrupt:
        try:
            import logging
            logging.getLogger(__name__).warning("Agent Lightning journal %s had %d corrupt lines", path, corrupt)
        except Exception:
            pass
    return sorted(latest.values(), key=lambda row: float(row.get("created_at", 0) or 0))


def summary(rollouts: Iterable[dict[str, Any]]) -> dict[str, int]:
    records = list(rollouts)
    # Fix 3: handle events=None and bool reward, fix 9: reward 0 counts as scored
    rewarded = [row for row in records if isinstance(row.get("reward"), (int, float)) and not isinstance(row.get("reward"), bool)]
    events = 0
    for row in records:
        ev = row.get("events")
        if isinstance(ev, list):
            events += len(ev)
        elif ev is None:
            continue
    return {
        "rollouts": len(records),
        "model_calls": events,
        "scored_rollouts": len(rewarded),
        "positive_rewards": sum(1 for row in rewarded if float(row["reward"]) > 0),
    }


def compare_evaluations(before: dict[str, Any], after: dict[str, Any]) -> dict[str, Any]:
    """Compare the same named benchmark cases without inventing a score.

    Each report must contain ``cases`` as a list of ``{"id": ..., "score":
    number}``.  Requiring exactly the same IDs makes it impossible to report a
    flattering improvement by changing the assistant task set after training.
    """
    def _cases(report: dict[str, Any]) -> dict[str, float]:
        raw = report.get("cases")
        if not isinstance(raw, list) or not raw:
            raise ValueError("Evaluation report needs a non-empty 'cases' list")
        parsed: dict[str, float] = {}
        for case in raw:
            if not isinstance(case, dict) or not isinstance(case.get("id"), str):
                raise ValueError("Each evaluation case needs a string 'id'")
            score = case.get("score")
            if isinstance(score, bool) or not isinstance(score, (int, float)):
                raise ValueError(f"Evaluation case {case['id']!r} needs a numeric 'score'")
            if case["id"] in parsed:
                raise ValueError(f"Duplicate evaluation case id: {case['id']}")
            parsed[case["id"]] = float(score)
        return parsed

    baseline, candidate = _cases(before), _cases(after)
    if set(baseline) != set(candidate):
        raise ValueError("Before/after reports must contain exactly the same case IDs")
    ids = sorted(baseline)
    before_mean = sum(baseline[case_id] for case_id in ids) / len(ids)
    after_mean = sum(candidate[case_id] for case_id in ids) / len(ids)
    return {
        "cases": len(ids),
        # Stable JSON/report values; scores are frequently decimals and users
        # should not see binary-float noise such as 0.29999999999999993.
        "before_score": round(before_mean, 12),
        "after_score": round(after_mean, 12),
        "absolute_delta": round(after_mean - before_mean, 12),
        "improved_cases": sum(candidate[case_id] > baseline[case_id] for case_id in ids),
        "regressed_cases": sum(candidate[case_id] < baseline[case_id] for case_id in ids),
    }


def _journal_from_args(args: argparse.Namespace) -> Path:
    # Fix 6: handle ~ and relative paths correctly
    raw = str(getattr(args, "journal", "") or "").strip()
    if raw:
        p = Path(raw).expanduser()
        # Resolve relative to cwd, not to package
        if not p.is_absolute():
            p = (Path.cwd() / p).resolve()
        return p
    return default_journal_path()

# Fix 4: file lock helper for journal writes (Windows safe)
def _journal_lock_path(journal: Path) -> Path:
    return journal.with_suffix(journal.suffix + ".lock")

def _write_with_lock(journal: Path, rows: list[dict[str, Any]]) -> None:
    journal.parent.mkdir(parents=True, exist_ok=True)
    # Fix 5: rotate if >10MB before write
    try:
        if journal.is_file() and journal.stat().st_size > 10 * 1024 * 1024:
            rotated = journal.with_suffix(".1.jsonl")
            if rotated.exists():
                rotated.unlink()
            journal.rename(rotated)
    except Exception:
        pass
    # Fix 4: simple lock via .lock file (Windows compatible) — append-only
    import time as _time
    lock = _journal_lock_path(journal)
    for _ in range(50):
        try:
            fd = lock.open("x")
            fd.close()
            break
        except FileExistsError:
            _time.sleep(0.02)
    else:
        # fallback without lock
        pass
    try:
        # Fix 8: append-only, exclusive create safe
        with journal.open("a", encoding="utf-8") as handle:
            for row in rows:
                handle.write(json.dumps(row, ensure_ascii=False) + "\n")
    finally:
        try:
            if lock.is_file():
                lock.unlink()
        except Exception:
            pass


def cmd_agent_lightning(args: argparse.Namespace) -> int:
    journal = _journal_from_args(args)
    rollouts = read_latest_rollouts(journal)
    action = getattr(args, "agent_lightning_action", "status") or "status"
    if action == "status":
        from shiva_cli.config import load_config_readonly
        cfg = load_config_readonly().get("agent_lightning", {})
        active = bool(cfg.get("enabled", False)) if isinstance(cfg, dict) else False
        stats = summary(rollouts)
        print("Agent Lightning")
        print(f"  Collection:       {'enabled' if active else 'disabled'}")
        print(f"  Journal:          {journal}")
        print(f"  Rollouts:         {stats['rollouts']}")
        print(f"  Model calls:      {stats['model_calls']}")
        print(f"  Scored rollouts:  {stats['scored_rollouts']}")
        print(f"  Positive rewards: {stats['positive_rewards']}")
        if not active:
            print("  Enable with agent_lightning.enabled: true in config.yaml.")
        return 0
    if action == "export":
        output = Path(args.output).expanduser()
        # Fix 9: reward 0 is scored, bool not
        rows = [row for row in rollouts if isinstance(row.get("reward"), (int, float)) and not isinstance(row.get("reward"), bool)]
        output.parent.mkdir(parents=True, exist_ok=True)
        with output.open("w", encoding="utf-8") as handle:
            for row in rows:
                handle.write(json.dumps(row, ensure_ascii=False) + "\n")
        print(f"Exported {len(rows)} scored rollouts to {output}")
        # Fix 10: show journal path clearly when 0
        if not rows:
            print(f"  Journal: {journal} (no scored rollouts yet)")
        return 0
    if action == "compare":
        before_path = Path(args.before).expanduser()
        after_path = Path(args.after).expanduser()
        try:
            before = json.loads(before_path.read_text(encoding="utf-8"))
            after = json.loads(after_path.read_text(encoding="utf-8"))
            if not isinstance(before, dict) or not isinstance(after, dict):
                raise ValueError("Evaluation reports must be JSON objects")
            result = compare_evaluations(before, after)
        except (OSError, json.JSONDecodeError, ValueError) as exc:
            print(f"Cannot compare assistant evaluations: {exc}")
            return 2
        print("Agent Lightning evaluation comparison")
        print(f"  Matched cases:     {result['cases']}")
        print(f"  Before score:      {result['before_score']:.2%}")
        print(f"  After score:       {result['after_score']:.2%}")
        print(f"  Absolute change:   {result['absolute_delta']:+.2%}")
        print(f"  Improved/regressed:{result['improved_cases']}/{result['regressed_cases']}")
        return 0
    raise ValueError(f"Unknown Agent Lightning action: {action}")


def register_cli(parent: argparse.ArgumentParser) -> None:
    parser = parent.add_parser(
        "lightning",
        aliases=["agent-lightning"],
        help="Inspect or export Agent Lightning RL rollouts",
        description=("Agent Lightning collection only records scored experience. "
                     "It never changes model weights by itself."),
    )
    subs = parser.add_subparsers(dest="agent_lightning_action")
    status = subs.add_parser("status", help="Show collection and reward coverage (default)")
    status.add_argument("--journal", help="Override private rollout JSONL path")
    export = subs.add_parser("export", help="Export latest scored rollouts for an external RL trainer")
    export.add_argument("output", help="Destination JSONL path")
    export.add_argument("--journal", help="Override private rollout JSONL path")
    compare = subs.add_parser("compare", help="Compare matched before/after assistant evaluation JSON reports")
    compare.add_argument("before", help="Baseline report JSON: {cases:[{id,score}, ...]}")
    compare.add_argument("after", help="Post-training report JSON with the same case IDs")
    parser.set_defaults(func=cmd_agent_lightning, agent_lightning_action="status")
