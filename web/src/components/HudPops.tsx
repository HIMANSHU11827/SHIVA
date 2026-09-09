import { useCallback, useRef, useState, type CSSProperties } from "react";
import {
  Bell,
  Bot,
  Box,
  Calculator,
  Camera,
  Check,
  Clock,
  CloudSnow,
  Copy,
  Cpu,
  FileText,
  Globe,
  Image as ImageIcon,
  Layers,
  ListTodo,
  Mic,
  Monitor,
  Music,
  Pause,
  Pin,
  Play,
  Plug,
  Puzzle,
  RotateCw,
  ShieldCheck,
  SkipBack,
  SkipForward,
  Sparkles,
  Terminal,
  Video,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import { getPopComponent, getPopDefinition, type PopDefinition, type PopControl } from "@/lib/pop-library";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  Bell, Bot, Box, Calculator, Camera, Check, Clock, CloudSnow, Copy, Cpu,
  FileText, Globe, Image: ImageIcon, Layers, ListTodo, Mic, Monitor, Music,
  Pause, Pin, Play, Plug, Puzzle, RotateCw, ShieldCheck, SkipBack, SkipForward,
  Sparkles, Terminal, Video, Wrench, X, Zap,
};

function PopIcon({ kind, className, style }: { kind: string; className?: string; style?: React.CSSProperties }) {
  const def = getPopDefinition(kind);
  const Icon = ICON_MAP[def.icon] ?? Zap;
  return <Icon className={className} style={style} />;
}

function PopFrame({ kind }: { kind: string }) {
  const cls = `shiva-pop__frame shiva-pop__frame--${kind}`;
  const def = getPopDefinition(kind);
  if (def.kind === "terminal") {
    return <span className={cls} aria-hidden="true"><i /><i /><i /><i /><i /></span>;
  }
  if (def.kind === "chrome" || def.kind === "browser" || def.kind === "search" || def.kind === "youtube") {
    return (
      <span className={cls} aria-hidden="true">
        <span className="shiva-pop__frame-bar"><i /><i /><i /><em /></span>
        <span className="shiva-pop__frame-url">https://</span>
      </span>
    );
  }
  if (def.kind === "music" || def.kind === "audio" || def.kind === "video" || def.kind === "mic") {
    return (
      <span className={cls} aria-hidden="true">
        <span className="shiva-pop__frame-eq"><i /><i /><i /><i /><i /></span>
      </span>
    );
  }
  return <span className={cls} aria-hidden="true" />;
}

function lifetimeLabel(ttlMs?: number): string {
  return ttlMs ? `${Math.max(1, Math.round(ttlMs / 1000))}s` : "";
}

interface HudPopsProps {
  pops: HudPop[];
  onAction: (id: string, action: string) => void;
  onMusicControl?: (id: string, action: string) => void;
  onTerminalInput?: (id: string, value: string) => void;
  onTerminalSubmit?: (id: string) => void;
  onCalcKey?: (id: string, key: string) => void;
  onMicRecord?: (id: string) => void;
  onPopOut?: (id: string) => void;
  onPinToggle?: (id: string) => void;
  onShare?: (id: string) => void;
  terminalInputs?: Record<string, string>;
  terminalOutputs?: Record<string, string[]>;
  calcStates?: Record<string, { display: string; expr: string; op: string | null; prev: number | null; fresh: boolean }>;
  micRecording?: Record<string, boolean>;
  timerCountdowns?: Record<string, number>;
}

interface HudPop {
  id: string;
  kind: string;
  title: string;
  body: string;
  bodyRows?: string[];
  meta?: Array<{ label: string; value: string }>;
  progress?: number;
  previewUrl?: string;
  previewUrl2?: string;
  lifetime: string;
  ttlMs?: number;
  createdAt: number;
  priority: number;
  size?: "sm" | "md" | "lg" | "max";
  widgetData?: Record<string, unknown>;
  playing?: boolean;
  running?: boolean;
  trackIndex?: number;
}

