// 25 pops widgetData contract — hud-pops.ts defines 25 kinds × widgetData, pop-gather.ts gathers live data
// Contract: ALL_POP_KINDS (25) ↔ widgetData per kind via gatherForKind(); mirrored in hud-pops.test.ts
/**
 * HUD pop model — the real-time live-preview windows that float around the
 * Shiva HUD (never over the conversation) showing what Shiva is doing.
 *
 * Every pop is TEMPORARY by default. It becomes PERMANENT only when pinned
 * (by the user, via /pin or a pin button, or by Shiva auto-pinning something
 * worth remembering). Each pop also has a TIMER variant that shows a visible
 * lifetime and dismisses on its own.
 *
 * This module is deliberately UI-agnostic: it only models the data.
 */

export type PopTone =
  | "info"
  | "success"
  | "error"
  | "activity"
  | "mem"
  | "terminal"
  | "browser"
  | "media"
  | "screen";

export type PopKind =
  // 25+ bespoke real-live kinds — each with its own design + live actions
  | "screen" | "screenshot"
  | "tools" | "tool"
  | "terminal"
  | "skills" | "skill"
  | "plugins" | "plugin"
  | "mcp"
  | "extensions" | "extension"
  | "mic" | "mic_player"
  | "image" | "imagesearch" | "generated" | "chotu_image"
  | "audio"
  | "video" | "youtube" | "yt"
  | "music" | "music_player"
  | "chrome" | "browser"
  | "calculator" | "calc"
  | "weather"
  | "todo"
  | "time" | "clock"
  | "file"
  | "memory"
  | "gateway"
  | "search" | "websearch"
  | "document"
  | "system"
  | "app" | "window"
  | "error"
  // Unlimited — Shiva can invent more
  | (string & {});

export const ALL_POP_KINDS: PopKind[] = ["screen","tools","terminal","skills","plugins","mcp","extensions","mic","image","audio","video","music","youtube","chrome","calculator","weather","todo","time","file","memory","gateway","search","document","system","app"]; // 25

export type PopLifetime = "temp" | "timer" | "permanent";

/** A button on an interactive pop. The HUD owns real behavior for built-in
 *  actions (start/pause, confirm, copy, add-reminder) while any other `id`
 *  emits a callback the host (ShivaHudPage) wires up. */
export interface HudPopAction {
  id: string;
  label: string;
  icon?: string;
  /** One of the HUD's built-in behaviors, or a custom id handled by the host. */
  action:
    | "start"
    | "pause"
    | "reset"
    | "confirm"
    | "dismiss"
    | "copy"
    | "play"
    | "pause-media"
    | "next"
    | "prev"
    | "add-reminder"
    | string;
  tone?: "primary" | "default" | "danger" | "success";
  /** For confirm-style actions: what the button becomes after use. */
  confirmedLabel?: string;
}

export type PopSize = "sm" | "md" | "lg" | "max";

export interface HudPop {
  id: string;
  kind: PopKind;
  tone: PopTone;
  /** Short title e.g. "Terminal", "Web search", "Music player". */
  title: string;
  /** The real live content (command output, search text, player info, …). */
  body: string;
  bodyRows?: string[];
  /** Optional label/value pairs for the metadata strip. */
  meta?: Array<{ label: string; value: string }>;
  /** 0-100 live progress, when applicable. */
  progress?: number;
  /** Optional media/visual URL carried by the event. */
  previewUrl?: string;
  /** Optional second URL for IMAGE-search result cards (thumb + result). */
  previewUrl2?: string;
  lifetime: PopLifetime;
  /** For timer pops: ms to live from createdAt. */
  ttlMs?: number;
  createdAt: number;
  /** Higher wins — prevents a status pop covering a critical error. */
  priority: number;
  /** Whether Shiva explicitly asked to surface this. */
  requested?: boolean;
  /** Optional extra detail for the "View details" expander. */
  detail?: string;
  /** Interactive buttons on the pop; each carries real, host-wired behavior. */
  actions?: HudPopAction[];
  /** For timer pops: whether it's currently running (for start/pause). */
  running?: boolean;
  /** For media pops: whether playback is currently playing. */
  playing?: boolean;
  /** For media pops: current track index / label. */
  trackIndex?: number;
  /** Unlimited widget config — size, memory flag, widget data. */
  size?: PopSize;
  /** If true, this pop is a saved template reused later. */
  isTemplate?: boolean;
  /** Template key for save/reuse (e.g. "weather:nyc", "calc:default") */
  templateKey?: string;
  /** Opaque widget payload — Shiva decides shape per kind (weather data, calc history, todo items, etc.) */
  widgetData?: Record<string, unknown>;
}

