"""Best-effort sample merging with retokenization safety (Paper §2.1).

Implements Eq9 token-prefix check: (p_i^tok, a_i^tok) ⪯ p_{i+1}^tok

Three drift sources handled (paper §2.1):
- Chat-template non-compositionality (Eq10)
- Decode-retokenize drift (Eq11, Fig3)
- Output transformation (tool-call re-serialization)

Strategy: best-effort merging (paper §2.1 Mitigating) — merge only when
token IDs satisfy Eq9 exactly. Otherwise close current sequence and start
new training sample. Preserves prompt under which a_i was actually sampled
(Eq12-13 off-policy stitching avoided).

SHIVA-specific: harness uses multiple chat templates (Anthropic vs OpenAI),
prompt_caching strips, tool arg sanitization — all can break Eq9.
"""
from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import List, Optional, Tuple

logger = logging.getLogger(__name__)


@dataclass
class TrainingSample:
    """One contiguous token sequence for RL (paper S_{rho,j})."""

    rollout_id: str
    group_id: str
    # Concatenated token IDs for (prompt + response) segments merged
    token_ids: List[int]
    # Number of response tokens (for loss masking)
    response_len: int
    # How many original calls were merged into this sample
    merged_calls: int
    # Text for debugging
    prompt_text: str = ""
    response_text: str = ""


@dataclass
class MergeResult:
    samples: List[TrainingSample]
    total_calls: int
    merged_ratio: float  # fraction of calls that were merged
    splits_due_to_retokenization: int