export function HudPops({ pops, onAction }: HudPopsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [offsets, setOffsets] = useState<Record<string, { x: number; y: number }>>({});
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const draggingRef = useRef<{ id: string; startX: number; startY: number; baseX: number; baseY: number } | null>(null);

  const patchOffset = useCallback((id: string, offset: { x: number; y: number }) => {
    setOffsets((current) => ({ ...current, [id]: offset }));
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>, id: string) => {
    if (e.button !== 0) return;
    const layer = containerRef.current;
    if (!layer) return;
    e.stopPropagation();
    const base = offsets[id] ?? { x: 0, y: 0 };
    draggingRef.current = { id, startX: e.clientX, startY: e.clientY, baseX: base.x, baseY: base.y };
    setDraggingId(id);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  }, [offsets]);

  const onPointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const drag = draggingRef.current;
    if (!drag) return;
    const layer = containerRef.current;
    if (!layer) return;
    const rect = layer.getBoundingClientRect();
    const nextX = drag.baseX + (e.clientX - drag.startX);
    const nextY = drag.baseY + (e.clientY - drag.startY);
    const popEl = layer.querySelector<HTMLElement>(`[data-pop-id="${drag.id}"]`);
    const w = popEl?.offsetWidth ?? 0;
    const h = popEl?.offsetHeight ?? 0;
    const maxX = Math.max(0, rect.width - w);
    const maxY = Math.max(0, rect.height - h);
    patchOffset(drag.id, { x: Math.min(Math.max(0, nextX), maxX), y: Math.min(Math.max(0, nextY), maxY) });
  }, [patchOffset]);

  const onPointerUp = useCallback(() => {
    draggingRef.current = null;
    setDraggingId(null);
  }, []);

  return (
    <div className="shiva-pop-layer" ref={containerRef} aria-live="polite" aria-label="Shiva live activity">
      {pops.map((pop) => {
        const def = getPopDefinition(pop.kind);
        const offset = offsets[pop.id];
        const isDragging = draggingId === pop.id;

        return (
          <div
            className={cnPop(pop, def)}
            key={pop.id}
            data-pop-id={pop.id}
            data-kind={pop.kind}
            data-lifetime={pop.lifetime}
            data-dragging={isDragging ? "true" : undefined}
            style={{
              "--pop-priority": pop.priority,
              "--pop-accent": def.theme.accent,
              "--pop-bg": def.theme.bg,
              "--pop-border": def.theme.border,
              "--pop-glow": def.theme.glow,
              "--pop-text": def.theme.text,
              "--pop-muted": def.theme.muted,
              left: offset ? `${offset.x}px` : undefined,
              top: offset ? `${offset.y}px` : undefined,
              zIndex: offset ? 30 + pop.priority : undefined,
            } as CSSProperties}
          >
            <PopFrame kind={pop.kind} />
            <div
              className="shiva-pop__top"
              onPointerDown={(e) => onPointerDown(e, pop.id)}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              title="Drag to move"
            >
              <span className="shiva-pop__seed">
                <PopIcon kind={pop.kind} />
              </span>
              <span className="shiva-pop__kind">{def.label.toUpperCase()}</span>
              {pop.lifetime === "timer" && (
                <span className="shiva-pop__timer">{lifetimeLabel(pop.ttlMs)}</span>
              )}
              {pop.lifetime === "permanent" && (
                <span className="shiva-pop__pinned">
                  <Pin className="shiva-pop__pin" />
                  PINNED
                </span>
              )}
            </div>
            <div className="shiva-pop__content">
              <strong>{pop.title}</strong>
              <WidgetBody pop={pop} onAction={onAction} />
              {pop.meta && pop.meta.length > 0 && (
                <dl className="shiva-pop__meta">
                  {pop.meta.map((m) => (
                    <div key={m.label}><dt>{m.label}</dt><dd>{m.value}</dd></div>
                  ))}
                </dl>
              )}
              {pop.progress !== undefined && (
                <span className="shiva-pop__progress"><i style={{ width: `${Math.min(100, Math.max(0, pop.progress))}%` }} /></span>
              )}
              {def.controls.length > 0 && (
                <div className="shiva-pop__controls" role="group" aria-label={`${pop.title} controls`}>
                  {def.controls.map((control) => (
                    <ControlButton key={control.id} control={control} pop={pop} onAction={onAction} />
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function cnPop(pop: HudPop, def: PopDefinition): string {
  const size = pop.size ?? def.defaultSize;
  return [
    "shiva-pop",
    `is-size-${size}`,
    `shiva-pop--${pop.kind}`,
    def.shape ? `is-shape-${def.shape}` : "",
    pop.lifetime === "permanent" ? "is-pinned" : "",
    pop.lifetime === "timer" ? "is-timer" : "",
  ].filter(Boolean).join(" ");
}

function WidgetBody({ pop, onAction }: { pop: HudPop; onAction: (id: string, action: string) => void }) {
  const Component = getPopComponent(pop.kind);
  if (Component) {
    return (
      <Component
        pop={{
          id: pop.id,
          kind: pop.kind,
          title: pop.title,
          body: pop.body,
          bodyRows: pop.bodyRows,
          meta: pop.meta,
          size: pop.size,
          widgetData: pop.widgetData,
          playing: pop.playing,
          running: pop.running,
          trackIndex: pop.trackIndex,
          lifetime: pop.lifetime,
          createdAt: pop.createdAt,
          priority: pop.priority,
        }}
        onAction={onAction}
      />
    );
  }
  // Fallback for unknown kinds
  return (
    <div className="shiva-pop__widget">
      <p className="shiva-pop__body">{pop.body || "No content"}</p>
    </div>
  );
}
function ControlButton({ control, pop, onAction }: { control: PopControl; pop: HudPop; onAction: (id: string, action: string) => void }) {
  const actionGlyph = (action: string) => {
    switch (action) {
      case "play": case "start": return <Play />;
      case "pause": case "stop": return <Pause />;
      case "next": return <SkipForward />;
      case "prev": return <SkipBack />;
      case "reset": case "clear": return <RotateCw />;
      case "confirm": case "save": return <Check />;
      case "copy": return <Copy />;
      case "add": return <Bell />;
      case "dismiss": return <X />;
      case "refresh": return <RotateCw />;
      case "open": case "open_yt": case "navigate": return <Globe />;
      case "run": case "connect": return <Zap />;
      case "enable": case "install": return <Puzzle />;
      case "disable": return <X />;
      case "record": return <Mic />;
      case "search": return <Globe />;
      case "restart": case "update": return <Wrench />;
      case "status": return <Cpu />;
      default: return <Zap />;
    }
  };

  if (control.kind === "input") {
    return (
      <input
        type="text"
        className="shiva-pop__control shiva-pop__control--input"
        placeholder={control.placeholder}
        onKeyDown={(e) => {
          if (e.key === "Enter" && control.action) {
            onAction(pop.id, `${control.action}:${(e.target as HTMLInputElement).value}`);
          }
        }}
      />
    );
  }

  if (control.kind === "display") {
    return <span className="shiva-pop__control shiva-pop__control--display">{control.label}</span>;
  }

  if (control.kind === "toggle") {
    return (
      <button
        type="button"
        className={`shiva-pop__control ${control.tone === "danger" ? "is-danger" : ""} ${control.tone === "primary" ? "is-primary" : ""}`}
        onClick={() => control.action && onAction(pop.id, control.action)}
      >
        {actionGlyph(control.action ?? "")}
        <span>{control.label}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`shiva-pop__control ${control.tone === "danger" ? "is-danger" : ""} ${control.tone === "primary" || control.tone === "success" ? "is-primary" : ""}`}
      onClick={() => control.action && onAction(pop.id, control.action)}
    >
      {actionGlyph(control.action ?? "")}
      <span>{control.label}</span>
    </button>
  );
}