/** Built-in action ids the HUD recognizes and implements directly — real live actions. */
export const BUILTIN_POP_ACTIONS = new Set([
  "start","pause","reset","confirm","dismiss","copy","play","pause-media","next","prev","add-reminder",
  // 25 real actions
  "screenshot","refresh","open","open_chrome","open_yt","record","stop","save","mirror","preview",
  "run","enable","disable","install","open_file","open_app","search","extract",
]);

/** Priority ladder: critical errors roll over confirmations/task results/etc. */
export const POP_PRIORITY: Record<PopTone, number> = {
  error: 100,
  mem: 80,
  success: 70,
  screen: 60,
  browser: 60,
  media: 60,
  terminal: 55,
  activity: 50,
  info: 40,
};

let popCounter = 0;
/** Monotonic id — avoids the Date.now() collision used for messages. */
export function createPopId(): string {
  return `pop-${++popCounter}`;
}

export function toneForKind(kind: PopKind): PopTone {
  const k = String(kind).toLowerCase();
  if (k === "terminal") return "terminal";
  if (k === "chrome" || k === "browser" || k === "websearch" || k === "search" || k === "youtube" || k === "yt") return "browser";
  if (k === "media" || k === "video" || k === "audio" || k === "music" || k === "music_player" || k === "mic" || k === "mic_player") return "media";
  if (k === "screen" || k === "screenshot" || k === "gui" || k === "cloud" || k === "app" || k === "generated" || k === "chotu_image" || k === "window") return "screen";
  if (k === "memory" || k === "todo" || k === "remembered" || k === "pinned") return "mem";
  if (k === "image" || k === "imagesearch" || k === "search image" || k === "chotu_image") return "browser";
  if (k === "weather" || k === "skills" || k === "skill" || k === "plugins" || k === "plugin" || k === "extensions" || k === "extension" || k === "mcp" || k === "tools" || k === "tool") return "info";
  if (k === "calculator" || k === "calc" || k === "system") return "activity";
  if (k === "time" || k === "clock") return "info";
  if (k === "file" || k === "document") return "info";
  if (k === "error") return "error";
  if (k === "success") return "success";
  // fallback for unlimited kinds
  switch (kind as string) {
    case "terminal": return "terminal";
    case "browser":
    case "websearch":
    case "search": return "browser";
    case "media": return "media";
    case "screen":
    case "gui":
    case "cloud":
    case "app": return "screen";
    case "memory": return "mem";
    case "error": return "error";
    default: return "activity";
  }
}

/** Map a normalized gateway activity into a pop kind — 25 bespoke. */
export function kindFromLabel(
  label: string,
  eventType = "",
): PopKind {
  const value = `${label} ${eventType}`.toLowerCase();
  if (/error/.test(value)) return "error";
  if (/(screenshot|screen.*shout|screen capture|mirror|preview)/.test(value)) return "screen";
  if (/(chotu.*image|thumbnail|small image)/.test(value)) return "chotu_image";
  if (/(generated.*image|thanos|ai image)/.test(value)) return "generated";
  if (/(image.*search|search.*image|pandora|sirius)/.test(value)) return "image";
  if (/(music.*player|music player|spotify|play.*music)/.test(value)) return "music_player";
  if (/(youtube|yt |open.*yt|yt.*open)/.test(value)) return "youtube";
  if (/(chrome|open.*chrome|chrome.*open|open.*browser)/.test(value)) return "chrome";
  if (/(mic.*player|mic player|microphone|record.*audio)/.test(value)) return "mic_player";
  if (/(audio|sound|voice)/.test(value)) return "audio";
  if (/(video|income.*nyc|software engineer)/.test(value)) return "video";
  if (/(calculator|calc)/.test(value)) return "calculator";
  if (/(weather|temperature|forecast)/.test(value)) return "weather";
  if (/(todo|to do|task list)/.test(value)) return "todo";
  if (/(time|clock)/.test(value)) return "time";
  if (/(terminal|shell|command|exec|bash|sh |powershell|zsh|fish|cmd)/.test(value)) return "terminal";
  if (/(extensions|extension)/.test(value)) return "extensions";
  if (/(tools)/.test(value)) return "tools";
  if (/(mcp)/.test(value)) return "mcp";
  if (/(plugin)/.test(value)) return "plugin";
  if (/(skill)/.test(value)) return "skills";
  if (/(browser|web|search)/.test(value)) return "websearch";
  if (/(screen|display|monitor|gui|cloud|computer)/.test(value)) return "screen";
  if (/(memory|remember|recall)/.test(value)) return "memory";
  if (/(subagent|agent)/.test(value)) return "subagent";
  if (/(document|pdf|sheet|slide)/.test(value)) return "document";
  if (/(file|edit|write|read)/.test(value)) return "file";
  if (/(app|window)/.test(value)) return "app";
  if (/(gateway|connection)/.test(value)) return "gateway";
  return "tool";
}

