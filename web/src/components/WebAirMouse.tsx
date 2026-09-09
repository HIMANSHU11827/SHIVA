// @ts-nocheck
import { useEffect, useRef, useState } from "react";
import { Hand, MousePointer2, Video, X } from "lucide-react";
import {
  ONE_HAND_GESTURES,
  TWO_HAND_GESTURES,
  type AirGestureAvailability,
  type AirGestureId,
} from "./air-mouse-gestures";

type Point = { x: number; y: number };
type Landmark = Point;
type HandFrame = { handedness: string | null; landmarks: Landmark[]; score: number };

type PointerState = Point & {
  pinching: boolean;
  visible: boolean;
};

const STORAGE_KEY = "shiva.web.airMouse.enabled.v1";
const EMPTY_POINTER: PointerState = { pinching: false, visible: false, x: 0, y: 0 };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function pointerEvent(type: string, point: Point): PointerEvent {
  return new PointerEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: point.x,
    clientY: point.y,
    pointerId: 1,
    pointerType: "mouse",
    buttons: 1,
  });
}

function emitZoom(point: Point, amount: number) {
  const target = document.elementFromPoint(point.x, point.y) ?? document;
  target.dispatchEvent(new WheelEvent("wheel", {
    bubbles: true,
    cancelable: true,
    clientX: point.x,
    clientY: point.y,
    deltaMode: WheelEvent.DOM_DELTA_PIXEL,
    ctrlKey: true,
    deltaY: amount,
  }));
}

function clickIfPresent(selector: string) {
  const element = document.querySelector<HTMLElement>(selector);
  element?.click();
}

function availabilityLabel(availability: AirGestureAvailability) {
  if (availability === "live") return "Live";
  if (availability === "desktop") return "Desktop";
  if (availability === "guarded") return "Confirm";
  return "Profile";
}

/** Safe, page-scoped actions for non-pointer poses. */
function runGestureAction(id: AirGestureId, point: Point) {
  switch (id) {
    case "thumbs-up":
      (document.activeElement as HTMLElement | null)?.click?.();
      break;
    case "thumbs-down":
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", bubbles: true }));
      break;
    case "victory-panel":
      clickIfPresent('button[aria-label="Open Air Mouse controls"]');
      break;
    case "three-finger-panel":
      if (document.querySelector('button[aria-label="Open Air Mouse controls"]')?.getAttribute("aria-expanded") !== "true") {
        clickIfPresent('button[aria-label="Open Air Mouse controls"]');
      }
      break;
    case "four-finger-hide":
      clickIfPresent('button[aria-label="Close Air Mouse controls"]');
      break;
    case "point-left":
      window.history.back();
      break;
    case "point-right":
      window.history.forward();
      break;
    case "point-up":
      window.scrollTo({ top: 0, behavior: "smooth" });
      break;
    case "point-down":
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
      break;
    case "one-finger-focus":
      (document.elementFromPoint(point.x, point.y)?.closest("input,textarea,[contenteditable=true]") as HTMLElement | null)?.focus();
      break;
    case "open-palm-help":
      clickIfPresent('button[aria-label="Open Air Mouse controls"]');
      break;
    case "two-hand-toggle":
      clickIfPresent('[data-air-mouse-sidebar-toggle]');
      break;
    case "reset-pointer":
      window.dispatchEvent(new Event("shiva-air-mouse-reset"));
      break;
    case "stop-camera":
      clickIfPresent('button[aria-label="Turn off Air Mouse"]');
      break;
    case "refresh":
      window.location.reload();
      break;
    case "fullscreen":
      if (document.fullscreenElement) void document.exitFullscreen();
      else void document.documentElement.requestFullscreen();
      break;
    case "sidebar-focus":
      (document.querySelector<HTMLElement>('#app-sidebar button, #app-sidebar a') ?? document.body).focus();
      break;
    default:
      break;
  }
}

/**
 * Camera-only, on-device gesture control for the browser dashboard. It acts
 * only on this page; a browser cannot inject a real mouse into other apps.
 */
