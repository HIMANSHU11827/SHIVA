from pathlib import Path

import pytest

from shiva_cli import runtime_provider as runtime_provider_module
from shiva_cli.models import CANONICAL_PROVIDERS, provider_model_ids
from shiva_cli.providers import get_provider, normalize_provider
from shiva_cli.shiva_inference import _model_source, ShivaInferenceError, ShivaInferenceManager


def test_shiva_inference_is_a_first_class_local_provider():
    from shiva_cli.auth import resolve_provider

    assert resolve_provider("shiva") == "shiva_inference"
    assert normalize_provider("shiva-inference") == "shiva_inference"
    assert any(entry.slug == "shiva_inference" and entry.label == "Shiva Inference"
               for entry in CANONICAL_PROVIDERS)
    assert provider_model_ids("shiva_inference") == ["shiva-local"]

    provider = get_provider("shiva", allow_network=False)
    assert provider is not None
    assert provider.id == "shiva_inference"
    assert provider.transport == "openai_chat"
    assert provider.auth_type == "local"
    assert provider.base_url == ""


def test_missing_gguf_model_fails_with_actionable_error(tmp_path: Path):
    manager = ShivaInferenceManager(popen=lambda *args, **kwargs: None)

    with pytest.raises(ShivaInferenceError, match="GGUF model was not found"):
        manager.resolve(
            model_cfg={
                "shiva_inference": {
                    "model_path": str(tmp_path / "missing.gguf"),
                }
            }
        )


def test_hugging_face_model_builds_download_command(tmp_path: Path, monkeypatch):
    starts = []

    class FakeProcess:
        def poll(self):
            return None

        def terminate(self):
            return None

        def wait(self, timeout=None):
            return 0

    manager = ShivaInferenceManager(
        popen=lambda command, **kwargs: (starts.append(command) or FakeProcess())
    )
    monkeypatch.setattr(manager, "_ensure_dependency", lambda **kwargs: None)
    monkeypatch.setattr(manager, "_healthy", lambda _url: True)

    result = manager.resolve(
        model_cfg={
            "shiva_inference": {
                "repo_id": "bartowski/Llama-3.2-3B-Instruct-GGUF",
                "filename": "*Q4_K_M.gguf",
                "cache_dir": str(tmp_path / "models"),
            }
        }
    )

    assert result["model_source"]["kind"] == "huggingface"
    assert result["model_source"]["repo_id"] == "bartowski/Llama-3.2-3B-Instruct-GGUF"
    assert "--repo-id" in starts[0]
    assert "--filename" in starts[0]
    assert "--cache-dir" in starts[0]
    manager.stop_all()


def test_hugging_face_vision_model_passes_matching_mmproj_to_runner(tmp_path: Path, monkeypatch):
    starts = []

    class FakeProcess:
        def poll(self):
            return None

        def terminate(self):
            return None

        def wait(self, timeout=None):
            return 0

    manager = ShivaInferenceManager(
        popen=lambda command, **kwargs: (starts.append(command) or FakeProcess())
    )
    monkeypatch.setattr(manager, "_ensure_dependency", lambda **kwargs: None)
    monkeypatch.setattr(manager, "_healthy", lambda _url: True)

    result = manager.resolve(model_cfg={"shiva_inference": {
        "repo_id": "mradermacher/Supertron3-0.8B-GGUF",
        "filename": "Supertron3-0.8B.Q4_K_M.gguf",
        "mmproj_filename": "Supertron3-0.8B.mmproj-Q8_0.gguf",
        "n_threads": 4,
    }})

    assert result["supports_vision"] is True
    assert result["model_source"]["mmproj_filename"] == "Supertron3-0.8B.mmproj-Q8_0.gguf"
    assert "--mmproj-filename" in starts[0]
    assert "Supertron3-0.8B.mmproj-Q8_0.gguf" in starts[0]
    assert "--vision-handler" in starts[0]
    manager.stop_all()


def test_local_model_ignores_stale_download_projector_metadata(tmp_path: Path):
    model_path = tmp_path / "demo.gguf"
    mmproj_path = tmp_path / "vision.gguf"
    model_path.write_bytes(b"fixture")
    mmproj_path.write_bytes(b"fixture")

    source = _model_source({
        "model_path": str(model_path),
        "mmproj_path": str(mmproj_path),
        "repo_id": "example/previous-download",
        "filename": "demo.gguf",
        "mmproj_filename": "vision.mmproj-Q8_0.gguf",
    }, target_model="shiva-local")

    assert source == {
        "kind": "path",
        "path": model_path.resolve(),
        "mmproj_path": mmproj_path.resolve(),
    }


