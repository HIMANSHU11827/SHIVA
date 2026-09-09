"""Agent Lightning v1.0 Harnessed Agentic RL adapter for SHIVA.

Implements the 4 challenges from Microsoft Agent Lightning v1.0
(arXiv:2608.17528) on top of SHIVA's harness:

- Proxy-based disaggregation (Trainer owns inference, Harness owns loop)
- Best-effort sample merging with retokenization safety (Eq 9)
- Rollout-level advantage & loss normalization (Eq 16-17)
- Backend scheduling with rollout provenance

Design: ~3.5k LOC principle — this adapter is deliberately compact,
mirrors shiva_inference.py's managed-runtime pattern, and reuses
SHIVA's existing harness (conversation_loop.py, tool_executor.py,
shiva_state.py) without re-implementing it inside verl.

Usage:
    from agent.agent_lightning import LightningProxy, BestEffortMerger,
        RolloutAdvantage, RolloutLoss
"""
from agent.agent_lightning.proxy import LightningProxy, RolloutRecorder
from agent.agent_lightning.merger import BestEffortMerger, MergeResult
from agent.agent_lightning.advantage import RolloutAdvantage
from agent.agent_lightning.loss import RolloutLoss
from agent.agent_lightning.scheduler import RolloutScheduler
from agent.agent_lightning.monitor import RewardHackingMonitor
from agent.agent_lightning.runtime import record_reward

__all__ = [
    "LightningProxy",
    "RolloutRecorder",
    "BestEffortMerger",
    "MergeResult",
    "RolloutAdvantage",
    "RolloutLoss",
    "RolloutScheduler",
    "RewardHackingMonitor",
    "record_reward",
]