export function WebAirMouse() {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(STORAGE_KEY) !== "false");
  const [panelOpen, setPanelOpen] = useState(true);
  const [pointer, setPointer] = useState<PointerState>(EMPTY_POINTER);
  const [status, setStatus] = useState("Starting local hand tracking…");
  const enabledRef = useRef(enabled);

  enabledRef.current = enabled;

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(enabled));
  }, [enabled]);

  useEffect(() => {
    if (!enabled) {
      setPointer(EMPTY_POINTER);
      setStatus("Off");
      return;
    }

    let cancelled = false;
    let animationFrame: number | null = null;
    let stream: MediaStream | null = null;
    let landmarker: {
      close: () => void;
      detectForVideo: (video: HTMLVideoElement, timestamp: number) => any;
    } | null = null;
    let lastPoint: Point | null = null;
    let lastPrimary: Point | null = null;
    let primaryHandedness: string | null = null;
    let lastHandSeenAt = 0;
    let lastPointerUpdateAt = 0;
    let trackingAcquiredAt = 0;
    let wasPinching = false;
    let pinchStartedAt = 0;
    let pinchStartPoint: Point | null = null;
    let pinchTarget: HTMLElement | null = null;
    let dragging = false;
    let lastClickAt = 0;
    let lastClickTarget: HTMLElement | null = null;
    let lastZoomMetric: number | null = null;
    let lastZoomAt = 0;
    let poseId: AirGestureId | null = null;
    let poseStartedAt = 0;
    let poseStartPoint: Point | null = null;
    let lastPosePoint: Point | null = null;
    let lastPoseActionAt = 0;
    let lastInferenceAt = 0;

    const releaseGesture = () => {
      wasPinching = false;
      pinchStartedAt = 0;
      pinchStartPoint = null;
      pinchTarget = null;
      dragging = false;
      lastZoomMetric = null;
    };

    const resetPointer = () => {
      releaseGesture();
      lastPoint = null;
      lastPrimary = null;
      primaryHandedness = null;
      lastHandSeenAt = 0;
      lastPointerUpdateAt = 0;
      trackingAcquiredAt = 0;
      setPointer(EMPTY_POINTER);
      setStatus("Pointer reset");
    };
    window.addEventListener("shiva-air-mouse-reset", resetPointer);

    const finishPinch = (point: Point, now: number) => {
      if (dragging) {
        const dropTarget = document.elementFromPoint(point.x, point.y);
        if (dropTarget instanceof HTMLElement) {
          dropTarget.dispatchEvent(pointerEvent("pointerup", point));
          try {
            dropTarget.dispatchEvent(new DragEvent("drop", {
              bubbles: true,
              cancelable: true,
              clientX: point.x,
              clientY: point.y,
            }));
          } catch {
            // DragEvent is unavailable in a few embedded browser engines.
          }
        }
        setStatus("Dropped");
        return;
      }

      const target = pinchTarget?.isConnected ? pinchTarget : document.elementFromPoint(point.x, point.y);
      if (target instanceof HTMLElement) {
        if (now - lastClickAt < 360 && target === lastClickTarget) {
          target.dispatchEvent(new MouseEvent("dblclick", {
            bubbles: true,
            cancelable: true,
            detail: 2,
            clientX: point.x,
            clientY: point.y,
          }));
          setStatus("Double-click");
        } else {
          target.click();
          setStatus("Click");
        }
        lastClickAt = now;
        lastClickTarget = target;
      }
    };

    const stop = () => {
      if (animationFrame !== null) cancelAnimationFrame(animationFrame);
      landmarker?.close();
      stream?.getTracks().forEach(track => track.stop());
      releaseGesture();
    };

    const start = async () => {
      try {
        const { FilesetResolver, HandLandmarker } = await import("@mediapipe/tasks-vision");
        const vision = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
        landmarker = await HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: "/mediapipe/hand_landmarker.task" },
          minHandDetectionConfidence: 0.55,
          minHandPresenceConfidence: 0.55,
          minTrackingConfidence: 0.55,
          numHands: 2,
          runningMode: "VIDEO" as const,
        });
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { frameRate: { ideal: 30, max: 30 }, height: { ideal: 480 }, width: { ideal: 640 } },
        });
        if (cancelled) {
          stop();
          return;
        }

        const video = document.createElement("video");
        video.muted = true;
        video.playsInline = true;
        video.srcObject = stream;
        await video.play();
        if (cancelled) {
          stop();
          return;
        }
        setStatus("Show one hand to begin");

        const tick = () => {
          if (cancelled || !landmarker || !enabledRef.current) return;
          animationFrame = requestAnimationFrame(tick);
          const now = performance.now();
          if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA || now - lastInferenceAt < 1000 / 30) return;
          lastInferenceAt = now;

          const result = landmarker.detectForVideo(video, now);
          const frames = (result.landmarks ?? [])
            .map((landmarks: Landmark[], index: number): HandFrame => ({
              handedness: result.handednesses?.[index]?.[0]?.categoryName ?? null,
              landmarks,
              score: result.handednesses?.[index]?.[0]?.score ?? 0,
            }))
            .filter((frame: HandFrame) => frame.landmarks[0] && frame.landmarks[4] && frame.landmarks[8] && frame.landmarks[9]);

          if (!frames.length) {
            // Do not throw the cursor back to the centre during normal camera
            // dropouts near the edge of the frame. Keep its last position for
            // a short grace period and disarm clicks before hiding it.
            if (now - lastHandSeenAt > 300) releaseGesture();
            if (lastHandSeenAt && now - lastHandSeenAt < 1_000) {
              setStatus("Tracking lost — holding cursor position");
            } else {
              setPointer(current => (current.visible ? { ...current, pinching: false, visible: false } : current));
              setStatus("Show one hand to begin");
            }
            return;
          }

          // Keep one stable primary hand. A second hand is used for zoom only,
          // so the UI never renders two competing cursor dots. Preserve the
          // chosen handedness first, then use landmark proximity as a tie-break.
          const matchingHands = primaryHandedness
            ? frames.filter((frame) => frame.handedness === primaryHandedness)
            : frames;
          const candidates = matchingHands.length ? matchingHands : frames;
          const primary = lastPrimary
            ? candidates.reduce((best: HandFrame, frame: HandFrame) =>
                distance(frame.landmarks[8], lastPrimary as Point) < distance(best.landmarks[8], lastPrimary as Point) ? frame : best,
              candidates[0])
            : candidates.slice().sort((a: HandFrame, b: HandFrame) => b.score - a.score)[0];
          if (!primaryHandedness && primary.handedness) primaryHandedness = primary.handedness;
          if (!lastHandSeenAt || now - lastHandSeenAt > 500) trackingAcquiredAt = now;
          lastHandSeenAt = now;
          const landmarks = primary.landmarks;
          const index = landmarks[8];
          const thumb = landmarks[4];
          const wrist = landmarks[0];
          const middle = landmarks[9];
          // JARVIS-grade edge mapping: 1.85 base gain + non-linear edge boost so corners
          // are reachable without leaving the camera frame, as in Rcidshacker/airmouse
          // 1-euro style separation of jitter vs speed.
          const normX = 1 - index.x;
          const normY = index.y;
          const gainX = 1.85 + Math.pow(Math.abs(normX - 0.5) * 2, 2.2) * 0.45;
          const gainY = 1.85 + Math.pow(Math.abs(normY - 0.5) * 2, 2.2) * 0.45;
          const raw = {
            x: clamp(0.5 + (normX - 0.5) * gainX, 0, 1) * window.innerWidth,
            y: clamp(0.5 + (normY - 0.5) * gainY, 0, 1) * window.innerHeight,
          };
          const elapsed = Math.max(16, now - lastPointerUpdateAt);
          const rawDistance = lastPoint ? distance(raw, lastPoint) : 0;
          // Adaptive smoothing: low jitter at rest (0.18), high responsiveness when moving fast (0.52)
          const smoothing = clamp(0.18 + rawDistance / 900, 0.18, 0.52);
          const target = lastPoint
            ? { x: lastPoint.x + (raw.x - lastPoint.x) * smoothing, y: lastPoint.y + (raw.y - lastPoint.y) * smoothing }
            : raw;
          // Edge-aware velocity cap: allow larger steps near screen edges/corners
          const edgeProximity = Math.max(Math.abs(raw.x / window.innerWidth - 0.5), Math.abs(raw.y / window.innerHeight - 0.5)) * 2;
          const baseMax = clamp(42 + elapsed * 0.7, 80, 240);
          const maxStep = baseMax * (1 + edgeProximity * 0.55);
          const targetDistance = lastPoint ? distance(target, lastPoint) : 0;
          const point = lastPoint && targetDistance > maxStep
            ? { x: lastPoint.x + (target.x - lastPoint.x) / targetDistance * maxStep, y: lastPoint.y + (target.y - lastPoint.y) / targetDistance * maxStep }
            : target;
          lastPoint = point;
          lastPrimary = index;
          lastPointerUpdateAt = now;
          const gestureArmed = now - trackingAcquiredAt > 280;

          const fingerExtended = (tip: number, pip: number) =>
            Boolean(landmarks[tip] && landmarks[pip]) &&
            distance(landmarks[tip], wrist) > distance(landmarks[pip], wrist) * 1.1;
          const indexExtended = fingerExtended(8, 6);
          const middleExtended = fingerExtended(12, 10);
          const ringExtended = fingerExtended(16, 14);
          const pinkyExtended = fingerExtended(20, 18);
          const fingerCount = [indexExtended, middleExtended, ringExtended, pinkyExtended].filter(Boolean).length;
          const thumbExtended = Boolean(landmarks[3] && landmarks[4]) && distance(thumb, wrist) > distance(landmarks[3], wrist) * 1.08;
          const handPose: AirGestureId | null =
            fingerCount === 0 && thumbExtended ? (thumb.y < wrist.y ? "thumbs-up" : "thumbs-down") :
            fingerCount === 0 ? "fist-pause" :
            indexExtended && middleExtended && !ringExtended && !pinkyExtended ? "victory-panel" :
            fingerCount === 3 ? "three-finger-panel" :
            fingerCount === 4 ? "open-palm-help" :
            indexExtended && !middleExtended && !ringExtended && !pinkyExtended ? "one-finger-focus" : null;

          if (handPose !== poseId) {
            poseId = handPose;
            poseStartedAt = now;
            poseStartPoint = point;
          }
          if (handPose === "open-palm-help" && lastPosePoint) {
            const dy = point.y - lastPosePoint.y;
            if (Math.abs(dy) > 2) {
              window.scrollBy({ top: dy * 1.8, behavior: "auto" });
              setStatus("Open-palm scroll");
            }
          }
          lastPosePoint = point;

          // Poses must be held before acting. This safety gate prevents a
          // transient landmark error from navigating, cancelling, or stopping.
          if (gestureArmed && handPose && now - poseStartedAt > 650 && now - lastPoseActionAt > 1200) {
            const directionX = poseStartPoint ? point.x - poseStartPoint.x : 0;
            const directionY = poseStartPoint ? point.y - poseStartPoint.y : 0;
            const directional = handPose === "one-finger-focus" && Math.max(Math.abs(directionX), Math.abs(directionY)) > 150;
            if (directional) {
              const direction: AirGestureId = Math.abs(directionX) > Math.abs(directionY)
                ? (directionX < 0 ? "swipe-left" : "swipe-right")
                : (directionY < 0 ? "point-up" : "point-down");
              runGestureAction(direction, point);
              setStatus(direction === "swipe-left" ? "Swipe left" : direction === "swipe-right" ? "Swipe right" : direction === "point-up" ? "Point up — top" : "Point down — bottom");
            } else if (handPose !== "fist-pause" && handPose !== "open-palm-help") {
              runGestureAction(handPose, point);
              setStatus(handPose === "one-finger-focus" ? "Focused input" : handPose === "three-finger-panel" ? "Panel open" : handPose === "victory-panel" ? "Panel toggled" : handPose === "thumbs-up" ? "Confirmed" : "Cancelled");
            }
            lastPoseActionAt = now;
          }

          const pinchRatio = distance(index, thumb) / Math.max(distance(wrist, middle), 0.0001);
          // Hysteresis prevents the two-dot/jitter effect at the pinch boundary.
          const pinching = gestureArmed && (wasPinching ? pinchRatio <= 0.48 : pinchRatio <= 0.34);
          if (pinching && !wasPinching) {
            pinchStartedAt = now;
            pinchStartPoint = point;
            pinchTarget = document.elementFromPoint(point.x, point.y) as HTMLElement | null;
          } else if (pinching && pinchStartPoint && !dragging && now - pinchStartedAt > 260 && distance(point, pinchStartPoint) > 8) {
            dragging = true;
            pinchTarget?.dispatchEvent(pointerEvent("pointerdown", pinchStartPoint));
          }
          if (pinching && dragging) {
            const target = document.elementFromPoint(point.x, point.y) ?? document;
            target.dispatchEvent(pointerEvent("pointermove", point));
          }
          if (!pinching && wasPinching) finishPinch(point, now);
          wasPinching = pinching;

          // Two index fingertips, or index + middle on one hand, produce an
          // in-page ctrl+wheel zoom gesture. The two-hand distance is steadier.
          let zoomMetric: number | null = null;
          let zoomPoint = point;
          if (frames.length >= 2) {
            const other = frames.find((frame: HandFrame) => frame !== primary) ?? frames[1];
            zoomMetric = distance(primary.landmarks[8], other.landmarks[8]);
            zoomPoint = {
              x: ((1 - primary.landmarks[8].x) + (1 - other.landmarks[8].x)) * 0.5 * window.innerWidth,
              y: (primary.landmarks[8].y + other.landmarks[8].y) * 0.5 * window.innerHeight,
            };
          } else if (!pinching && landmarks[12]) {
            const handScale = Math.max(distance(landmarks[5], landmarks[9]), 0.0001);
            const fingerGap = distance(index, landmarks[12]) / handScale;
            if (fingerGap > 0.62) {
              zoomMetric = fingerGap;
              zoomPoint = {
                x: (point.x + (1 - landmarks[12].x) * window.innerWidth) * 0.5,
                y: (point.y + landmarks[12].y * window.innerHeight) * 0.5,
              };
            }
          }
          let gesture = pinching ? (dragging ? "Dragging — release to drop" : "Pinch held") : "Move your index finger";
          if (zoomMetric !== null && lastZoomMetric !== null && now - lastZoomAt > 70) {
            const delta = zoomMetric - lastZoomMetric;
            if (Math.abs(delta) > 0.018) {
              emitZoom(zoomPoint, delta > 0 ? -120 : 120);
              lastZoomAt = now;
              gesture = delta > 0 ? "Zoom in" : "Zoom out";
            }
          }
          lastZoomMetric = zoomMetric;
          setPointer({ ...point, pinching, visible: true });
          if (gesture !== "Move your index finger") setStatus(gesture);
        };
        tick();
      } catch (error) {
        if (!cancelled) {
          setPointer(EMPTY_POINTER);
          setStatus(error instanceof Error ? error.message : "Camera or hand model could not start.");
        }
        stop();
      }
    };

    void start();
    return () => {
      cancelled = true;
      stop();
      window.removeEventListener("shiva-air-mouse-reset", resetPointer);
    };
  }, [enabled]);

  return (
    <>
      <button
        type="button"
        onClick={() => setPanelOpen(open => !open)}
        className="fixed bottom-5 right-5 z-[10000] flex items-center gap-2 rounded-full border border-cyan-300/60 bg-slate-950/95 px-4 py-2 text-sm font-medium text-cyan-100 shadow-xl shadow-cyan-950/60"
        aria-expanded={panelOpen}
        aria-label="Open Air Mouse controls"
      >
        <Hand className="size-4" />
        Air Mouse {enabled ? "on" : "off"}
      </button>

      {panelOpen && (
        <section className="fixed bottom-20 right-5 z-[10000] w-80 rounded-xl border border-cyan-300/40 bg-slate-950/95 p-4 text-slate-100 shadow-2xl shadow-cyan-950/70" aria-label="Air Mouse controls">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-semibold"><MousePointer2 className="size-4 text-cyan-300" />Shiva Air Mouse</div>
            <button type="button" onClick={() => setPanelOpen(false)} aria-label="Close Air Mouse controls"><X className="size-4" /></button>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-300">One stable pointer: index finger moves it. Pinch and release clicks; a quick second pinch double-clicks. Hold the pinch and move to drag, then release to drop. Spread two index fingers (or index + middle) to zoom in/out on zoom-aware Shiva surfaces.</p>
          <button type="button" aria-label={enabled ? "Turn off Air Mouse" : "Turn on Air Mouse"} onClick={() => setEnabled(value => !value)} className="mt-3 flex w-full items-center justify-center gap-2 rounded-md bg-cyan-400 px-3 py-2 text-sm font-semibold text-slate-950">
            <Video className="size-4" />{enabled ? "Turn off Air Mouse" : "Turn on Air Mouse"}
          </button>
          <p className="mt-3 text-xs text-cyan-200" role="status">{status}</p>
          <div className="mt-3 border-t border-cyan-300/20 pt-2 text-xs text-slate-300">
            <p className="mb-2 text-cyan-100"><b>200 gesture controls</b> · 100 one-hand · 100 two-hand · JARVIS holographic</p>
            <p className="mb-2 text-[11px] text-slate-400">Live works now. Desktop requires the opt-in Shiva Desktop bridge. Confirm requires a deliberate hold or confirmation. Profile is ready for its matching gesture mode.</p>
            {[["One-hand gestures", ONE_HAND_GESTURES], ["Two-hand gestures", TWO_HAND_GESTURES]].map(([label, gestures]) => (
              <details key={label as string} className="border-t border-cyan-300/10 py-1.5 first:border-t-0">
                <summary className="cursor-pointer font-medium text-cyan-100">{label as string} ({(gestures as typeof ONE_HAND_GESTURES).length})</summary>
                <ol className="mt-2 max-h-44 space-y-1 overflow-y-auto pr-1">
                  {(gestures as typeof ONE_HAND_GESTURES).map((gesture, index) => (
                    <li key={gesture.id}><span className="text-cyan-300">{index + 1}. {gesture.label}</span> <em className="not-italic text-slate-500">[{availabilityLabel(gesture.availability)}]</em> — {gesture.description}</li>
                  ))}
                </ol>
              </details>
            ))}
          </div>
        </section>
      )}

      {enabled && pointer.visible && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed z-[9999] -translate-x-1/2 -translate-y-1/2"
          style={{ left: pointer.x, top: pointer.y }}
        >
          {/* Outer JARVIS ring with glow */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border transition-all duration-75"
            style={{
              width: pointer.pinching ? 28 : 36,
              height: pointer.pinching ? 28 : 36,
              borderColor: pointer.pinching ? "rgba(248,113,113,0.95)" : "rgba(34,211,238,0.9)",
              borderWidth: 1.5,
              boxShadow: pointer.pinching
                ? "0 0 18px rgba(248,113,113,0.7), 0 0 36px rgba(248,113,113,0.35)"
                : "0 0 16px rgba(34,211,238,0.6), 0 0 32px rgba(34,211,238,0.25), inset 0 0 10px rgba(34,211,238,0.15)",
              background: pointer.pinching ? "rgba(248,113,113,0.12)" : "rgba(6,182,212,0.08)",
            }}
          />
          {/* Inner dot */}
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full transition-all duration-75"
            style={{
              width: pointer.pinching ? 10 : 8,
              height: pointer.pinching ? 10 : 8,
              background: pointer.pinching ? "#f87171" : "#22d3ee",
              boxShadow: pointer.pinching ? "0 0 10px #f87171" : "0 0 8px #22d3ee, 0 0 16px rgba(34,211,238,0.5)",
            }}
          />
          {/* Crosshair lines */}
          <div className="absolute left-1/2 top-1/2 h-px w-6 -translate-x-1/2 -translate-y-1/2 bg-cyan-300/50" />
          <div className="absolute left-1/2 top-1/2 h-6 w-px -translate-x-1/2 -translate-y-1/2 bg-cyan-300/50" />
          {/* Corner brackets - Jarvis style */}
          <div className="absolute -left-3 -top-3 h-2 w-2 border-l border-t border-cyan-400/70" />
          <div className="absolute -right-3 -top-3 h-2 w-2 border-r border-t border-cyan-400/70" />
          <div className="absolute -left-3 -bottom-3 h-2 w-2 border-l border-b border-cyan-400/70" />
          <div className="absolute -right-3 -bottom-3 h-2 w-2 border-r border-b border-cyan-400/70" />
          {/* Label */}
          <span
            className="absolute left-6 top-6 whitespace-nowrap rounded bg-slate-950/90 px-1.5 py-0.5 font-mono text-[10px] tracking-widest text-cyan-300"
            style={{ opacity: pointer.pinching ? 1 : 0.85 }}
          >
            {pointer.pinching ? "GRAB" : "AIM"} · {Math.round(pointer.x)},{Math.round(pointer.y)}
          </span>
        </div>
      )}
    </>
  );
}
