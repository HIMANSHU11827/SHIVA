"""Rollout-level loss normalization (Paper §2.3, Eq14-16).

Three losses:
- L_token-mean (DAPO, Eq14): sum losses / total response tokens in batch
- L_seq-mean (GRPO, Eq15): mean over samples of (mean per sample)
- L_rollout-mean (Eq16, recommended): mean over rollouts of (sum rho / tokens rho)

Under dynamic N_rho, seq-mean overweights rollouts with many samples.
Token-mean is ok in theory but unstable with long negative samples late in training (paper §2.3).
Rollout-mean is principled + stable.

SHIVA: long tool results (terminal, file reads) can create very long samples;
rollout-mean prevents one rollout with 3 tool-loop samples dominating the batch.
"""
from __future__ import annotations

import logging
from typing import Dict, List

logger = logging.getLogger(__name__)


class RolloutLoss:
    """Compute normalized loss for a batch with dynamic N_rho."""

    @staticmethod
    def token_mean(losses_by_sample: List[float], tokens_by_sample: List[int]) -> float:
        """Eq14: sum(l) / sum(tokens)."""
        total_tokens = sum(tokens_by_sample)
        if total_tokens == 0:
            return 0.0
        return sum(losses_by_sample) / total_tokens

    @staticmethod
    def seq_mean(losses_by_sample: List[float], tokens_by_sample: List[int]) -> float:
        """Eq15: mean(sample_mean). Biased under dynamic N_rho."""
        if not losses_by_sample:
            return 0.0
        per_sample = []
        for l, t in zip(losses_by_sample, tokens_by_sample):
            per_sample.append(l / max(1, t))
        return sum(per_sample) / len(per_sample)

    @staticmethod
    def rollout_mean(losses_by_rollout: Dict[str, List[float]],
                     tokens_by_rollout: Dict[str, List[int]]) -> float:
        """Eq16: (1/R) sum_rho ( sum_j l_{rho,j} / sum_j tokens_{rho,j} )."""
        if not losses_by_rollout:
            return 0.0
        per_rollout = []
        for rho, losses in losses_by_rollout.items():
            tokens = tokens_by_rollout.get(rho, [1]*len(losses))
            total_l = sum(losses)
            total_t = sum(tokens)
            per_rollout.append(total_l / max(1, total_t))
        return sum(per_rollout) / len(per_rollout)

    @staticmethod
    def choose_for_harnessed(losses_by_sample: List[float],
                             tokens_by_sample: List[int],
                             rollout_ids: List[str]) -> float:
        """Auto-select rollout-mean when N_rho varies, else token-mean."""
        # Group by rollout
        from collections import defaultdict
        by_rho_losses: Dict[str, List[float]] = defaultdict(list)
        by_rho_tokens: Dict[str, List[int]] = defaultdict(list)
        for l, t, r in zip(losses_by_sample, tokens_by_sample, rollout_ids):
            by_rho_losses[r].append(l)
            by_rho_tokens[r].append(t)
        # Check variance in N_rho
        counts = [len(v) for v in by_rho_losses.values()]
        varies = len(set(counts)) > 1 if counts else False
        if varies:
            return RolloutLoss.rollout_mean(by_rho_losses, by_rho_tokens)
        # Stable batch — token_mean is fine and cheaper
        return RolloutLoss.token_mean(losses_by_sample, tokens_by_sample)
