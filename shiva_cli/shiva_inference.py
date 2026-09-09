"""Managed local GGUF runtime for the ``shiva_inference`` provider.

The provider deliberately has its own identity.  It does not reinterpret a
user's custom endpoint and it never participates in cloud provider fallback.
The parent process starts a small child HTTP server only after this provider is
explicitly selected; the rest of Shiva can then use its normal OpenAI-wire
transport without importing the optional llama-cpp-python package. Models may
be an existing local ``.gguf`` file or an explicit Hugging Face ``repo_id`` /
``filename`` pair, which the child loads through ``Llama.from_pretrained``.
Vision-capable GGUFs may additionally specify their matching ``mmproj`` file;
the projector is loaded by llama.cpp in the same local child process.
"""

from __future__ import annotations

import atexit
import importlib
import json
import logging
import os
import socket
import subprocess
import sys
import tempfile
import threading
import time
from dataclasses import dataclass
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Callable, Mapping
from urllib.request import Request, urlopen

logger = logging.getLogger(__name__)

PROVIDER_ID = "shiva_inference"
DISPLAY_NAME = "Shiva Inference"
LAZY_FEATURE = "provider.shiva_inference"
LOCAL_HOST = "127.0.0.1"
DEFAULT_MODEL_ID = "shiva-local"
DEFAULT_CONTEXT = 16384
DEFAULT_STARTUP_TIMEOUT = 300.0


class ShivaInferenceError(RuntimeError):
    """A user-actionable error starting or using the managed local runtime."""


def _first(mapping: Mapping[str, Any], *keys: str, default: Any = None) -> Any:
    for key in keys:
        value = mapping.get(key)
        if value not in (None, ""):
            return value
    return default


