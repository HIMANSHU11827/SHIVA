"""Regression coverage for the opt-in Agent Lightning integration."""
from __future__ import annotations

import json
from argparse import Namespace
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.request import Request, urlopen

from agent.agent_lightning.merger import BestEffortMerger
from agent.agent_lightning.proxy import LightningProxy
from agent.agent_lightning.runtime import attach
from shiva_cli.agent_lightning import (
    cmd_agent_lightning,
    compare_evaluations,
    read_latest_rollouts,
    summary,
)


class _Tokenizer:
    def encode(self, text):
        return [ord(char) for char in text]


def _upstream():
    seen = []

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            seen.append((self.path, dict(self.headers)))
            data = b'{"data":[{"id":"local"}]}'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def do_POST(self):  # noqa: N802
            raw = self.rfile.read(int(self.headers["Content-Length"]))
            body = json.loads(raw)
            seen.append((self.path, dict(self.headers)))
            if body.get("stream"):
                data = (
                    b'data: {"choices":[{"delta":{"content":"bon"}}]}\n\n'
                    b'data: {"choices":[{"delta":{"content":"jour"}}]}\n\n'
                    b'data: [DONE]\n\n'
                )
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            data = b'{"choices":[{"message":{"content":"bonjour"}}]}'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def log_message(self, *_args):
            return

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, seen


def _post_json(url, payload, headers=None):
    req = Request(url, data=json.dumps(payload).encode(), method="POST",
                  headers={"Content-Type": "application/json", **(headers or {})})
    with urlopen(req, timeout=5) as response:
        return response.read(), dict(response.headers)


def test_proxy_forwards_v1_once_records_normal_and_streamed_calls(tmp_path):
    upstream, seen = _upstream()
    proxy = LightningProxy(
        f"http://127.0.0.1:{upstream.server_address[1]}/v1",
        journal_path=tmp_path / "rollouts.jsonl",
    )
    try:
        base = proxy.start()
        with urlopen(f"{base}/models", timeout=5) as response:
            assert json.loads(response.read())["data"][0]["id"] == "local"
        payload = {"model": "local", "messages": [{"role": "user", "content": "salut"}]}
        raw, headers = _post_json(f"{base}/chat/completions", payload, {
            "Authorization": "Bearer local-secret",
            "X-Lightning-Rollout-Id": "assistant-1",
            "X-Lightning-Group-Id": "assistant-eval",
        })
        assert json.loads(raw)["choices"][0]["message"]["content"] == "bonjour"
        assert headers["X-Lightning-Rollout-Id"] == "assistant-1"
        stream_payload = {**payload, "stream": True}
        raw, _ = _post_json(f"{base}/chat/completions", stream_payload, {
            "X-Lightning-Rollout-Id": "assistant-1",
            "X-Lightning-Group-Id": "assistant-eval",
        })
        assert b'"bon"' in raw and b'"jour"' in raw
        record = proxy.recorder.get("assistant-1")
        assert record is not None
        assert [event.response_text for event in record.events] == ["bonjour", "bonjour"]
        assert seen[0][0] == "/v1/models"
        assert all(path == "/v1/chat/completions" for path, _ in seen[1:])
        assert seen[1][1]["Authorization"] == "Bearer local-secret"
        assert (tmp_path / "rollouts.jsonl").exists()
    finally:
        proxy.stop()
        upstream.shutdown()
        upstream.server_close()


def test_merger_does_not_duplicate_history_after_three_continuous_calls():
    merger = BestEffortMerger(tokenizer=_Tokenizer())
    result = merger.merge_rollout("rho", "fr", [
        ("A", "B"),
        ("AB", "C"),
        ("ABC", "D"),
    ])
    assert len(result.samples) == 1
    assert result.samples[0].token_ids == [ord(char) for char in "ABCD"]
    assert result.samples[0].merged_calls == 3


def test_runtime_attaches_only_chat_completions(tmp_path, monkeypatch):
    class Agent:
        api_mode = "chat_completions"
        base_url = "http://127.0.0.1:9999/v1"
        model = "small-assistant-model"

    agent = Agent()
    kwargs = {"base_url": agent.base_url, "default_headers": {"Authorization": "Bearer x"}}
    config = {"agent_lightning": {"enabled": True, "journal_path": str(tmp_path / "data.jsonl")}}
    assert attach(agent, kwargs, config) is True
    try:
        assert kwargs["base_url"].startswith("http://127.0.0.1:")
        assert kwargs["default_headers"]["X-Lightning-Rollout-Id"] == agent._agent_lightning_rollout_id
        assert kwargs["default_headers"]["X-Lightning-Group-Id"] == "small-assistant-model"
    finally:
        agent._agent_lightning_proxy.stop()


def test_export_keeps_latest_scored_rollout_snapshots(tmp_path):
    journal = tmp_path / "rollouts.jsonl"
    snapshots = [
        {"rollout_id": "one", "created_at": 1, "reward": None, "events": [{}, {}]},
        {"rollout_id": "one", "created_at": 1, "reward": 1.0, "events": [{}, {}]},
        {"rollout_id": "two", "created_at": 2, "reward": 0.0, "events": [{}]},
    ]
    journal.write_text("".join(json.dumps(row) + "\n" for row in snapshots), encoding="utf-8")
    rollouts = read_latest_rollouts(journal)
    assert summary(rollouts) == {
        "rollouts": 2, "model_calls": 3, "scored_rollouts": 2, "positive_rewards": 1,
    }
    output = tmp_path / "scored.jsonl"
    assert cmd_agent_lightning(Namespace(agent_lightning_action="export", journal=str(journal), output=str(output))) == 0
    assert len(output.read_text(encoding="utf-8").splitlines()) == 2


def test_comparison_requires_matched_assistant_benchmark_cases():
    before = {"cases": [{"id": "coding-fix", "score": 0.4}, {"id": "research-answer", "score": 0.8}]}
    after = {"cases": [{"id": "coding-fix", "score": 1.0}, {"id": "research-answer", "score": 0.8}]}
    result = compare_evaluations(before, after)
    assert result == {
        "cases": 2,
        "before_score": 0.6,
        "after_score": 0.9,
        "absolute_delta": 0.3,
        "improved_cases": 1,
        "regressed_cases": 0,
    }
    try:
        compare_evaluations(before, {"cases": [{"id": "different", "score": 1.0}]})
    except ValueError as exc:
        assert "same case IDs" in str(exc)
    else:
        raise AssertionError("comparison accepted a changed benchmark")
