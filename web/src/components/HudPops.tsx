import { useCallback, useRef, useState, type CSSProperties } from "react";
import {
  Bell,
  Bot,
  Box,
  Check,
  Copy,
  Cpu,
  FileText,
  Globe,
  Layers,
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
  Wrench,
  X,
  Zap,
} from "lucide-react";
import type {
  HudPop,
  HudPopAction,
  PopKind,
  PopLifetime,
  PopTone,
} from "@/lib/hud-pops";

/** Icon for a pop kind — real-content windows, not decorative. Every kind gets
 *  a distinct glyph so a pop always reads as the thing it represents. */
function PopIcon({ kind }: { kind: PopKind }) {
  const className = "shiva-pop__icon";
  switch (kind) {
    case "terminal": return <Terminal className={className} />;
    case "browser":
    case "websearch":
    case "search": return <Globe className={className} />;
    case "media": return <Music className={className} />;
    case "screen":
    case "gui":
    case "cloud": return <Monitor className={className} />;
    case "app": return <Box className={className} />;
    case "memory": return <Bot className={className} />;
    case "file": return <FileText className={className} />;
    case "document": return <FileText className={className} />;
    case "subagent": return <Layers className={className} />;
    case "mcp": return <Plug className={className} />;
    case "plugin": return <Puzzle className={className} />;
    case "skill": return <Sparkles className={className} />;
    case "gateway": return <Wrench className={className} />;
    case "system": return <Cpu className={className} />;
    case "error": return <ShieldCheck className={className} />;
    default: return <Zap className={className} />;
  }
}

/** A per-kind visual frame so each pop reads as the thing it represents. */
function PopFrame({ kind }: { kind: PopKind }) {
  const cls = `shiva-pop__frame shiva-pop__frame--${kind}`;
  switch (kind) {
    case "terminal":
      return <span className={cls} aria-hidden="true"><i /><i /><i /><i /><i /></span>;
    case "browser":
    case "websearch":
    case "search":
      return <span className={cls} aria-hidden="true">
        <span className="shiva-pop__frame-bar"><i /><i /><i /><em /></span>
        <span className="shiva-pop__frame-url">https://</span>
      </span>;
    case "media":
      return <span className={cls} aria-hidden="true">
        <span className="shiva-pop__frame-eq"><i /><i /><i /><i /><i /></span>
      </span>;
    default:
      return <span className={cls} aria-hidden="true" />;
  }
}

function lifetimeLabel(ttlMs?: number): string {
  return ttlMs ? `${Math.max(1, Math.round(ttlMs / 1000))}s` : "";
}

interface HudPopsProps {
  pops: HudPop[];
  /** Handle an interactive pop button (built-in or custom action). */
  onAction(id: string, action: HudPopAction): void;
}

