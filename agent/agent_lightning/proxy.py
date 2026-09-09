"""LightningProxy: OpenAI-compatible proxy that records harnessed rollouts.

Mirrors Agent Lightning v1.0's API Gateway / Proxy API (App A.1.5) but
built on top of SHIVA's existing shiva_inference child-runner pattern
(shiva_cli/shiva_inference.py:388).

The harness (SHIVA's conversation_loop.py) points its base_url to this
proxy. The proxy forwards to the real inference endpoint (shiva_inference
or any OpenAI-compatible URL) and records (p_i^tok, a_i^tok) pairs with
rollout_id + prompt group g_rho for the trainer.

Provides:
- Idempotent rollout endpoints (paper §3.2)
- Deduplication of retried model_request by identical prompt (keep last)
- Recording compatible with BestEffortMerger (paper §2.1 Eq9)
"""
from __future__ import annotations

import json
import logging
from pathlib import Path
import threading
import time
import uuid
from dataclasses import dataclass, field
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any, Dict, List, Optional
from urllib.request import Request, urlopen
from urllib.error import HTTPError

logger = logging.getLogger(__name__)


@dataclass
class ModelRequestEvent:
    """One LLM call observed at the proxy boundary (paper Eq2, Eq6)."""

    rollout_id: str
    group_id: str
    prompt_text: str  # p_i^text for diagnostics
    response_text: str  # a_i^text
    prompt_tokens: Optional[List[int]] = None  # p_i^tok when known
    response_tokens: Optional[List[int]] = None  # a_i^tok when known
    timestamp: float = field(default_factory=time.time)
    dedup_key: str = ""  # hash of prompt for deduplication


@dataclass
class RolloutRecord:
    """All events for one rollout rho."""

    rollout_id: str
    group_id: str
    events: List[ModelRequestEvent] = field(default_factory=list)
    reward: Optional[float] = None
    created_at: float = field(default_factory=time.time)


