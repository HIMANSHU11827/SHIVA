"""Training backend scheduler with rollout provenance (Paper §2.4, Eq17).

Maps variable number of samples per rollout batch onto fixed GPU workers
while preserving:
- Rollout membership (rho)
- Prompt group g_rho
- No within-rollout policy skew (all N_rho samples of one rho in same
  optimizer update)

Paper Eq17: B_train = ∪_{rho∈B_rollout} {(S_{rho,j}, rho, g_rho) | 1≤j≤N_rho}
Flattening changes only physical representation, not statistical weight.

SHIVA: terminal backends run rollouts remotely; scheduler batches
sequences into micro-batches for (verl-like) training while balancing
token workload across DP/TP/PP workers.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Dict, List, Tuple

logger = logging.getLogger(__name__)


@dataclass
class ScheduledBatch:
    """One optimizer update's worth of samples."""

    samples: List[Tuple[str, int, str]]  # (rollout_id, sample_idx, group_id)
    total_tokens: int
    rollout_ids: List[str]


class RolloutScheduler:
    """Partition variable B_train into fixed-worker micro-batches."""

    def __init__(self, max_tokens_per_batch: int = 8192, max_samples_per_batch: int = 32):
        self.max_tokens_per_batch = max_tokens_per_batch
        self.max_samples_per_batch = max_samples_per_batch

    def schedule(self, rollouts: Dict[str, List[int]],
                 tokens_by_sample: Dict[Tuple[str, int], int],
                 group_by_rollout: Dict[str, str]) -> List[ScheduledBatch]:
        """Schedule rollouts -> micro-batches.

        Args:
            rollouts: rho -> list of sample indices [0..N_rho-1]
            tokens_by_sample: (rho, j) -> token count
            group_by_rollout: rho -> g_rho

        Returns:
            List of micro-batches, each containing whole rollouts (no split).
            Rollout boundaries are never broken across batches (paper §2.4).
        """
        # Sort rollouts by total tokens descending for better packing
        rho_order = sorted(rollouts.keys(),
                           key=lambda r: sum(tokens_by_sample.get((r, j), 0) for j in rollouts[r]),
                           reverse=True)

        batches: List[ScheduledBatch] = []
        cur_samples: List[Tuple[str, int, str]] = []
        cur_tokens = 0
        cur_rollouts: List[str] = []

        for rho in rho_order:
            sample_indices = rollouts[rho]
            g = group_by_rollout.get(rho, "default")
            rho_tokens = sum(tokens_by_sample.get((rho, j), 0) for j in sample_indices)
            rho_count = len(sample_indices)

            # Would adding this rho overflow?
            would_overflow_tokens = cur_tokens + rho_tokens > self.max_tokens_per_batch and cur_samples
            would_overflow_count = len(cur_samples) + rho_count > self.max_samples_per_batch and cur_samples

            if would_overflow_tokens or would_overflow_count:
                batches.append(ScheduledBatch(
                    samples=list(cur_samples), total_tokens=cur_tokens,
                    rollout_ids=list(cur_rollouts)))
                cur_samples.clear()
                cur_tokens = 0
                cur_rollouts.clear()

            for j in sample_indices:
                cur_samples.append((rho, j, g))
            cur_tokens += rho_tokens
            cur_rollouts.append(rho)

        if cur_samples:
            batches.append(ScheduledBatch(
                samples=list(cur_samples), total_tokens=cur_tokens,
                rollout_ids=list(cur_rollouts)))

        # Flatten provenance check: every sample retains (rho, g_rho)
        total_scheduled = sum(len(b.samples) for b in batches)
        total_expected = sum(len(v) for v in rollouts.values())
        assert total_scheduled == total_expected, f"scheduled {total_scheduled} != expected {total_expected}"

        return batches

    @staticmethod
    def validate_no_skew(batches: List[ScheduledBatch]) -> bool:
        """Verify no rollout is split across batches."""
        seen: Dict[str, int] = {}
        for idx, b in enumerate(batches):
            for rho in b.rollout_ids:
                if rho in seen:
                    logger.error("Rollout %s split across batches %d and %d — policy skew!", rho, seen[rho], idx)
                    return False
                seen[rho] = idx
        return True
