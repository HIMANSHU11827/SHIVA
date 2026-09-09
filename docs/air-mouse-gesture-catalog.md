# Shiva Air Mouse gesture catalog

## Evidence and platform boundaries

MediaPipe Hand Landmarker supplies 21 landmarks and handedness for multiple hands in streamed video. The interaction layer therefore uses normalized landmark ratios, smoothing, a hold duration, and per-gesture cooldowns rather than raw pixel coordinates.

The W3C Pointer Events model supports page-local pointer capture, which is appropriate for drag handling in the Web UI. Browser-dispatched events are synthetic and untrusted, so they cannot safely replace native operating-system input. Shiva Desktop's separately enabled Windows bridge is required for full-laptop pointer control.

Sources:

- Google AI Edge, Hand Landmarker: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker
- W3C Pointer Events Level 3: https://www.w3.org/TR/pointerevents3/
- MDN Event.isTrusted: https://developer.mozilla.org/en-US/docs/Web/API/Event/isTrusted

## Gesture set (100)

The Web UI now has a catalog of exactly **50 one-hand** and **50 two-hand**
controls. The source of truth is `web/src/components/air-mouse-gestures.ts`;
the Air Mouse panel presents both groups and their availability state.

- **Live**: works in the current Web Air Mouse (pointer, pinch click/drag,
  scrolling, zoom, safe navigation, and help controls).
- **Desktop**: maps to the separately enabled Windows desktop bridge. It is
  never enabled by the browser page alone.
- **Confirm**: a potentially disruptive action, such as closing, minimizing,
  locking, recording, or turning the tracker off. It requires a long hold or
  separate confirmation.
- **Profile**: a distinct pose/action slot that is activated only in its
  configured gesture profile, preventing two meanings from competing for the
  same webcam pose.

The one-hand catalog covers pointer, click, drag, menus, zoom, scroll,
navigation, canvas actions, media, screenshots, voice, volume, brightness,
window placement, accessibility, task switching, and safety poses. The
two-hand catalog covers transforms, pan/rotate, fullscreen, launcher,
precision mode, desktop navigation, window management, media, clipboard,
search, workspace controls, and emergency stop.

## Safety rules

- Camera processing remains on-device.
- Gestures are held for at least 650 ms and have a 1.2 s cooldown.
- A gesture profile exposes only a small compatible subset at a time; trying
  to run 100 poses concurrently would make webcam recognition unreliable.
- System control is off by default and is enabled only in Shiva Desktop settings.
- Web actions remain page-scoped; native Windows pointer control is handled only by the Desktop bridge.
- Destructive operating-system actions such as closing a program are intentionally not automatic; they require a separate explicit confirmation design.