def test_vulkan_engine_offloads_selected_layers_to_local_igpu(tmp_path: Path, monkeypatch):
    model_path = tmp_path / "demo.gguf"
    mmproj_path = tmp_path / "vision.gguf"
    server_path = tmp_path / "llama-server.exe"
    for path in (model_path, mmproj_path, server_path):
        path.write_bytes(b"fixture")
    starts = []

    class FakeProcess:
        def poll(self):
            return None

        def terminate(self):
            return None

        def wait(self, timeout=None):
            return 0

    manager = ShivaInferenceManager(
        popen=lambda command, **kwargs: (starts.append(command) or FakeProcess())
    )
    monkeypatch.setattr(manager, "_healthy", lambda _url: True)
    runtime = manager.resolve(model_cfg={"shiva_inference": {
        "model_path": str(model_path),
        "mmproj_path": str(mmproj_path),
        "engine": "llama_cpp_vulkan",
        "llama_server_path": str(server_path),
        "vulkan_device": "Vulkan0",
        "n_gpu_layers": 8,
        "n_threads": 4,
    }})

    assert runtime["engine"] == "llama_cpp_vulkan"
    assert starts[0][0] == str(server_path.resolve())
    assert "--gpu-layers" in starts[0]
    assert starts[0][starts[0].index("--gpu-layers") + 1] == "8"
    assert "--mmproj" in starts[0]
    assert starts[0][starts[0].index("--device") + 1] == "Vulkan0"
    assert starts[0][starts[0].index("--mmproj-device") + 1] == "Vulkan0"
    manager.stop_all()


def test_manager_reuses_one_child_for_port_zero(tmp_path: Path, monkeypatch):
    model_path = tmp_path / "demo.gguf"
    model_path.write_bytes(b"test fixture; never loaded")
    starts = []

    class FakeProcess:
        def __init__(self):
            self.terminated = False

        def poll(self):
            return None

        def terminate(self):
            self.terminated = True

        def wait(self, timeout=None):
            return 0

    def fake_popen(command, **kwargs):
        starts.append((command, kwargs))
        return FakeProcess()

    manager = ShivaInferenceManager(popen=fake_popen)
    monkeypatch.setattr(manager, "_ensure_dependency", lambda **kwargs: None)
    monkeypatch.setattr(manager, "_healthy", lambda _url: True)

    first = manager.resolve(
        model_cfg={"shiva_inference": {"model_path": str(model_path), "port": 0}}
    )
    second = manager.resolve(
        model_cfg={"shiva_inference": {"model_path": str(model_path), "port": 0}}
    )

    assert len(starts) == 1
    assert first["provider"] == "shiva_inference"
    assert first["base_url"] == second["base_url"]
    assert "shiva_cli.shiva_inference_runner" in starts[0][0]
    assert str(model_path) in starts[0][0]
    manager.stop_all()


def test_explicit_shiva_inference_never_uses_cloud_runtime(monkeypatch):
    config = {
        "model": {"provider": "shiva_inference", "default": "demo"},
        "shiva_inference": {"model_path": "C:/models/demo.gguf"},
    }
    calls = []

    monkeypatch.setattr("shiva_cli.config.load_config", lambda: config)
    monkeypatch.setattr(
        runtime_provider_module,
        "_get_model_config",
        lambda: config["model"],
    )

    def fake_resolve(**kwargs):
        calls.append(kwargs)
        return {
            "provider": "shiva_inference",
            "api_mode": "chat_completions",
            "base_url": "http://127.0.0.1:43210/v1",
            "api_key": "shiva-local-runtime",
        }

    monkeypatch.setattr(
        "shiva_cli.shiva_inference.resolve_shiva_inference_runtime",
        fake_resolve,
    )
    monkeypatch.setenv("OPENAI_API_KEY", "ambient-cloud-key")
    monkeypatch.setenv("OPENROUTER_API_KEY", "ambient-cloud-key")

    resolved = runtime_provider_module.resolve_runtime_provider(
        requested="shiva-inference",
        target_model="demo",
    )

    assert resolved["provider"] == "shiva_inference"
    assert resolved["api_key"] == "shiva-local-runtime"
    assert resolved["requested_provider"] == "shiva-inference"
    assert calls and calls[0]["root_cfg"] is config
