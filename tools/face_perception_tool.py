#!/usr/bin/env python3
"""
Face Perception Tools Module

Gives Shiva a webcam "face sense" using tiny local non-LLM models (MediaPipe).
This is the edge/perception layer: it turns a camera frame into plain-text
facts ("face: owner(Rahul, 92%), emotion: happy(81%)") that the main LLM can
reason about without itself being a vision model.

Available tools (Stage A -- face detection only):
- face_status: capture one frame and report whether a human face is present.

Stage B adds owner recognition, Stage C adds emotion, Stage D adds head
gestures. Each later stage builds on the same lazy-loaded on-device stack so
the models stay small, local, and private (no cloud vision call).

Usage:
    from tools.face_perception_tool import _handle_face_status
    # or triggered by the LLM via the tool schema.
"""

from __future__ import annotations

import logging
import shutil
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger(__name__)

# Feature name in tools/lazy_deps.py -- must match the `face_perception` extra.
_FACE_LAZY_FEATURE = "face.mediapipe"

# MediaPipe Tasks vision model assets (BlazeFace short-range face detector).
# Downloaded once to SHIVA_HOME/face_models/ on first use. Kept as a tiny
# on-device model (no cloud call). Note: the face detector publishes a
# .tflite asset (229 KB), not a .task bundle — the .task path 404s.
_FACE_DETECTOR_MODEL_URL = (
    "https://storage.googleapis.com/mediapipe-models/face_detector/"
    "blaze_face_short_range/float16/latest/blaze_face_short_range.tflite"
)
_FACE_MODEL_FILENAME = "blaze_face_short_range.tflite"

# Set True once we've attempted a lazy-install so we don't retry on every call.
_ensure_attempted = False


def _ensure_face_deps() -> None:
    """Lazy-install the tiny on-device vision stack on first use.

    Mirrors how wake_word.py gates its optional engines (tools/lazy_deps.py
    ``ensure``). Non-interactive callers (gateway/cron) get prompt=False so a
    camera tool never blocks the loop on a confirm prompt.
    """
    global _ensure_attempted
    if _ensure_attempted:
        return
    from tools import lazy_deps

    lazy_deps.ensure(_FACE_LAZY_FEATURE, prompt=False)
    _ensure_attempted = True


def check_face_requirements() -> bool:
    """Report whether the face stack is enabled AND can be made ready.

    This is the tool's ``check_fn``. Mirrors wake_word.py's fix (#41328): the
    tool must stay VISIBLE even when the MediaPipe models aren't installed yet,
    otherwise it can never be called and can never trigger its lazy install.
    So: enabled (config) AND (deps present OR lazy installs are allowed). The
    handler that runs on first use calls ``lazy_deps.ensure()`` to fetch the
    models.
    """
    try:
        from shiva_cli.config import cfg_get, load_config

        _cfg = load_config()
        if not bool(cfg_get(_cfg, "face_perception", "enabled")):
            return False
    except Exception:
        return False
    try:
        from tools import lazy_deps

        if lazy_deps.is_available(_FACE_LAZY_FEATURE):
            return True
        # Not installed: ready iff it can install on first use.
        return lazy_deps._allow_lazy_installs()
    except Exception:
        return False


def _open_camera(camera_index: int = 0):
    """Open the default webcam and return a read frame (numpy array).

    Returns ``(frame, cap)`` so callers can release the capture. If no camera
    is available, returns ``(None, None)``.
    """
    cap = None
    frame = None
    try:
        import cv2  # lazy dep -- only present after ensure()

        cap = cv2.VideoCapture(camera_index)
        if cap is None or not cap.isOpened():
            return None, None
        ok, frame = cap.read()
        if not ok:
            frame = None
    except Exception as exc:  # pragma: no cover - device-specific
        logger.warning("Could not open camera %d: %s", camera_index, exc)
        frame = None
    finally:
        if cap is not None:
            cap.release()
    return frame, cap