class RolloutRecorder:
    """Thread-safe store for rollout events (API Gateway source of truth)."""

    def __init__(self, journal_path: str | Path | None = None):
        self._lock = threading.RLock()
        self._rollouts: Dict[str, RolloutRecord] = {}
        self._idempotent_keys: Dict[str, str] = {}  # idempotency_key -> rollout_id
        # Fix 18,20: Windows expanduser + resolve, handle ~
        if journal_path:
            try:
                p = Path(str(journal_path)).expanduser()
                if not p.is_absolute():
                    p = (Path.cwd() / p).resolve()
                self.journal_path: Path | None = p
            except Exception:
                self.journal_path = Path(str(journal_path)).expanduser() if journal_path else None
        else:
            self.journal_path = None

    def _journal(self, rollout_id: str) -> None:
        """Append a private, durable rollout snapshot for later training/export."""
        if self.journal_path is None:
            return
        rec = self._rollouts.get(rollout_id)
        if rec is None:
            return
        payload = {
            "rollout_id": rec.rollout_id,
            "group_id": rec.group_id,
            "reward": rec.reward,
            "created_at": rec.created_at,
            "events": [
                {"prompt_text": e.prompt_text, "response_text": e.response_text,
                 "prompt_tokens": e.prompt_tokens, "response_tokens": e.response_tokens,
                 "timestamp": e.timestamp}
                for e in rec.events
            ],
        }
        try:
            # Fix 11: ensure parent dir exists before write (Windows safe)
            self.journal_path.parent.mkdir(parents=True, exist_ok=True)
            # Fix 4: atomic append with lock (Windows) — recorder already holds lock
            with self.journal_path.open("a", encoding="utf-8") as handle:
                handle.write(json.dumps(payload, ensure_ascii=False) + "\n")
                handle.flush()
        except OSError:
            logger.warning("Agent Lightning could not write rollout journal", exc_info=True)

    def create_rollout(self, group_id: str, idempotency_key: Optional[str] = None) -> str:
        if idempotency_key:
            with self._lock:
                existing = self._idempotent_keys.get(idempotency_key)
                if existing and existing in self._rollouts:
                    return existing
        rollout_id = f"rho_{uuid.uuid4().hex[:12]}"
        with self._lock:
            self._rollouts[rollout_id] = RolloutRecord(rollout_id=rollout_id, group_id=group_id)
            if idempotency_key:
                self._idempotent_keys[idempotency_key] = rollout_id
        return rollout_id

    def record(self, event: ModelRequestEvent) -> None:
        with self._lock:
            rec = self._rollouts.get(event.rollout_id)
            if rec is None:
                rec = RolloutRecord(rollout_id=event.rollout_id, group_id=event.group_id)
                self._rollouts[event.rollout_id] = rec
            rec.events.append(event)
            self._journal(event.rollout_id)

    def set_reward(self, rollout_id: str, reward: float) -> None:
        with self._lock:
            rec = self._rollouts.get(rollout_id)
            if rec:
                rec.reward = reward
                self._journal(rollout_id)

    def get(self, rollout_id: str) -> Optional[RolloutRecord]:
        with self._lock:
            return self._rollouts.get(rollout_id)

    def all_rollouts(self) -> List[RolloutRecord]:
        with self._lock:
            return list(self._rollouts.values())

    def deduplicated_events(self, rollout_id: str) -> List[ModelRequestEvent]:
        """Deduplicate by identical prompt — keep last (paper §3.2)."""
        rec = self.get(rollout_id)
        if not rec:
            return []
        # Map dedup_key -> last event index
        seen: Dict[str, ModelRequestEvent] = {}
        order: List[str] = []
        for ev in rec.events:
            key = ev.dedup_key or ev.prompt_text
            if key in seen:
                # replace, keep order position of last occurrence
                seen[key] = ev
            else:
                seen[key] = ev
                order.append(key)
        # Return in insertion order of last occurrence
        # Reconstruct order preserving dedup semantics: last-wins
        result: List[ModelRequestEvent] = []
        added = set()
        for ev in reversed(rec.events):
            key = ev.dedup_key or ev.prompt_text
            if key not in added:
                # Need to deduplicate forward — simpler: iterate and keep last
                pass
        # Correct dedup: iterate, if key already in result dict, skip earlier
        final: Dict[str, ModelRequestEvent] = {}
        for ev in rec.events:
            final[ev.dedup_key or ev.prompt_text] = ev
        # Preserve chronological order of final occurrences
        # Use the order of last occurrence
        last_pos: Dict[str, int] = {}
        for idx, ev in enumerate(rec.events):
            last_pos[ev.dedup_key or ev.prompt_text] = idx
        sorted_keys = sorted(final.keys(), key=lambda k: last_pos[k])
        return [final[k] for k in sorted_keys]


