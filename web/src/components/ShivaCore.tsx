import { useEffect, useMemo, useRef } from "react";

export type ShivaCoreState = "offline" | "ready" | "online";

type ShivaCoreProps = {
  activeSessions: number;
  cpuLoad: number | null;
  processing: boolean;
  state: ShivaCoreState;
};

type Palette = {
  accent: string;
  accentSoft: string;
  glow: string;
  secondary: string;
};

const TAU = Math.PI * 2;

function polar(cx: number, cy: number, radius: number, angle: number) {
  return {
    x: cx + Math.cos(angle) * radius,
    y: cy + Math.sin(angle) * radius,
  };
}

function line(
  context: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
) {
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.stroke();
}

function arc(
  context: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  start: number,
  length: number,
) {
  context.beginPath();
  context.arc(cx, cy, radius, start, start + length);
  context.stroke();
}

function ringTicks(
  context: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  count: number,
  rotation: number,
  palette: Palette,
  active: boolean,
) {
  context.save();
  context.lineCap = "round";
  for (let index = 0; index < count; index += 1) {
    const angle = rotation + (index / count) * TAU;
    const major = index % 12 === 0;
    const medium = index % 4 === 0;
    const tickLength = major ? radius * 0.055 : medium ? radius * 0.032 : radius * 0.018;
    const inner = polar(cx, cy, radius - tickLength, angle);
    const outer = polar(cx, cy, radius, angle);
    context.globalAlpha = major ? 0.95 : medium ? 0.58 : 0.3;
    context.strokeStyle = active && index % 9 === 0 ? palette.accent : palette.secondary;
    context.lineWidth = major ? 2 : 1;
    line(context, inner.x, inner.y, outer.x, outer.y);
  }
  context.restore();
}

function segmentedRing(
  context: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  count: number,
  rotation: number,
  width: number,
  palette: Palette,
  highlightEvery: number,
) {
  const slice = TAU / count;
  context.save();
  context.lineCap = "butt";
  context.lineWidth = width;
  for (let index = 0; index < count; index += 1) {
    context.globalAlpha = index % highlightEvery === 0 ? 0.92 : 0.22 + (index % 3) * 0.1;
    context.strokeStyle = index % highlightEvery === 0 ? palette.accent : palette.secondary;
    arc(context, cx, cy, radius, rotation + index * slice, slice * 0.58);
  }
  context.restore();
}

function circuitLayer(
  context: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  palette: Palette,
) {
  context.save();
  context.strokeStyle = palette.secondary;
  context.fillStyle = palette.accent;
  context.lineWidth = 0.8;
  context.globalAlpha = 0.24;

  for (let index = 0; index < 18; index += 1) {
    const angle = rotation + (index / 18) * TAU;
    const start = polar(cx, cy, radius * 0.34, angle);
    const elbow = polar(cx, cy, radius * (0.48 + (index % 3) * 0.04), angle);
    const endAngle = angle + (index % 2 === 0 ? 0.1 : -0.1);
    const end = polar(cx, cy, radius * 0.64, endAngle);
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.lineTo(elbow.x, elbow.y);
    context.lineTo(end.x, end.y);
    context.stroke();
    if (index % 3 === 0) {
      context.globalAlpha = 0.6;
      context.beginPath();
      context.arc(end.x, end.y, 1.6, 0, TAU);
      context.fill();
      context.globalAlpha = 0.24;
    }
  }
  context.restore();
}

function orbitModules(
  context: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  rotation: number,
  palette: Palette,
) {
  context.save();
  for (let index = 0; index < 3; index += 1) {
    const angle = rotation + index * (TAU / 3);
    const point = polar(cx, cy, radius, angle);
    context.save();
    context.translate(point.x, point.y);
    context.rotate(angle + Math.PI / 2);
    context.shadowColor = palette.glow;
    context.shadowBlur = 14;
    context.strokeStyle = palette.accent;
    context.fillStyle = "rgba(3, 18, 31, 0.94)";
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(-radius * 0.09, -radius * 0.027, radius * 0.18, radius * 0.054, 2);
    context.fill();
    context.stroke();
    context.restore();
  }
  context.restore();
}