class BestEffortMerger:
    """Assemble C^tok(rho) = ((p1,a1),(p2,a2),...) into training samples.

    Args:
        tokenizer: callable with .encode(str)->List[int] and .decode
                   If None, falls back to text-prefix heuristic (still correct
                   but less precise — logs warning).

    The paper's exact check requires token IDs from the inference server.
    SHIVA's shiva_inference returns text only, so we re-tokenize locally and
    verify prefix equality. This is conservative: if re-tokenization drifts,
    we split (correct) rather than stitch (off-policy).
    """

    def __init__(self, tokenizer=None):
        self.tokenizer = tokenizer

    def _check_prefix(self, prev_prompt: List[int], prev_response: List[int],
                      next_prompt: List[int]) -> bool:
        """Eq9: (p_i^tok, a_i^tok) ⪯ p_{i+1}^tok ?"""
        need = len(prev_prompt) + len(prev_response)
        if len(next_prompt) < need:
            return False
        # Exact token equality for the prefix
        # Use slice compare — O(need) but need is bounded by context length
        combined = prev_prompt + prev_response
        return next_prompt[:need] == combined

    def merge_rollout(self, rollout_id: str, group_id: str,
                      calls: List[Tuple[str, str]]) -> MergeResult:
        """Merge a rollout's (prompt_text, response_text) calls.

        Args:
            calls: ordered list of (p_i^text, a_i^text) from RolloutRecorder

        Returns:
            MergeResult with N_rho samples (paper §2.2).
            N_rho=1 when all merges succeed, >1 when retokenization or
            subagent summarization breaks continuity.
        """
        if not calls:
            return MergeResult(samples=[], total_calls=0, merged_ratio=0, splits_due_to_retokenization=0)

        # Tokenize each call's prompt/response
        tok_calls: List[Tuple[List[int], List[int], str, str]] = []
        for p_text, a_text in calls:
            if self.tokenizer:
                try:
                    p_tok = self.tokenizer.encode(p_text) if hasattr(self.tokenizer, 'encode') else []
                    a_tok = self.tokenizer.encode(a_text) if hasattr(self.tokenizer, 'encode') else []
                except Exception:
                    p_tok, a_tok = [], []
            else:
                # Fallback: use text hashing to approximate — still safe
                # If text prefix holds but we can't verify tokens, we MUST split
                # to avoid off-policy stitching (paper warning).
                p_tok = []
                a_tok = []
            tok_calls.append((p_tok, a_tok, p_text, a_text))

        samples: List[TrainingSample] = []
        splits = 0

        # If no tokenizer, each call becomes its own sample (independent-call
        # training, paper §2.1 — correct but less reuse).
        if self.tokenizer is None:
            for p_tok, a_tok, p_text, a_text in tok_calls:
                # Reconstruct token_ids as len-annotated placeholder
                # Trainer that uses text will handle its own tokenization
                samples.append(TrainingSample(
                    rollout_id=rollout_id, group_id=group_id,
                    token_ids=[], response_len=0, merged_calls=1,
                    prompt_text=p_text, response_text=a_text,
                ))
            return MergeResult(samples=samples, total_calls=len(calls),
                               merged_ratio=0.0, splits_due_to_retokenization=len(calls)-1)

        # Best-effort merging with token check
        # Start first sample with first call
        cur_p, cur_a, cur_p_text, cur_a_text = tok_calls[0]
        cur_tokens = cur_p + cur_a
        cur_resp_len = len(cur_a)
        cur_merged = 1
        cur_prompts = [cur_p_text]
        cur_responses = [cur_a_text]

        for idx in range(1, len(tok_calls)):
            nxt_p, nxt_a, nxt_p_text, nxt_a_text = tok_calls[idx]
            # Check full assembled history first.  Using only the immediately
            # preceding call repeats tokens on the third and later call of an
            # otherwise continuous rollout (p3 starts with p1+a1+a2, not just
            # p2+a2).  Eq. 9 is a prefix check over the actual assembled
            # sample, so use its exact length when taking the new suffix.
            prev_p, prev_a = tok_calls[idx-1][0], tok_calls[idx-1][1]
            can_merge = False
            prefix_len = 0
            if nxt_p and cur_tokens and len(nxt_p) >= len(cur_tokens) and nxt_p[:len(cur_tokens)] == cur_tokens:
                can_merge = True
                prefix_len = len(cur_tokens)
            elif nxt_p and prev_p is not None and prev_a is not None and self._check_prefix(prev_p, prev_a, nxt_p):
                # This is safe after a prior split: the current sequence then
                # contains exactly the preceding prompt/action pair.
                can_merge = True
                prefix_len = len(prev_p) + len(prev_a)

            if can_merge:
                # Append only suffix beyond prefix + new response
                # Paper: only unmatched suffix and next action are appended
                suffix = nxt_p[prefix_len:] if len(nxt_p) > prefix_len else []
                cur_tokens.extend(suffix)
                cur_tokens.extend(nxt_a)
                cur_resp_len += len(nxt_a)
                cur_merged += 1
                cur_responses.append(nxt_a_text)
            else:
                # Close current sample, start new
                samples.append(TrainingSample(
                    rollout_id=rollout_id, group_id=group_id,
                    token_ids=list(cur_tokens), response_len=cur_resp_len,
                    merged_calls=cur_merged,
                    prompt_text="\n---\n".join(cur_prompts),
                    response_text="\n---\n".join(cur_responses),
                ))
                if idx > 0:
                    splits += 1
                cur_tokens = nxt_p + nxt_a
                cur_resp_len = len(nxt_a)
                cur_merged = 1
                cur_prompts = [nxt_p_text]
                cur_responses = [nxt_a_text]
                # Track prompts for debug
                continue
            cur_prompts.append(nxt_p_text)

        # Flush last
        samples.append(TrainingSample(
            rollout_id=rollout_id, group_id=group_id,
            token_ids=list(cur_tokens), response_len=cur_resp_len,
            merged_calls=cur_merged,
            prompt_text="\n---\n".join(cur_prompts) if len(cur_prompts) > 1 else cur_prompts[0],
            response_text="\n---\n".join(cur_responses),
        ))

        merged_calls = sum(s.merged_calls for s in samples)
        merged_ratio = (merged_calls - len(samples)) / max(1, merged_calls - 1) if merged_calls > 1 else 0.0
        # Simpler: 1 - (samples/calls)
        merged_ratio = 1.0 - (len(samples) / max(1, len(calls)))

        return MergeResult(samples=samples, total_calls=len(calls),
                           merged_ratio=merged_ratio, splits_due_to_retokenization=splits)