def _face_model_path() -> Optional[Path]:
    """Return the path to the cached face-detector .task model, downloading it
    if necessary. Returns None if it can't be obtained.
    """
    from shiva_constants import get_shiva_home

    models_dir = Path(get_shiva_home()) / "face_models"
    models_dir.mkdir(parents=True, exist_ok=True)
    model_path = models_dir / _FACE_MODEL_FILENAME
    if model_path.exists() and model_path.stat().st_size > 0:
        return model_path

    logger.info("Downloading face detector model to %s", model_path)
    try:
        import urllib.request

        tmp_path = model_path.with_suffix(".download")
        urllib.request.urlretrieve(_FACE_DETECTOR_MODEL_URL, tmp_path)
        if tmp_path.exists() and tmp_path.stat().st_size > 0:
            shutil.move(str(tmp_path), str(model_path))
            return model_path
    except Exception as exc:  # pragma: no cover - network/device-specific
        logger.warning("Could not download face detector model: %s", exc)
    return None


def _detect_face_present(frame: Any) -> bool:
    """Run MediaPipe FaceDetector on a frame; return whether a face is found.

    Uses the mediapipe.tasks Python vision API (mediapipe 1.0.1+), which needs
    a BlazeFace .task model asset. A frame is provided as an ``mp.Image``.
    """
    try:
        import mediapipe as mp
        from mediapipe.tasks.python import vision
        from mediapipe.tasks.python.core import base_options as base_options_mod

        model_path = _face_model_path()
        if model_path is None:
            return False

        base_opts = base_options_mod.BaseOptions(model_asset_path=str(model_path))
        options = vision.FaceDetectorOptions(
            base_options=base_opts,
            running_mode=vision.RunningMode.IMAGE,
            min_detection_confidence=_min_confidence(),
        )
        detector = vision.FaceDetector.create_from_options(options)
        try:
            rgb = _frame_to_rgb(frame)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            result = detector.detect(mp_image)
            return len(result.detections) > 0
        finally:
            detector.close()
    except Exception as exc:  # pragma: no cover - device-specific
        logger.warning("Face detection failed: %s", exc)
    return False


def _min_confidence() -> float:
    """Read the configured detection confidence threshold (default 0.5)."""
    try:
        from shiva_cli.config import cfg_get, load_config

        _cfg = load_config()
        val = cfg_get(_cfg, "face_perception", "confidence")
        if val is not None:
            return float(val)
    except Exception:
        pass
    return 0.5


def _frame_to_rgb(frame: Any):
    """Convert an OpenCV BGR frame to an RGB numpy array for MediaPipe."""
    try:
        import cv2

        return cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    except Exception:
        # cv2 may be missing in some test stubs; try plain numpy swap.
        import numpy as np

        return frame[..., ::-1] if hasattr(frame, "__getitem__") else np.asarray(frame)


FACE_STATUS_SCHEMA = {
    "name": "face_status",
    "description": (
        "Look at the webcam and report whether a human face is present in "
        "front of the camera. Returns plain-text facts. This tool runs on a "
        "tiny local model (MediaPipe) -- no cloud call, no vision LLM."
    ),
    "parameters": {
        "type": "object",
        "properties": {
            "camera_index": {
                "type": "integer",
                "minimum": 0,
                "description": "Optional camera device index (default 0)."
            }
        },
        "required": []
    },
}


def _handle_face_status(args: Dict[str, Any], **kw: Any) -> str:
    """Capture one frame and report face presence as a plain-text summary."""
    _ensure_face_deps()

    camera_index = int(args.get("camera_index", _config_camera_index()) or 0)
    frame, cap = _open_camera(camera_index)
    if frame is None:
        return "face: no camera available (cannot open webcam)"

    present = _detect_face_present(frame)
    if present:
        return "face: present (a human face is visible)"
    return "face: none (no human face in view)"


def _config_camera_index() -> int:
    """Read the configured default camera index (default 0)."""
    try:
        from shiva_cli.config import cfg_get, load_config

        _cfg = load_config()
        val = cfg_get(_cfg, "face_perception", "camera_index")
        if val is not None:
            return int(val)
    except Exception:
        pass
    return 0


# ---------------------------------------------------------------------------
# Registry
# ---------------------------------------------------------------------------
from tools.registry import registry

registry.register(
    name="face_status",
    toolset="face",
    schema=FACE_STATUS_SCHEMA,
    handler=_handle_face_status,
    check_fn=check_face_requirements,
    is_async=False,
    emoji="🙂",
)
