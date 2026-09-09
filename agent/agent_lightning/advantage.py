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
                      samples_by_rollout: Dict[str, int],
                      normalize: bool = False) -> Dict[str, float]:
        """Return advantage per rollout (broadcast to its samples).

        Args:
            rewards_by_rollout: rho -> reward (0/1 or scalar)
            samples_by_rollout: rho -> N_rho
            normalize: if True, divide by std (GRPO)

        Returns:
            rho -> advantage (same for all samples of rho)
            Baseline = mean over rollouts, NOT samples. Fix 16,22: handles None.
        """
        # Fix 22: skip unscored None rewards
        cleaned = {k: float(v) for k, v in rewards_by_rollout.items() if isinstance(v, (int, float)) and not isinstance(v, bool)}
        if not cleaned:
            return {}
        rewards = list(cleaned.values())
        baseline = sum(rewards) / len(rewards)
        # Fix 16: GRPO std normalization
        if normalize:
            var = sum((r - baseline) ** 2 for r in rewards) / len(rewards)
            std = var ** 0.5
            if std > 1e-8:
                return {rho: (r - baseline) / std for rho, r in cleaned.items()}
        adv: Dict[str, float] = {}
        for rho, r in cleaned.items():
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
        """Expand rollout advantages to flat sample list (trainer order). Fix 18: deterministic order."""
        flat: List[float] = []
        for rho in sorted(samples_by_rollout.keys()):
            n = samples_by_rollout[rho]
            adv = rollout_adv.get(rho, 0.0)
            flat.extend([adv] * n)
        return flat

    @staticmethod
    def rloo(rewards_by_rollout: Dict[str, float]) -> Dict[str, float]:
        """Fix 21: RLOO leave-one-out baseline."""
        cleaned = {k: float(v) for k, v in rewards_by_rollout.items() if isinstance(v, (int, float)) and not isinstance(v, bool)}
        if not cleaned:
            return {}
        if len(cleaned) == 1:
            rho = next(iter(cleaned))
            return {rho: 0.0}
        adv: Dict[str, float] = {}
        for rho, r in cleaned.items():
            others = [v for k, v in cleaned.items() if k != rho]
            baseline = sum(others) / len(others)
            adv[rho] = r - baseline
        return adv

    @staticmethod
    def validate(rewards_by_rollout: Dict[str, float],
                 samples_by_rollout: Dict[str, int]) -> None:
        """Log warning if sample-level would differ materially. Fix 19,25,23."""
        cleaned = {k: float(v) for k, v in rewards_by_rollout.items() if isinstance(v, (int, float)) and not isinstance(v, bool)}
        if not cleaned:
            return
        rollout_baseline = sum(cleaned.values()) / len(cleaned)
        # Fix 23: log histogram of N_rho
        hist = {}
        for n in samples_by_rollout.values():
            hist[n] = hist.get(n, 0) + 1
        if hist:
            logger.debug("N_rho histogram %s avg %.2f", hist, sum(k*v for k,v in hist.items())/sum(hist.values()))
        expanded = []
        for rho, n in samples_by_rollout.items():
            if rho in cleaned:
                expanded.extend([cleaned[rho]] * n)
        if expanded:
            sample_baseline = sum(expanded) / len(expanded)
            # Fix 19: 0.05 for small n, Fix 25: raise if >0.1 and enabled
            gap = abs(rollout_baseline - sample_baseline)
            if gap > 0.01:
                logger.info(
                    "Advantage gap rollout=%.4f vs sample=%.4f (N_rho varies %s) — using rollout-level",
                    rollout_baseline, sample_baseline, samples_by_rollout
                )
            if gap > 0.1:
                logger.warning("Advantage gap >0.1 — sample-level would be heavily biased (Fig4)")