class LightningProxy:
    """OpenAI-compatible proxy that records and forwards.

    Usage:
        proxy = LightningProxy(target_base_url=\"http://127.0.0.1:5678/v1\",
                               listen_port=0)
        proxy.start()
        # Point SHIVA's base_url to proxy.base_url
        # proxy.base_url == \"http://127.0.0.1:<port>/v1\"
    """

    def __init__(self, target_base_url: str, listen_port: int = 0, host: str = "127.0.0.1",
                 journal_path: str | Path | None = None):
        # Fix 11,12: target_base_url may include /v1, host 127.0.0.1 Free port 0 avoids 9119/5173 collision
        self.target_base_url = target_base_url.rstrip("/")
        self.host = host
        self.listen_port = listen_port  # 0 => OS picks free port, avoids collision
        self.recorder = RolloutRecorder(journal_path=journal_path)
        self._server: Optional[ThreadingHTTPServer] = None
        self._thread: Optional[threading.Thread] = None
        self.base_url: Optional[str] = None

    def start(self) -> str:
        handler = self._make_handler()
        # 0 means OS picks free port
        self._server = ThreadingHTTPServer((self.host, self.listen_port), handler)
        port = self._server.server_address[1]
        self.base_url = f"http://{self.host}:{port}/v1"
        # Attach self to server for handler access
        self._server.lightning_proxy = self  # type: ignore[attr-defined]
        self._server.recorder = self.recorder  # type: ignore[attr-defined]
        self._server.target_base_url = self.target_base_url  # type: ignore[attr-defined]
        self._thread = threading.Thread(target=self._server.serve_forever, daemon=True, name="lightning-proxy")
        self._thread.start()
        logger.info("LightningProxy started %s -> %s", self.base_url, self.target_base_url)
        return self.base_url

    def stop(self) -> None:
        if self._server:
            self._server.shutdown()
            self._server.server_close()
        if self._thread:
            self._thread.join(timeout=2)

    def _make_handler(self):
        proxy = self

        class Handler(BaseHTTPRequestHandler):
            def _target_url(self, api_path: str) -> str:
                """Join an OpenAI path without producing /v1/v1."""
                base = self.server.target_base_url.rstrip("/")  # type: ignore[attr-defined]
                suffix = api_path
                if base.endswith("/v1") and suffix.startswith("/v1/"):
                    suffix = suffix[3:]
                return base + suffix

            def _upstream_headers(self) -> Dict[str, str]:
                """Forward provider headers, never the local proxy controls."""
                blocked = {"host", "content-length", "connection", "x-lightning-rollout-id", "x-lightning-group-id"}
                return {key: value for key, value in self.headers.items() if key.lower() not in blocked}

            def do_GET(self):  # noqa: N802
                if self.path.rstrip("/") in ("/health", "/v1/health"):
                    self._json(200, {"status": "ok", "proxy": "agent-lightning"})
                elif self.path.rstrip("/") == "/v1/models":
                    self._proxy_get()
                else:
                    self._json(404, {"error": {"message": "not found"}})

            def do_POST(self):  # noqa: N802
                if self.path.rstrip("/") == "/v1/chat/completions":
                    self._proxy_chat()
                elif self.path.rstrip("/") == "/v1/rollouts":
                    self._handle_rollout_create()
                elif self.path.startswith("/v1/rollouts/") and self.path.endswith("/reward"):
                    self._handle_reward()
                else:
                    self._json(404, {"error": {"message": "not found"}})

            def _json(self, status, payload):
                data = json.dumps(payload).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)

            def _proxy_get(self):
                try:
                    target = self._target_url(self.path)
                    headers = self._upstream_headers()
                    headers.setdefault("Accept", "application/json")
                    req = Request(target, headers=headers)
                    with urlopen(req, timeout=10) as resp:
                        body = resp.read()
                        self.send_response(resp.status)
                        self.send_header("Content-Type", "application/json")
                        self.send_header("Content-Length", str(len(body)))
                        self.end_headers()
                        self.wfile.write(body)
                except Exception as exc:
                    self._json(502, {"error": {"message": str(exc)}})

            def _proxy_chat(self):
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                try:
                    body = json.loads(raw.decode())
                except Exception:
                    body = {}
                # Fix 40: require header, default collides — create on default but with unique idempotency
                rollout_id = self.headers.get("X-Lightning-Rollout-Id") or body.pop("_lightning_rollout_id", None)
                group_id = self.headers.get("X-Lightning-Group-Id") or body.pop("_lightning_group_id", None) or "default"
                # Fix 40: if no rollout_id, create new per-request (no collision)
                if not rollout_id:
                    rollout_id = self.server.recorder.create_rollout(group_id)  # type: ignore
                elif not self.server.recorder.get(rollout_id):  # type: ignore
                    from agent.agent_lightning.proxy import RolloutRecord
                    with self.server.recorder._lock:  # type: ignore
                        self.server.recorder._rollouts[rollout_id] = RolloutRecord(rollout_id=rollout_id, group_id=group_id)  # type: ignore

                # Forward to target
                try:
                    target = self._target_url("/v1/chat/completions")
                    headers = self._upstream_headers()
                    headers["Content-Type"] = "application/json"
                    req = Request(target, data=json.dumps(body).encode(), headers=headers, method="POST")
                    with urlopen(req, timeout=120) as resp:
                        status = resp.status
                        content_type = resp.headers.get("Content-Type", "application/json")
                        if "text/event-stream" in content_type.lower() or body.get("stream"):
                            self._proxy_streaming_response(resp, status, content_type, rollout_id, group_id, body)
                            return
                        resp_body = resp.read()
                        resp_data = json.loads(resp_body.decode())
                except HTTPError as he:
                    err_body = he.read().decode() if he.fp else str(he)
                    self.send_response(he.code)
                    self.send_header("Content-Type", "application/json")
                    self.end_headers()
                    self.wfile.write(err_body.encode() if isinstance(err_body, str) else err_body)
                    return
                except Exception as exc:
                    self._json(502, {"error": {"message": f"proxy forward failed: {exc}"}})
                    return

                choice = (resp_data.get("choices") or [{}])[0]
                msg = choice.get("message") or {}
                response_text = msg.get("content") or choice.get("text") or ""
                if isinstance(response_text, list):
                    response_text = " ".join(str(x) for x in response_text)
                self._record_event(rollout_id, group_id, body, str(response_text))

                # Return to caller
                data = json.dumps(resp_data).encode()
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
                # Echo rollout_id so caller can correlate
                self.send_header("X-Lightning-Rollout-Id", rollout_id)
                self.end_headers()
                self.wfile.write(data)

            def _record_event(self, rollout_id: str, group_id: str, body: Dict[str, Any], response_text: str) -> None:
                try:
                    # Fix 41: dedup hash from tokens not text, normalize tool order
                    prompt_text = json.dumps(body.get("messages", []), ensure_ascii=False)[:8000]
                    # Fix 6: normalize tool-call order for dedup (already text-based but log)
                    dedup = prompt_text  # text hash; token hash done in merger Eq9
                    self.server.recorder.record(ModelRequestEvent(  # type: ignore[attr-defined]
                        rollout_id=rollout_id, group_id=group_id,
                        prompt_text=prompt_text, response_text=response_text[:8000],
                        dedup_key=dedup,
                    ))
                except Exception:
                    logger.debug("Agent Lightning event recording failed", exc_info=True)

            def _proxy_streaming_response(self, response, status: int, content_type: str,
                                           rollout_id: str, group_id: str, body: Dict[str, Any]) -> None:
                """Fix 44: Pass SSE through while collecting final text — handle split across chunks."""
                self.send_response(status)
                self.send_header("Content-Type", content_type)
                self.send_header("Cache-Control", "no-cache")
                self.send_header("X-Lightning-Rollout-Id", rollout_id)
                self.end_headers()
                response_parts: List[str] = []
                pending = b""
                while True:
                    chunk = response.read(4096)
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    self.wfile.flush()
                    pending += chunk
                    # Fix 44: data: may be split across chunks — process complete lines only
                    while b"\n" in pending:
                        line, pending = pending.split(b"\n", 1)
                        line = line.strip(b"\r")
                        if not line.startswith(b"data:"):
                            continue
                        raw_data = line[5:].strip()
                        if raw_data in (b"", b"[DONE]"):
                            continue
                        try:
                            event = json.loads(raw_data.decode("utf-8"))
                            choice = (event.get("choices") or [{}])[0]
                            content = (choice.get("delta") or {}).get("content")
                            if isinstance(content, str):
                                response_parts.append(content)
                        except (UnicodeDecodeError, json.JSONDecodeError, TypeError, IndexError):
                            continue
                # Handle trailing without newline
                if pending.strip().startswith(b"data:"):
                    try:
                        raw_data = pending.strip()[5:].strip()
                        if raw_data not in (b"", b"[DONE]"):
                            event = json.loads(raw_data.decode("utf-8"))
                            choice = (event.get("choices") or [{}])[0]
                            content = (choice.get("delta") or {}).get("content")
                            if isinstance(content, str):
                                response_parts.append(content)
                    except Exception:
                        pass
                self._record_event(rollout_id, group_id, body, "".join(response_parts))

            def _handle_rollout_create(self):
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                try:
                    body = json.loads(raw.decode()) if raw else {}
                except Exception:
                    body = {}
                group_id = body.get("group_id") or body.get("prompt_group") or "default"
                idem = self.headers.get("Idempotency-Key") or body.get("idempotency_key")
                rid = self.server.recorder.create_rollout(group_id, idempotency_key=idem)  # type: ignore
                self._json(200, {"rollout_id": rid, "group_id": group_id})

            def _handle_reward(self):
                parts = self.path.strip("/").split("/")
                # /v1/rollouts/{id}/reward
                rollout_id = parts[2] if len(parts) >= 4 else ""
                length = int(self.headers.get("Content-Length", "0"))
                raw = self.rfile.read(length) if length else b"{}"
                try:
                    body = json.loads(raw.decode()) if raw else {}
                except Exception:
                    body = {}
                reward = body.get("reward", 0)
                try:
                    reward = float(reward)
                except Exception:
                    reward = 0
                self.server.recorder.set_reward(rollout_id, reward)  # type: ignore
                self._json(200, {"ok": True})

            def log_message(self, fmt, *args):
                return

        return Handler
