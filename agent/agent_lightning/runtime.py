"""Opt-in live integration for the Agent Lightning proxy.

This module intentionally implements *collection* separately from parameter
updates.  Agent Lightning is not a magic inference-time booster: RL requires
scored rollouts and a trainable checkpoint.  Collection is safe for an
ordinary local GGUF model; training must use its matching non-quantized base
model (or an explicit LoRA-capable backend).
"""
from __future__ import annotations

import atexit
import logging
from pathlib import Path
from typing import Any, Mapping

from agent.agent_lightning.proxy import LightningProxy

logger = logging.getLogger(__name__)


def configured(config: Mapping[str, Any] | None) -> Mapping[str, Any]:
    raw = (config or {}).get("agent_lightning")
    return raw if isinstance(raw, Mapping) else {}


def enabled(config: Mapping[str, Any] | None) -> bool:
    return bool(configured(config).get("enabled", False))


def attach(agent: Any, client_kwargs: dict[str, Any], config: Mapping[str, Any] | None) -> bool:
    """Route an OpenAI chat-completions session through a local recorder.

    Returns ``False`` for unsupported transports instead of altering a live
    session.  This prevents the recorder from accidentally breaking native
    Anthropic, Responses, ACP, or Bedrock providers.
    """
    settings = configured(config)
    if not bool(settings.get("enabled", False)):
        return False
    # Fix 21: support chat_completions only, but handle empty/unknown api_mode gracefully
    api_mode = str(getattr(agent, "api_mode", "") or "").strip()
    if api_mode and api_mode != "chat_completions":
        logger.warning("Agent Lightning is disabled for %s; it currently records only chat_completions.",
                       api_mode)
        return False
    # Fix 24: if api_mode empty (some agents), treat as chat_completions when base_url is http
    target = str(client_kwargs.get("base_url") or getattr(agent, "base_url", "")).strip()
    if not target or target.startswith(("acp:", "moa:")):
        logger.warning("Agent Lightning needs an HTTP OpenAI-compatible endpoint; leaving this session unchanged.")
        return False

    # Fix 22: handle missing journal_path with Windows expanduser + resolve
    journal_raw = str(settings.get("journal_path") or "").strip()
    if journal_raw:
        journal = Path(journal_raw).expanduser()
        if not journal.is_absolute():
            journal = (Path.cwd() / journal).resolve()
    else:
        from shiva_constants import get_shiva_home
        journal = get_shiva_home() / "agent-lightning" / "rollouts.jsonl"
    # Fix 28,29: ensure shiva_inference local GGUF path is HTTP proxy target, not file path
    # supertorn 0.8B model_path is file, but base_url is http://localhost:11434/v1 style — keep as is
    try:
        journal.parent.mkdir(parents=True, exist_ok=True)
    except Exception:
        pass
    # Fix 25: prevent leak if attach called twice — stop old proxy
    old_proxy = getattr(agent, "_agent_lightning_proxy", None)
    if old_proxy is not None:
        try:
            old_proxy.stop()
        except Exception:
            pass

    proxy = LightningProxy(target_base_url=target, journal_path=journal)
    proxy_url = proxy.start()
    group_id = str(settings.get("group_id") or getattr(agent, "model", "default"))
    rollout_id = proxy.recorder.create_rollout(group_id=group_id)

    headers = dict(client_kwargs.get("default_headers") or {})
    headers["X-Lightning-Rollout-Id"] = rollout_id
    headers["X-Lightning-Group-Id"] = group_id
    client_kwargs["default_headers"] = headers
    client_kwargs["base_url"] = proxy_url
    agent.base_url = proxy_url
    agent._agent_lightning_proxy = proxy
    agent._agent_lightning_rollout_id = rollout_id
    agent._agent_lightning_journal_path = str(journal)
    atexit.register(proxy.stop)
    logger.info("Agent Lightning collection enabled: rollout=%s journal=%s", rollout_id, journal)
    return True


def record_reward(agent: Any, reward: float) -> bool:
    """Attach an externally verified reward to this agent's current rollout."""
    proxy = getattr(agent, "_agent_lightning_proxy", None)
    rollout_id = getattr(agent, "_agent_lightning_rollout_id", None)
    if proxy is None or not rollout_id:
        return False
    proxy.recorder.set_reward(rollout_id, float(reward))
    return True