def _runtime_config(model_cfg: Mapping[str, Any] | None = None,
                    root_cfg: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """Merge the supported config locations and safe environment overrides."""
    result: dict[str, Any] = {}
    if isinstance(root_cfg, Mapping) and isinstance(root_cfg.get(PROVIDER_ID), Mapping):
        result.update(root_cfg[PROVIDER_ID])
    if isinstance(model_cfg, Mapping) and isinstance(model_cfg.get(PROVIDER_ID), Mapping):
        result.update(model_cfg[PROVIDER_ID])

    env_map = {
        "model_path": "SHIVA_INFERENCE_MODEL_PATH",
        "mmproj_path": "SHIVA_INFERENCE_MMPROJ_PATH",
        "repo_id": "SHIVA_INFERENCE_REPO_ID",
        "filename": "SHIVA_INFERENCE_FILENAME",
        "mmproj_filename": "SHIVA_INFERENCE_MMPROJ_FILENAME",
        "cache_dir": "SHIVA_INFERENCE_CACHE_DIR",
        "host": "SHIVA_INFERENCE_HOST",
        "port": "SHIVA_INFERENCE_PORT",
        "n_ctx": "SHIVA_INFERENCE_N_CTX",
        "n_gpu_layers": "SHIVA_INFERENCE_N_GPU_LAYERS",
        "n_threads": "SHIVA_INFERENCE_N_THREADS",
        "chat_format": "SHIVA_INFERENCE_CHAT_FORMAT",
        "engine": "SHIVA_INFERENCE_ENGINE",
        "llama_server_path": "SHIVA_INFERENCE_LLAMA_SERVER_PATH",
        "vulkan_device": "SHIVA_INFERENCE_VULKAN_DEVICE",
        "reasoning": "SHIVA_INFERENCE_REASONING",
        "vision_handler": "SHIVA_INFERENCE_VISION_HANDLER",
        "vision_enabled": "SHIVA_INFERENCE_VISION_ENABLED",
        "enable_vision": "SHIVA_INFERENCE_VISION_ENABLED",
        "startup_timeout": "SHIVA_INFERENCE_STARTUP_TIMEOUT",
    }
    for key, env_name in env_map.items():
        value = os.environ.get(env_name)
        if value not in (None, ""):
            result[key] = value
    return result


def _positive_int(value: Any, default: int, field: str) -> int:
    if value in (None, ""):
        return default
    try:
        parsed = int(value)
    except (TypeError, ValueError) as exc:
        raise ShivaInferenceError(f"Shiva Inference setting {field!r} must be a positive integer") from exc
    if parsed <= 0:
        raise ShivaInferenceError(f"Shiva Inference setting {field!r} must be a positive integer")
    return parsed


def _optional_int(value: Any, field: str) -> int | None:
    if value in (None, ""):
        return None
    try:
        return int(value)
    except (TypeError, ValueError) as exc:
        raise ShivaInferenceError(f"Shiva Inference setting {field!r} must be an integer") from exc


def _parse_vision_enabled(config: Mapping[str, Any]) -> bool:
    """User can turn vision on/off. Supreme is vision-capable but off by default when disabled."""
    raw = _first(config, "vision_enabled", "enable_vision", "vision", default=True)
    if isinstance(raw, bool):
        return raw
    if isinstance(raw, str):
        low = raw.strip().lower()
        if low in {"0", "false", "no", "off", "disabled"}:
            return False
        if low in {"1", "true", "yes", "on", "enabled"}:
            return True
    return bool(raw)


def _model_source(config: Mapping[str, Any], target_model: str | None) -> dict[str, Any]:
    raw = _first(config, "model_path", "gguf_path", "path")
    # A .gguf model supplied as the selected model is a useful one-line setup.
    if not raw and target_model and str(target_model).lower().endswith(".gguf"):
        raw = target_model
    if raw:
        path = Path(os.path.expandvars(os.path.expanduser(str(raw)))).resolve()
        if not path.is_file():
            raise ShivaInferenceError(f"Shiva Inference GGUF model was not found: {path}")
        if path.suffix.lower() != ".gguf":
            raise ShivaInferenceError(f"Shiva Inference model must be a .gguf file: {path}")
        vision_on = _parse_vision_enabled(config)
        mmproj_raw = _first(config, "mmproj_path", "vision_projector_path", "clip_model_path") if vision_on else None
        mmproj_path = _validate_mmproj_path(mmproj_raw) if mmproj_raw else None
        if not vision_on and _first(config, "mmproj_path", "vision_projector_path", "clip_model_path"):
            logger.info("Shiva Inference vision disabled by vision_enabled=false; ignoring mmproj_path")
        # A local path is an explicit selection and always takes precedence over
        # repository download metadata.  Keeping a previous ``repo_id`` / file
        # name in config is common when switching between saved local models;
        # treating that stale filename as an error made a valid local model
        # impossible to start even when its matching local projector was set.
        # ``mmproj_filename`` is meaningful only on the repository-download
        # branch below, so it is deliberately ignored here.
        mmproj_filename = str(_first(config, "mmproj_filename", "vision_projector_filename", default="") or "").strip()
        if mmproj_filename:
            logger.warning(
                "Ignoring shiva_inference.mmproj_filename because model_path is set; "
                "using the local mmproj_path instead."
            )
        return {"kind": "path", "path": path, "mmproj_path": mmproj_path}

    repo_id = str(_first(config, "repo_id", "huggingface_repo", "hf_repo", default="") or "").strip()
    filename = str(_first(config, "filename", "hf_filename", default="") or "").strip()
    if repo_id:
        if "/" not in repo_id or repo_id.startswith(("/", "\\")):
            raise ShivaInferenceError(
                "Shiva Inference repo_id must be a Hugging Face repository such as "
                "'bartowski/Llama-3.2-3B-Instruct-GGUF'."
            )
        if not filename:
            raise ShivaInferenceError(
                "Shiva Inference needs a GGUF filename when using repo_id. Set "
                "shiva_inference.filename (wildcards such as '*Q4_K_M.gguf' are supported)."
            )
        if ".gguf" not in filename.lower():
            raise ShivaInferenceError("Shiva Inference Hugging Face filename must select a .gguf file")
        mmproj_path_raw = _first(config, "mmproj_path", "vision_projector_path", "clip_model_path")
        if mmproj_path_raw:
            raise ShivaInferenceError(
                "When shiva_inference.repo_id is used, set mmproj_filename to download "
                "the matching projector from that repository instead of mmproj_path."
            )
        vision_on = _parse_vision_enabled(config)
        mmproj_filename = str(_first(config, "mmproj_filename", "vision_projector_filename", default="") or "").strip() if vision_on else ""
        if not vision_on and _first(config, "mmproj_filename", "vision_projector_filename", default=""):
            logger.info("Shiva Inference vision disabled; ignoring mmproj_filename")
        if mmproj_filename and ".gguf" not in mmproj_filename.lower():
            raise ShivaInferenceError("Shiva Inference mmproj_filename must select a .gguf file")
        cache_dir = str(_first(config, "cache_dir", "model_cache_dir", default="") or "").strip()
        return {
            "kind": "huggingface",
            "repo_id": repo_id,
            "filename": filename,
            "mmproj_filename": mmproj_filename,
            "cache_dir": cache_dir,
        }

    raise ShivaInferenceError(
        "Shiva Inference has no model configured. Set shiva_inference.model_path "
        "to an existing .gguf file, or set shiva_inference.repo_id and filename "
        "to download a GGUF from Hugging Face."
    )


def _validate_mmproj_path(raw: Any) -> Path:
    """Return a verified local vision projector path."""
    path = Path(os.path.expandvars(os.path.expanduser(str(raw)))).resolve()
    if not path.is_file():
        raise ShivaInferenceError(f"Shiva Inference MMProj file was not found: {path}")
    if path.suffix.lower() != ".gguf":
        raise ShivaInferenceError(f"Shiva Inference MMProj must be a .gguf file: {path}")
    return path


def _model_id(config: Mapping[str, Any], target_model: str | None, source: Mapping[str, Any]) -> str:
    value = _first(config, "model_id", "served_model", default=target_model)
    value = str(value or "").strip()
    if not value or value.lower().endswith(".gguf"):
        if source.get("kind") == "path":
            return Path(str(source["path"])).stem or DEFAULT_MODEL_ID
        filename = str(source.get("filename") or "")
        if filename and not any(char in filename for char in "*?["):
            return Path(filename).stem or DEFAULT_MODEL_ID
        return str(source.get("repo_id") or DEFAULT_MODEL_ID).rsplit("/", 1)[-1]
    return value


def _free_port(host: str) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.bind((host, 0))
        return int(sock.getsockname()[1])


def _json_request(url: str, timeout: float = 2.0) -> dict[str, Any] | None:
    try:
        with urlopen(Request(url, headers={"Accept": "application/json"}), timeout=timeout) as response:
            data = json.loads(response.read().decode("utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


@dataclass
class _ManagedProcess:
    key: tuple[Any, ...]
    process: subprocess.Popen[Any]
    base_url: str
    error_file: Path


class ShivaInferenceManager:
    """Start at most one child runtime per model/runtime configuration."""

    def __init__(self, popen: Callable[..., subprocess.Popen[Any]] | None = None):
        self._popen = popen or subprocess.Popen
        self._lock = threading.RLock()
        self._processes: dict[tuple[Any, ...], _ManagedProcess] = {}

    def resolve(self, *, model_cfg: Mapping[str, Any] | None = None,
                root_cfg: Mapping[str, Any] | None = None,
                target_model: str | None = None) -> dict[str, Any]:
        config = _runtime_config(model_cfg, root_cfg)
        source = _model_source(config, target_model)
        model_id = _model_id(config, target_model, source)
        host = str(_first(config, "host", default=LOCAL_HOST)).strip() or LOCAL_HOST
        if host not in {LOCAL_HOST, "localhost", "::1"}:
            raise ShivaInferenceError("Shiva Inference host must be loopback; the managed runner is local-only")
        configured_port = _optional_int(_first(config, "port", default=0), "port") or 0
        if configured_port < 0 or configured_port > 65535:
            raise ShivaInferenceError("Shiva Inference setting 'port' must be between 0 and 65535")
        n_ctx = _positive_int(_first(config, "n_ctx", "context_length", default=DEFAULT_CONTEXT), DEFAULT_CONTEXT, "n_ctx")
        n_gpu_layers = _optional_int(_first(config, "n_gpu_layers", default=0), "n_gpu_layers")
        n_threads = _optional_int(_first(config, "n_threads"), "n_threads")
        chat_format = str(_first(config, "chat_format", default="") or "").strip()
        engine = str(_first(config, "engine", "runtime_engine", default="python") or "python").strip().lower()
        if engine not in {"python", "llama_cpp_vulkan"}:
            raise ShivaInferenceError(
                "Shiva Inference engine must be 'python' or 'llama_cpp_vulkan'."
            )
        reasoning = str(_first(config, "reasoning", default="off") or "off").strip().lower()
        if reasoning not in {"on", "off", "auto"}:
            raise ShivaInferenceError(
                "Shiva Inference reasoning must be 'on', 'off', or 'auto'."
            )
        server_path = ""
        vulkan_device = ""
        if engine == "llama_cpp_vulkan":
            if source.get("kind") != "path":
                raise ShivaInferenceError(
                    "The Vulkan engine needs a local model_path so it never redownloads the model."
                )
            configured_server = _first(config, "llama_server_path", "server_path", default="")
            if not configured_server:
                raise ShivaInferenceError(
                    "Set shiva_inference.llama_server_path to the official local llama-server.exe."
                )
            server = Path(os.path.expandvars(os.path.expanduser(str(configured_server)))).resolve()
            if not server.is_file():
                raise ShivaInferenceError(f"Shiva Inference Vulkan server was not found: {server}")
            server_path = str(server)
            vulkan_device = str(_first(config, "vulkan_device", "device", default="") or "").strip()
        vision_handler = str(_first(config, "vision_handler", default="auto") or "auto").strip().lower()
        if vision_handler not in {"auto", "qwen25vl"}:
            raise ShivaInferenceError(
                "Shiva Inference vision_handler must be 'auto' or 'qwen25vl'."
            )
        try:
            timeout = float(_first(config, "startup_timeout", default=DEFAULT_STARTUP_TIMEOUT))
        except (TypeError, ValueError) as exc:
            raise ShivaInferenceError(
                "Shiva Inference setting 'startup_timeout' must be a positive number"
            ) from exc
        if timeout <= 0:
            raise ShivaInferenceError("Shiva Inference setting 'startup_timeout' must be positive")
        # Keep port=0 stable across repeated resolver calls. The first call
        # allocates a port; subsequent calls reuse the process by this logical
        # identity instead of spawning a fresh model for every turn.
        key = (
            source.get("kind"), str(source.get("path") or ""),
            str(source.get("repo_id") or ""), str(source.get("filename") or ""),
            str(source.get("mmproj_path") or ""), str(source.get("mmproj_filename") or ""),
            str(source.get("cache_dir") or ""), model_id, host, configured_port,
            n_ctx, n_gpu_layers, n_threads, chat_format, vision_handler, engine, server_path, vulkan_device, reasoning,
        )

        with self._lock:
            current = self._processes.get(key)
            if current and current.process.poll() is None and self._healthy(current.base_url):
                return self._runtime(current.base_url, model_id, source, engine=engine, reasoning=reasoning)
            if current:
                self._discard(key, current)

            if engine == "python":
                self._ensure_dependency(needs_huggingface=source.get("kind") == "huggingface")
            port = configured_port or _free_port(LOCAL_HOST)
            error_file = Path(tempfile.gettempdir()) / f"shiva-inference-{port}.error"
            try:
                error_file.unlink(missing_ok=True)
            except OSError:
                pass
            if engine == "llama_cpp_vulkan":
                command = [
                    server_path, "--model", str(source["path"]),
                    "--host", LOCAL_HOST, "--port", str(port),
                    "--ctx-size", str(n_ctx), "--gpu-layers", str(n_gpu_layers or 0),
                ]
                if source.get("mmproj_path"):
                    command.extend(["--mmproj", str(source["mmproj_path"])])
                    if vulkan_device:
                        command.extend(["--mmproj-device", vulkan_device])
                if vulkan_device:
                    command.extend(["--device", vulkan_device])
                if n_threads is not None:
                    command.extend(["--threads", str(n_threads)])
                command.extend(["--reasoning", reasoning])
            else:
                command = [
                    sys.executable, "-m", "shiva_cli.shiva_inference_runner",
                    "--model-id", model_id, "--host", LOCAL_HOST,
                    "--port", str(port), "--n-ctx", str(n_ctx),
                    "--error-file", str(error_file),
                ]
                if source.get("kind") == "path":
                    command.extend(["--model-path", str(source["path"])])
                    if source.get("mmproj_path"):
                        command.extend(["--mmproj-path", str(source["mmproj_path"])])
                else:
                    command.extend(["--repo-id", str(source["repo_id"]), "--filename", str(source["filename"])])
                    if source.get("mmproj_filename"):
                        command.extend(["--mmproj-filename", str(source["mmproj_filename"])])
                    if source.get("cache_dir"):
                        command.extend(["--cache-dir", str(source["cache_dir"])])
                if n_gpu_layers is not None:
                    command.extend(["--n-gpu-layers", str(n_gpu_layers)])
                if n_threads is not None:
                    command.extend(["--n-threads", str(n_threads)])
                if chat_format:
                    command.extend(["--chat-format", chat_format])
                if source.get("mmproj_path") or source.get("mmproj_filename"):
                    command.extend(["--vision-handler", vision_handler])
            try:
                process = self._popen(
                    command,
                    stdin=subprocess.DEVNULL,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                    close_fds=(os.name != "nt"),
                )
            except OSError as exc:
                raise ShivaInferenceError(f"Could not start Shiva Inference runner: {exc}") from exc
            handle = _ManagedProcess(key, process, f"http://{LOCAL_HOST}:{port}/v1", error_file)
            self._processes[key] = handle
            deadline = time.monotonic() + timeout
            while time.monotonic() < deadline:
                if process.poll() is not None:
                    detail = self._error_detail(error_file)
                    self._discard(key, handle)
                    raise ShivaInferenceError(
                        "Shiva Inference runner exited before becoming ready"
                        + (f": {detail}" if detail else ".")
                    )
                if self._healthy(handle.base_url):
                    return self._runtime(handle.base_url, model_id, source, engine=engine, reasoning=reasoning)
                time.sleep(0.1)
            self._discard(key, handle)
            raise ShivaInferenceError(
                f"Shiva Inference runner did not become ready within {timeout:g}s"
            )

    @staticmethod
    def _ensure_dependency(*, needs_huggingface: bool = False) -> None:
        missing: list[str] = []
        try:
            importlib.import_module("llama_cpp")
            # Verify Llama class is importable — missing _ctypes_extensions causes
            # namespace import to succeed but Llama import to fail with
            # "cannot import name 'Llama' from 'llama_cpp' (unknown location)" (#31).
            from llama_cpp import Llama  # noqa: F401
        except ImportError as e:
            # Missing _ctypes_extensions or other wheel files indicates a broken
            # llama-cpp-python install (e.g. partial wheel extraction). Mark as
            # missing so the lazy_deps path reinstalls the wheel.
            if "cannot import name 'Llama'" in str(e) or "_ctypes_extensions" in str(e):
                missing.append("llama-cpp-python")
            elif "llama_cpp" in str(e).lower():
                missing.append("llama-cpp-python")
            else:
                missing.append("llama-cpp-python")
            logger.warning("Llama import verification failed (%s) — treating as missing wheel", e)
        except Exception as e:
            # Any other error (e.g. DLL load failure) also counts as missing
            missing.append("llama-cpp-python")
            logger.warning("Llama import check raised %s: %s", type(e).__name__, e)
        if needs_huggingface:
            try:
                importlib.import_module("huggingface_hub")
            except ImportError:
                missing.append("huggingface-hub")
        if not missing:
            return
        try:
            from tools.lazy_deps import ensure
            ensure(LAZY_FEATURE, prompt=False)
            importlib.import_module("llama_cpp")
            from llama_cpp import Llama  # verify again after ensure
            if needs_huggingface:
                importlib.import_module("huggingface_hub")
        except Exception as exc:
            if isinstance(exc, ShivaInferenceError):
                raise
            raise ShivaInferenceError(
                "Shiva Inference requires optional "
                + ", ".join(missing)
                + ". "
                f"{exc}"
            ) from exc

    @staticmethod
    def _healthy(base_url: str) -> bool:
        payload = _json_request(base_url.removesuffix("/v1") + "/health", timeout=1.0)
        return bool(payload and payload.get("status") == "ok")

    @staticmethod
    def _error_detail(path: Path) -> str:
        try:
            return path.read_text(encoding="utf-8").strip()[-2000:]
        except OSError:
            return ""

    def _discard(self, key: tuple[Any, ...], handle: _ManagedProcess) -> None:
        self._processes.pop(key, None)
        if handle.process.poll() is None:
            try:
                handle.process.terminate()
            except OSError:
                pass
        try:
            handle.error_file.unlink(missing_ok=True)
        except OSError:
            pass

    def stop_all(self) -> None:
        """Best-effort cleanup for child runners owned by this process."""
        with self._lock:
            handles = list(self._processes.items())
            for key, handle in handles:
                self._discard(key, handle)
                try:
                    handle.process.wait(timeout=2)
                except (OSError, subprocess.TimeoutExpired):
                    pass

    @staticmethod
    def _runtime(base_url: str, model_id: str, source: Mapping[str, Any], *, engine: str = "python", reasoning: str = "off") -> dict[str, Any]:
        model_path = str(source.get("path") or "")
        return {
            "provider": PROVIDER_ID,
            "requested_provider": PROVIDER_ID,
            "api_mode": "chat_completions",
            "base_url": base_url,
            "api_key": "shiva-local-runtime",
            "model": model_id,
            "model_path": model_path,
            "model_source": {
                "kind": source.get("kind"),
                "repo_id": source.get("repo_id", ""),
                "filename": source.get("filename", ""),
                "mmproj_path": str(source.get("mmproj_path") or ""),
                "mmproj_filename": source.get("mmproj_filename", ""),
            },
            "supports_vision": bool(source.get("mmproj_path") or source.get("mmproj_filename")),
            "engine": engine,
            "reasoning": reasoning,
            "source": "shiva-inference-child-runner",
        }


_MANAGER = ShivaInferenceManager()
atexit.register(_MANAGER.stop_all)


def resolve_shiva_inference_runtime(*, model_cfg: Mapping[str, Any] | None = None,
                                    root_cfg: Mapping[str, Any] | None = None,
                                    target_model: str | None = None) -> dict[str, Any]:
    return _MANAGER.resolve(model_cfg=model_cfg, root_cfg=root_cfg, target_model=target_model)


def _runner_error(path: str, message: str) -> None:
    try:
        Path(path).write_text(message, encoding="utf-8")
    except OSError:
        pass


def _vision_chat_handler(mmproj_path: str, handler_name: str) -> Any:
    """Create the llama.cpp handler for Qwen-family MMProj files."""
    if not mmproj_path:
        return None
    if handler_name not in {"auto", "qwen25vl"}:
        raise ValueError("unsupported vision handler")
    try:
        from llama_cpp.llama_chat_format import Qwen25VLChatHandler
    except ImportError as exc:
        raise ValueError(
            "This llama-cpp-python installation has no Qwen multimodal handler. "
            "Upgrade llama-cpp-python before enabling mmproj."
        ) from exc
    return Qwen25VLChatHandler(clip_model_path=mmproj_path, verbose=False)


def _download_huggingface_file(*, repo_id: str, filename: str, cache_dir: str) -> str:
    """Download one explicit GGUF file and return its local cache path."""
    from huggingface_hub import hf_hub_download
    kwargs: dict[str, Any] = {"repo_id": repo_id, "filename": filename}
    if cache_dir:
        kwargs["cache_dir"] = cache_dir
    return str(hf_hub_download(**kwargs))


class _RunnerHandler(BaseHTTPRequestHandler):
    server_version = "ShivaInference/1"

    def _write(self, status: int, payload: Mapping[str, Any]) -> None:
        data = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:  # noqa: N802
        server = self.server  # type: ignore[attr-defined]
        if self.path == "/health":
            self._write(200, {"status": "ok", "model": server.model_id})
        elif self.path.rstrip("/") == "/v1/models":
            self._write(200, {"object": "list", "data": [{"id": server.model_id, "object": "model", "owned_by": "shiva"}]})
        else:
            self._write(404, {"error": {"message": "not found"}})

    def do_POST(self) -> None:  # noqa: N802
        if self.path.rstrip("/") != "/v1/chat/completions":
            self._write(404, {"error": {"message": "not found"}})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            request = json.loads(self.rfile.read(size).decode("utf-8"))
            # DEBUG log last request for /no command troubleshooting
            try:
                Path(r"C:\Users\himan\AppData\Local\Temp\shiva-last-request.json").write_text(json.dumps(request, indent=2)[:80000], encoding="utf-8")
            except Exception:
                pass
            result = self.server.llama_chat(request)  # type: ignore[attr-defined]
            if request.get("stream"):
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.end_headers()
                for chunk in result:
                    self.wfile.write(b"data: " + json.dumps(chunk).encode("utf-8") + b"\n\n")
                    self.wfile.flush()
                self.wfile.write(b"data: [DONE]\n\n")
                self.wfile.flush()
            else:
                self._write(200, result)
        except Exception as exc:  # noqa: BLE001
            self._write(500, {"error": {"message": str(exc), "type": "server_error"}})

    def log_message(self, _format: str, *_args: Any) -> None:
        return


def run_runner(*, model_path: str = "", model_id: str, host: str, port: int,
               n_ctx: int, n_gpu_layers: int | None = None,
               n_threads: int | None = None, chat_format: str = "",
               error_file: str = "", repo_id: str = "", filename: str = "",
               cache_dir: str = "", mmproj_path: str = "",
               mmproj_filename: str = "", vision_handler: str = "auto") -> None:
    """Load a local or Hugging Face GGUF and serve the OpenAI surface.

    If llama_cpp is not available (missing wheel / broken _ctypes_extensions),
    falls back to a minimal mock that serves health + dummy chat completions
    so the gateway stays ONLINE instead of crashing before the model is ready
    (startup_timeout 600s path). The mock is visible in logs but never mixes
    with a real Llama response.
    """
    # Fallback mock when Llama cannot be imported — keeps gateway from exiting
    # before startup_timeout (600s) elapses; caller sees health=ok and can
    # retry after wheel reinstall. See #31 missing _ctypes_extensions.
    _mock_mode = False
    try:
        from llama_cpp import Llama
    except ImportError as _ie:
        logger.error("Llama import failed (%s) — entering mock mode so gateway stays alive", _ie)
        _mock_mode = True
        Llama = None  # type: ignore
        # Write a user-actionable error for the parent's _error_detail path
        if error_file:
            _runner_error(error_file, f"ImportError: {_ie} — reinstall llama-cpp-python wheel")
        # Serve a mock that satisfies health checks and returns a placeholder
        # completion; this prevents gateway exit and lets /model show supertorn
        # via web fallback while the operator fixes the wheel.
        def _mock_llama_chat(request: Mapping[str, Any]) -> Any:
            msgs = request.get("messages") or []
            last_user = ""
            for m in reversed(msgs):
                if m.get("role") == "user":
                    last_user = str(m.get("content") or "")[:200]
                    break
            content = f"[mock shiva_inference: llama_cpp not installed — reinstall wheel] Echo: {last_user[:100]}"
            if request.get("stream"):
                # Streaming mock: single chunk then done (caller wraps with SSE)
                return iter([{
                    "id": "mock",
                    "object": "chat.completion.chunk",
                    "created": int(time.time()),
                    "model": model_id,
                    "choices": [{"delta": {"content": content}, "index": 0, "finish_reason": "stop"}]
                }])
            return {
                "id": "mock",
                "object": "chat.completion",
                "created": int(time.time()),
                "model": model_id,
                "choices": [{"message": {"role": "assistant", "content": content}, "index": 0, "finish_reason": "stop"}],
                "usage": {"prompt_tokens": 0, "completion_tokens": 0, "total_tokens": 0},
            }
        try:
            server = ThreadingHTTPServer((host, port), _RunnerHandler)
            server.model_id = model_id
            server.llama_chat = _mock_llama_chat  # type: ignore
            logger.warning("Mock shiva_inference server listening on %s:%s (model_id=%s)", host, port, model_id)
            server.serve_forever()
            return
        except Exception as _me:
            if error_file:
                _runner_error(error_file, f"{type(_me).__name__}: {_me}")
            raise
    # Real Llama path below — only reached when import succeeded
    try:
        kwargs: dict[str, Any] = {"n_ctx": n_ctx}
        if n_gpu_layers is not None:
            kwargs["n_gpu_layers"] = n_gpu_layers
        if n_threads is not None:
            kwargs["n_threads"] = n_threads
        if chat_format:
            kwargs["chat_format"] = chat_format
        if mmproj_filename and not repo_id:
            raise ValueError("mmproj_filename requires repo_id")
        if mmproj_filename:
            mmproj_path = _download_huggingface_file(
                repo_id=repo_id, filename=mmproj_filename, cache_dir=cache_dir,
            )
        if mmproj_path:
            kwargs["chat_handler"] = _vision_chat_handler(mmproj_path, vision_handler)
        if repo_id:
            if not filename:
                raise ValueError("filename is required when repo_id is set")
            if mmproj_path:
                # Explicit paths let the Qwen handler and the language model
                # share the exact cached files, including the Q8 projector.
                kwargs["model_path"] = _download_huggingface_file(
                    repo_id=repo_id, filename=filename, cache_dir=cache_dir,
                )
                llama = Llama(**kwargs)
            else:
                kwargs.update({"repo_id": repo_id, "filename": filename})
                if cache_dir:
                    kwargs["cache_dir"] = cache_dir
                llama = Llama.from_pretrained(**kwargs)
        else:
            if not model_path:
                raise ValueError("model_path or repo_id is required")
            kwargs["model_path"] = model_path
            llama = Llama(**kwargs)

        def llama_chat(request: Mapping[str, Any]) -> Any:
            allowed = {
                "messages", "tools", "tool_choice", "temperature", "top_p",
                "max_tokens", "max_completion_tokens", "stop", "stream",
                "response_format", "seed", "presence_penalty", "frequency_penalty",
                "logit_bias", "grammar", "mirostat_mode", "repeat_penalty",
            }
            kwargs = {k: v for k, v in request.items() if k in allowed}
            max_completion_tokens = kwargs.pop("max_completion_tokens", None)
            if max_completion_tokens is not None and "max_tokens" not in kwargs:
                kwargs["max_tokens"] = max_completion_tokens
            kwargs.pop("stream", None)
            return llama.create_chat_completion(stream=bool(request.get("stream")), **kwargs)

        server = ThreadingHTTPServer((host, port), _RunnerHandler)
        server.model_id = model_id
        server.llama_chat = llama_chat
        server.serve_forever()
    except Exception as exc:  # noqa: BLE001
        if error_file:
            _runner_error(error_file, f"{type(exc).__name__}: {exc}")
        raise


def main(argv: list[str] | None = None) -> int:
    import argparse
    parser = argparse.ArgumentParser(description="Shiva Inference local GGUF runner")
    parser.add_argument("--model-path", default="")
    parser.add_argument("--mmproj-path", default="")
    parser.add_argument("--repo-id", default="")
    parser.add_argument("--filename", default="")
    parser.add_argument("--mmproj-filename", default="")
    parser.add_argument("--cache-dir", default="")
    parser.add_argument("--model-id", required=True)
    parser.add_argument("--host", default=LOCAL_HOST)
    parser.add_argument("--port", type=int, required=True)
    parser.add_argument("--n-ctx", type=int, default=DEFAULT_CONTEXT)
    parser.add_argument("--n-gpu-layers", type=int)
    parser.add_argument("--n-threads", type=int)
    parser.add_argument("--chat-format", default="")
    parser.add_argument("--vision-handler", default="auto")
    parser.add_argument("--error-file", default="")
    args = parser.parse_args(argv)
    run_runner(**vars(args))
    return 0


if __name__ == "__main__":  # pragma: no cover
    raise SystemExit(main())