function drawCore(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  elapsed: number,
  state: ShivaCoreState,
  processing: boolean,
  cpuLoad: number | null,
) {
  const size = Math.min(width, height);
  const cx = width / 2;
  const cy = height / 2;
  const radius = size * 0.465;
  const active = state !== "offline";
  const palette: Palette = state === "offline"
    ? { accent: "#f5a623", accentSoft: "rgba(245,166,35,.2)", glow: "rgba(245,166,35,.8)", secondary: "#1b99c6" }
    : { accent: "#22efff", accentSoft: "rgba(34,239,255,.22)", glow: "rgba(34,239,255,.9)", secondary: "#159bd7" };
  const speed = processing ? 2.7 : active ? 1 : 0.34;
  const phase = elapsed * 0.00016 * speed;

  context.clearRect(0, 0, width, height);
  context.save();

  const ambient = context.createRadialGradient(cx, cy, radius * 0.12, cx, cy, radius);
  ambient.addColorStop(0, active ? "rgba(8,91,126,.2)" : "rgba(5,44,68,.18)");
  ambient.addColorStop(0.56, "rgba(4,27,44,.16)");
  ambient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = ambient;
  context.beginPath();
  context.arc(cx, cy, radius, 0, TAU);
  context.fill();

  context.shadowColor = palette.glow;
  context.shadowBlur = processing ? 19 : 10;
  context.strokeStyle = palette.secondary;
  context.globalAlpha = 0.44;
  context.lineWidth = 1;
  arc(context, cx, cy, radius * 0.99, phase, TAU * 0.92);
  arc(context, cx, cy, radius * 0.91, -phase * 0.72, TAU * 0.985);
  context.shadowBlur = 0;

  ringTicks(context, cx, cy, radius * 0.955, 144, phase * 1.2, palette, active);
  segmentedRing(context, cx, cy, radius * 0.865, 48, -phase * 1.6, radius * 0.035, palette, 8);
  segmentedRing(context, cx, cy, radius * 0.77, 32, phase * 2.1, radius * 0.018, palette, 7);
  ringTicks(context, cx, cy, radius * 0.715, 96, -phase * 2.4, palette, active);
  circuitLayer(context, cx, cy, radius, phase * 0.34, palette);

  context.save();
  context.lineCap = "round";
  context.lineWidth = radius * 0.028;
  context.strokeStyle = palette.secondary;
  context.globalAlpha = 0.23;
  arc(context, cx, cy, radius * 0.63, 0, TAU);
  context.globalAlpha = 0.95;
  context.strokeStyle = palette.accent;
  context.shadowColor = palette.glow;
  context.shadowBlur = 13;
  const load = Math.max(0.08, Math.min(1, (cpuLoad ?? (active ? 38 : 12)) / 100));
  arc(context, cx, cy, radius * 0.63, -Math.PI / 2 + phase, TAU * load);
  context.restore();

  context.save();
  context.strokeStyle = palette.secondary;
  context.globalAlpha = 0.42;
  context.lineWidth = 1;
  [0.55, 0.47, 0.35].forEach((multiplier, index) => {
    arc(context, cx, cy, radius * multiplier, phase * (index % 2 ? -1 : 1), TAU * (0.84 - index * 0.12));
  });
  context.restore();

  if (processing) {
    context.save();
    context.translate(cx, cy);
    context.rotate(phase * 5.2);
    const sweep = context.createConicGradient(0, 0, 0);
    sweep.addColorStop(0, "rgba(34,239,255,0)");
    sweep.addColorStop(0.1, "rgba(34,239,255,.18)");
    sweep.addColorStop(0.18, "rgba(34,239,255,0)");
    context.fillStyle = sweep;
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, radius * 0.69, 0, TAU);
    context.closePath();
    context.fill();
    context.restore();
  }

  orbitModules(context, cx, cy, radius * 0.94, -phase * 1.75, palette);

  context.save();
  context.strokeStyle = palette.secondary;
  context.globalAlpha = 0.35;
  context.setLineDash([2, 5]);
  context.lineWidth = 1;
  arc(context, cx, cy, radius * 0.29, phase, TAU);
  context.restore();

  context.restore();
}

export function ShivaCore({ activeSessions, cpuLoad, processing, state, draggable, isDragging, offset, onDragStart }: ShivaCoreProps & { draggable?: boolean; isDragging?: boolean; offset?: { x: number; y: number } | null; onDragStart?: (e: React.PointerEvent) => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateLabel = state === "online" ? "CORE ONLINE" : state === "ready" ? "CORE READY" : "CORE OFFLINE";
  const modeLabel = processing ? "PROCESSING" : state === "offline" ? "STANDBY" : "MONITORING";
  const normalizedCpu = cpuLoad === null ? "—" : `${Math.round(cpuLoad)}%`;
  const runtimeLabel = useMemo(
    () => `${stateLabel}. ${modeLabel}. CPU ${normalizedCpu}. ${activeSessions} active session${activeSessions === 1 ? "" : "s"}.`,
    [activeSessions, modeLabel, normalizedCpu, stateLabel],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = reducedMotionQuery.matches;
    let frame = 0;
    let width = 0;
    let height = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const density = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      context.setTransform(density, 0, 0, density, 0, 0);
    };

    const render = (time: number) => {
      drawCore(context, width, height, reducedMotion ? 0 : time, state, processing, cpuLoad);
      if (!reducedMotion) frame = window.requestAnimationFrame(render);
    };

    const onMotionChange = (event: MediaQueryListEvent) => {
      reducedMotion = event.matches;
      window.cancelAnimationFrame(frame);
      render(0);
    };

    const observer = new ResizeObserver(() => {
      resize();
      if (reducedMotion) render(0);
    });
    observer.observe(canvas);
    reducedMotionQuery.addEventListener("change", onMotionChange);
    // Window resize must also trigger canvas density resize (ResizeObserver on canvas alone may not fire in all layouts)
    const onWindowResize = () => {
      resize();
      if (reducedMotion) render(0);
    };
    window.addEventListener("resize", onWindowResize);
    resize();
    frame = window.requestAnimationFrame(render);

    return () => {
      observer.disconnect();
      reducedMotionQuery.removeEventListener("change", onMotionChange);
      window.removeEventListener("resize", onWindowResize);
      window.cancelAnimationFrame(frame);
    };
  }, [cpuLoad, processing, state]);

  return (
    <div className={`shiva-runtime-core ${draggable ? "is-draggable" : ""} ${isDragging ? "is-dragging" : ""}`} data-processing={processing} data-state={state} role="status" aria-label={runtimeLabel} style={offset ? { transform: `translate(${offset.x}px, ${offset.y}px)` } : undefined} onPointerDown={onDragStart}>
      <div className="shiva-runtime-core__drag-hit" aria-hidden="true" />
      <canvas ref={canvasRef} className="shiva-runtime-core__canvas" aria-hidden="true" />
      <div className="shiva-runtime-core__identity" aria-hidden="true">
        <span className="shiva-runtime-core__eyebrow">AUTONOMOUS INTELLIGENCE CORE</span>
        <strong>SHIVA</strong>
        <span className="shiva-runtime-core__state"><i />{stateLabel}</span>
      </div>
    </div>
  );
}