export function HudPops({ pops, onAction }: HudPopsProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  const runAction = useCallback((id: string, a: HudPopAction) => onAction(id, a), [onAction]);

  const hoveredIdRef = useRef<string | null>(null);

  // Draggable window offsets (JARVIS-style free-floating cards). Stored as
  // {x, y} relative to the pop layer's top-left; `undefined` defaults to the
  // stacked layout position until the user drags. Kept in state so the render
  // reads it directly (no ref-in-render) and re-renders as it changes.
  const [offsets, setOffsets] = useState<Record<string, { x: number; y: number }>>({});
  const draggingRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    baseX: number;
    baseY: number;
  } | null>(null);
  // The id of the card being dragged, in state (rather than a ref) so the
  // `data-dragging` attribute re-renders correctly.
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const patchOffset = useCallback((id: string, offset: { x: number; y: number }) => {
    setOffsets((current) => ({ ...current, [id]: offset }));
  }, []);

  const onPointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>, id: string) => {
    // Only start a drag from a left-button press on the header (not on an
    // interactive child like an action button).
    if (e.button !== 0) return;
    const layer = containerRef.current;
    if (!layer) return;
    const base = offsets[id] ?? { x: 0, y: 0 };
    draggingRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      baseX: base.x,
      baseY: base.y,
    };
    setDraggingId(id);
    // Capture the pointer on the header element so fast drags are not lost
    // when the cursor leaves the card mid-drag.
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
    // Keep the card inside the layer bounds so it can't be lost off-screen.
    const popEl = layer.querySelector<HTMLElement>(`[data-pop-id="${drag.id}"]`);
    const w = popEl?.offsetWidth ?? 0;
    const h = popEl?.offsetHeight ?? 0;
    const maxX = Math.max(0, rect.width - w);
    const maxY = Math.max(0, rect.height - h);
    patchOffset(drag.id, {
      x: Math.min(Math.max(0, nextX), maxX),
      y: Math.min(Math.max(0, nextY), maxY),
    });
  }, [patchOffset]);

  const onPointerUp = useCallback(() => {
    draggingRef.current = null;
    setDraggingId(null);
  }, []);

  return (
    <div
      className="shiva-pop-layer"
      ref={containerRef}
      aria-live="polite"
      aria-label="Shiva live activity"
    >
      {pops.map((pop) => {
        const offset = offsets[pop.id];
        const isDragging = draggingId === pop.id;
        return (
          <div
            className={cnPop(pop)}
            key={pop.id}
            data-pop-id={pop.id}
            data-kind={pop.kind}
            data-lifetime={pop.lifetime}
            data-tone={pop.tone}
            data-dragging={isDragging ? "true" : undefined}
            style={
              {
                "--pop-priority": pop.priority,
                left: offset ? `${offset.x}px` : undefined,
                top: offset ? `${offset.y}px` : undefined,
                zIndex: offset ? 30 + pop.priority : undefined,
              } as CSSProperties
            }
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
              <span className="shiva-pop__kind">{pop.kind.toUpperCase()}</span>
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
            <div className="shiva-pop__content" onMouseEnter={() => (hoveredIdRef.current = pop.id)} onMouseLeave={() => (hoveredIdRef.current = null)}>
              <strong>{pop.title}</strong>
              {pop.previewUrl ? (
                <span className="shiva-pop__media">
                  <img src={pop.previewUrl} alt="" loading="lazy" />
                </span>
              ) : null}
              {pop.bodyRows?.length ? (
                <pre className="shiva-pop__body shiva-pop__body--rows">{pop.bodyRows.join("\n")}</pre>
              ) : (
                <p className="shiva-pop__body">{pop.body}</p>
              )}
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
              {pop.actions && pop.actions.length > 0 && (
                <div className="shiva-pop__controls" role="group" aria-label={`${pop.title} controls`}>
                  {pop.actions.map((action) => (
                    <ActionButton key={action.id} action={action} onClick={() => runAction(pop.id, action)} />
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

/** Render an action glyph for a built-in pop action. */
function actionGlyph(action: string) {
  switch (action) {
    case "play":
    case "start": return <Play />;
    case "pause":
    case "pause-media": return <Pause />;
    case "next": return <SkipForward />;
    case "prev": return <SkipBack />;
    case "reset": return <RotateCw />;
    case "confirm": return <Check />;
    case "copy": return <Copy />;
    case "add-reminder": return <Bell />;
    case "dismiss": return <X />;
    default: return <Zap />;
  }
}

function ActionButton({ action, onClick }: { action: HudPopAction; onClick: () => void }) {
  return (
    <button
      type="button"
      className={`shiva-pop__control ${action.tone === "danger" ? "is-danger" : ""} ${action.tone === "primary" || action.tone === "success" ? "is-primary" : ""}`}
      onClick={onClick}
      aria-label={action.label}
      title={action.label}
    >
      {actionGlyph(action.action)}
      <span>{action.label}</span>
    </button>
  );
}

function cnPop(pop: HudPop): string {
  return [
    "shiva-pop",
    pop.tone === "error" ? "is-error" : "",
    pop.lifetime === "permanent" ? "is-pinned" : "",
    pop.lifetime === "timer" ? "is-timer" : "",
  ].filter(Boolean).join(" ");
}

export type { PopLifetime, PopTone };