/**
 * Detect whether a user message should trigger a **permanent memory pop**
 * (a greeting / identity / explicit "remember this") versus a plain turn.
 */
export function shouldAutoPin(text: string): boolean {
  const value = text.trim().toLowerCase();
  if (!value) return false;
  if (/(my name is|i am called|i'm called|i am |i'm |called myself)/.test(value)) return true;
  if (/^(hi|hii+|hello|helloo+|hey|yo|good (morning|evening|afternoon))\b/.test(value)) return true;
  if (/(remember this|please remember|note that i|important:)/.test(value)) return true;
  return false;
}

/** Detect a time/date question → show a temporary timer pop with the time. */
export function isTimeQuestion(text: string): boolean {
  const value = text.trim().toLowerCase();
  return !!/what('s| is)? the (time|date|day)|tell (me|us) (the )?(time|date|day)|current (time|date|day|time and date)\b/.test(value) || /(what time|today'?s date|today is|what'?s today)/.test(value);
}

/** Short format for a time pop body. */
export function formatNowWithSeconds(): string {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date());
}

/** CSS-safe z-index tier for a pop, derived from a base ladder. */
export function popZIndex(priority: number): number {
  return 20 + Math.min(priority, 40);
}

// ── Template store (save / reuse custom pops) ──────────────────────────
// Shiva builds a custom pop once → saves as template → reuses next time.

export interface PopTemplate {
  key: string;
  kind: PopKind;
  tone: PopTone;
  title: string;
  size?: PopSize;
  actions?: HudPopAction[];
  widgetData?: Record<string, unknown>;
  savedAt: number;
}

const TEMPLATE_KEY = "shiva-hud-pop-templates";

export function loadPopTemplates(): PopTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PopTemplate[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePopTemplate(tpl: PopTemplate): void {
  try {
    const all = loadPopTemplates().filter((t) => t.key !== tpl.key);
    all.push(tpl);
    localStorage.setItem(TEMPLATE_KEY, JSON.stringify(all.slice(-20)));
  } catch { /* storage unavailable */ }
}

export function templateToPop(tpl: PopTemplate, overrides?: Partial<HudPop>): HudPop {
  return {
    id: createPopId(),
    kind: tpl.kind,
    tone: tpl.tone,
    title: tpl.title,
    body: (overrides?.body ?? tpl.widgetData?.body ?? "") as string,
    bodyRows: overrides?.bodyRows,
    meta: overrides?.meta,
    previewUrl: overrides?.previewUrl,
    previewUrl2: overrides?.previewUrl2,
    lifetime: overrides?.lifetime ?? "temp",
    ttlMs: overrides?.ttlMs,
    createdAt: Date.now(),
    priority: overrides?.priority ?? POP_PRIORITY[tpl.tone as PopTone] ?? 50,
    requested: true,
    detail: overrides?.detail,
    actions: overrides?.actions ?? tpl.actions,
    size: overrides?.size ?? tpl.size ?? "md",
    isTemplate: true,
    templateKey: tpl.key,
    widgetData: tpl.widgetData,
  };
}

// ── Auto-pin logic ──────────────────────────────────────────────────────
// Shiva auto-pins pops based on content/priority.

export function shouldAutoPinPop(pop: HudPop): boolean {
  // Auto-pin permanent pops
  if (pop.lifetime === "permanent") return true;
  // Auto-pin high-priority pops
  if (pop.priority >= 70) return true;
  // Auto-pin memory pops
  if (pop.kind === "memory" || pop.kind === "todo") return true;
  // Auto-pin if Shiva explicitly requested it
  if (pop.requested) return true;
  return false;
}

// ── Timer system ────────────────────────────────────────────────────────
// Timer pops count down and auto-dismiss at zero.

export function getTimeRemaining(pop: HudPop): number {
  if (pop.lifetime !== "timer" || !pop.ttlMs) return 0;
  const elapsed = Date.now() - pop.createdAt;
  return Math.max(0, pop.ttlMs - elapsed);
}

export function isTimerExpired(pop: HudPop): boolean {
  if (pop.lifetime !== "timer") return false;
  return getTimeRemaining(pop) <= 0;
}

export function formatTimeRemaining(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  if (seconds <= 0) return "0s";
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return `${minutes}m ${remainingSeconds}s`;
}
