"""Tests for tools/face_perception_tool.py (Stage A: face detection).

These run WITHOUT a real camera or MediaPipe installed — they stub the lazy
mediapipe import and the cv2 camera so CI stays hermetic.
"""

from unittest.mock import MagicMock, patch

from tools.face_perception_tool import (
    _detect_face_present,
    _handle_face_status,
    check_face_requirements,
    _frame_to_rgb,
)


# --- _frame_to_rgb -------------------------------------------------------


def test_frame_to_rgb_uses_cv2_cvtcolor_when_available():
    fake_cv2 = MagicMock()
    fake_cv2.cvtColor.return_value = "rgb-frame"
    fake_frame = MagicMock()
    with patch.dict("sys.modules", {"cv2": fake_cv2}):
        result = _frame_to_rgb(fake_frame)
    fake_cv2.cvtColor.assert_called_once_with(fake_frame, fake_cv2.COLOR_BGR2RGB)
    assert result == "rgb-frame"


def test_frame_to_rgb_falls_back_to_reverse_when_cv2_missing():
    import numpy as np

    frame = np.zeros((2, 2, 3), dtype=np.uint8)
    frame[..., 0] = 10
    with patch.dict("sys.modules", {"cv2": None}):
        result = _frame_to_rgb(frame)
    assert result[..., 0].sum() == 0
    assert result[..., 2].sum() == 10 * 4


# --- _detect_face_present ------------------------------------------------


def _patch_mediapipe(detections):
    """Install a fake mediapipe.tasks API and return the fake vision module.

    The real ``mediapipe`` is importable in the test env, so we patch the
    actual modules the function imports from rather than faking the package.
    """
    from mediapipe.tasks.python import vision as real_vision
    from mediapipe.tasks.python.core import base_options as real_base_options

    class _DetResult:
        def __init__(self, dets):
            self.detections = dets

    class _FakeFaceDetector:
        def __init__(self, *a, **k):
            self._result = _DetResult(detections)
            self._closed = False

        def detect(self, image):
            return self._result

        def close(self):
            self._closed = True

        @classmethod
        def create_from_options(cls, options):
            return cls()

    fake_vision = MagicMock()
    fake_vision.RunningMode.IMAGE = "IMAGE"
    fake_vision.FaceDetector = _FakeFaceDetector
    fake_vision.FaceDetectorOptions = MagicMock()

    return real_vision, fake_vision, real_base_options


def test_detect_face_present_true_when_detection_found():
    import tools.face_perception_tool as mod

    real_vision, fake_vision, real_base_options = _patch_mediapipe([MagicMock()])
    real_mp = __import__("mediapipe")
    with patch.object(mod, "_face_model_path", return_value=MagicMock()), patch.object(
        mod, "_min_confidence", return_value=0.5
    ), patch.object(real_vision, "FaceDetector", fake_vision.FaceDetector), patch.object(
        real_vision, "FaceDetectorOptions", fake_vision.FaceDetectorOptions
    ), patch.object(
        real_vision, "RunningMode", fake_vision.RunningMode
    ), patch.object(
        real_base_options, "BaseOptions", MagicMock()
    ), patch.object(
        real_mp, "ImageFormat", MagicMock(SRGB="SRGB")
    ), patch.object(
        real_mp, "Image", MagicMock(return_value=MagicMock())
    ):
        import numpy as np

        frame = np.zeros((8, 8, 3), dtype=np.uint8)
        assert _detect_face_present(frame) is True


def test_detect_face_present_false_when_no_detections():
    import tools.face_perception_tool as mod

    real_vision, fake_vision, real_base_options = _patch_mediapipe([])
    real_mp = __import__("mediapipe")
    with patch.object(mod, "_face_model_path", return_value=MagicMock()), patch.object(
        mod, "_min_confidence", return_value=0.5
    ), patch.object(real_vision, "FaceDetector", fake_vision.FaceDetector), patch.object(
        real_vision, "FaceDetectorOptions", fake_vision.FaceDetectorOptions
    ), patch.object(
        real_vision, "RunningMode", fake_vision.RunningMode
    ), patch.object(
        real_base_options, "BaseOptions", MagicMock()
    ), patch.object(
        real_mp, "ImageFormat", MagicMock(SRGB="SRGB")
    ), patch.object(
        real_mp, "Image", MagicMock(return_value=MagicMock())
    ):
        import numpy as np

        frame = np.zeros((8, 8, 3), dtype=np.uint8)
        assert _detect_face_present(frame) is False


# --- _handle_face_status -------------------------------------------------


def test_handle_face_status_no_camera():
    mod = "tools.face_perception_tool"
    with patch.object(__import__(mod, fromlist=["_ensure_face_deps"]), "_ensure_face_deps"), patch.object(
        __import__(mod, fromlist=["_open_camera"]), "_open_camera", return_value=(None, None)
    ):
        result = _handle_face_status({})
    assert result == "face: no camera available (cannot open webcam)"


def test_handle_face_status_present_true():
    mod = "tools.face_perception_tool"
    with patch.object(__import__(mod, fromlist=["_ensure_face_deps"]), "_ensure_face_deps"), patch.object(
        __import__(mod, fromlist=["_open_camera"]), "_open_camera", return_value=(MagicMock(), None)
    ), patch.object(
        __import__(mod, fromlist=["_detect_face_present"]), "_detect_face_present", return_value=True
    ):
        result = _handle_face_status({})
    assert result == "face: present (a human face is visible)"


def test_handle_face_status_present_false():
    mod = "tools.face_perception_tool"
    with patch.object(__import__(mod, fromlist=["_ensure_face_deps"]), "_ensure_face_deps"), patch.object(
        __import__(mod, fromlist=["_open_camera"]), "_open_camera", return_value=(MagicMock(), None)
    ), patch.object(
        __import__(mod, fromlist=["_detect_face_present"]), "_detect_face_present", return_value=False
    ):
        result = _handle_face_status({})
    assert result == "face: none (no human face in view)"


# --- check_face_requirements ---------------------------------------------


def test_check_face_requirements_disabled_when_config_off():
    with patch("shiva_cli.config.cfg_get", return_value=False), patch(
        "shiva_cli.config.load_config", return_value={}
    ):
        assert check_face_requirements() is False


def test_check_face_requirements_hidden_when_deps_missing():
    with patch("shiva_cli.config.cfg_get", return_value=True), patch(
        "shiva_cli.config.load_config", return_value={}
    ), patch("tools.lazy_deps.is_available", return_value=False), patch(
        "tools.lazy_deps._allow_lazy_installs", return_value=False
    ):
        assert check_face_requirements() is False


def test_check_face_requirements_visible_when_enabled_and_deps_ready():
    with patch("shiva_cli.config.cfg_get", return_value=True), patch(
        "shiva_cli.config.load_config", return_value={}
    ), patch("tools.lazy_deps.is_available", return_value=True):
        assert check_face_requirements() is True


def test_check_face_requirements_visible_when_lazy_install_allowed():
    with patch("shiva_cli.config.cfg_get", return_value=True), patch(
        "shiva_cli.config.load_config", return_value={}
    ), patch("tools.lazy_deps.is_available", return_value=False), patch(
        "tools.lazy_deps._allow_lazy_installs", return_value=True
    ):
        assert check_face_requirements() is True
