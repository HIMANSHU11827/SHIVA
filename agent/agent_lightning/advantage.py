"""Rollout-level advantage calculation (Paper §2.2).

Traditional RL: one rollout = one sample, baseline r_bar = mean(rewards).
Harnessed RL: one rollout rho -> N_rho samples (dynamic, avg 2.4 in paper
Fig10). Samples inherit rho's outcome reward.

Paper finding (§2.2, Fig4):
- Rollout-level: r_bar_rollout = (1+0)/2 = 1/2
- Sample-level: r_bar_sample = (1+1+1+0)/4 = 3/4  (biased)

Rollout-level is principled: retokenization / subagent spawning /
context summarization are incidental harness ops and must not shift
the GRPO/RLOO baseline.

SHIVA specifics: N_rho varies due to:
- subagent_lifecycle.py branching
- conversation_compression.py summarization
- tool_search deferrable unwrap (model_tools.py)
- skill/curator spawning

We implement both for comparison but default to rollout-level.
"""
from __future__ import annotations

import logging
from typing import Dict, List

logger = logging.getLogger(__name__)


class RolloutAdvantage:
    """Compute advantages for GRPO/RLOO under dynamic N_rho."""

    @staticmethod
    def rollout_level(rewards_by_rollout: Dict[str, float],
                      samples_by_rollout: Dict[str, int]) -> Dict[str, float]:
        """Return advantage per rollout (broadcast to its samples).

        Args:
            rewards_by_rollout: rho -> reward (0/1 or scalar)
            samples_by_rollout: rho -> N_rho

        Returns:
            rho -> advantage (same for all samples of rho)
            Baseline = mean over rollouts, NOT samples.
        """
        if not rewards_by_rollout:
            return {}
        rewards = list(rewards_by_rollout.values())
        baseline = sum(rewards) / len(rewards)
        # Optional: std normalization (GRPO)
        # std = (sum((r-baseline)**2 for r in rewards)/len(rewards))**0.5
        adv: Dict[str, float] = {}
        for rho, r in rewards_by_rollout.items():
            adv[rho] = r - baseline
        return adv

    @staticmethod
    def sample_level(rewards_by_sample: List[float]) -> List[float]:
        """Biased sample-level baseline (for ablation only)."""
        if not rewards_by_sample:
            return []
        baseline = sum(rewards_by_sample) / len(rewards_by_sample)
        return [r - baseline for r in rewards_by_sample]

    @staticmethod
    def expand_to_samples(rollout_adv: Dict[str, float],
                          samples_by_rollout: Dict[str, int]) -> List[float]:
        """Expand rollout advantages to flat sample list (trainer order)."""
        flat: List[float] = []
        for rho, n in samples_by_rollout.items():
            adv = rollout_adv.get(rho, 0.0)
            flat.extend([adv] * n)
        return flat

    @staticmethod
    def validate(rewards_by_rollout: Dict[str, float],
                 samples_by_rollout: Dict[str, int]) -> None:
        """Log warning if sample-level would differ materially."""
        if not rewards_by_rollout:
            return
        rollout_baseline = sum(rewards_by_rollout.values()) / len(rewards_by_rollout)
        # Simulate sample-level baseline
        expanded = []
        for rho, n in samples_by_rollout.items():
            expanded.extend([rewards_by_rollout[rho]] * n)
        if expanded:
            sample_baseline = sum(expanded) / len(expanded)
            if abs(rollout_baseline - sample_baseline) > 0.01:
                logger.info(
                    "Advantage gap rollout=%.4f vs sample=%.4f (N_rho varies %s) — using rollout-level",
                    rollout_baseline, sample_baseline, samples_by_rollout
                )
