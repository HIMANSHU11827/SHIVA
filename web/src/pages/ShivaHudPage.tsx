import {
  AudioLines,
  BookOpen,
  Bot,
  Box,
  Check,
  ChevronRight,
  CircleStop,
  Clock3,
  Copy,
  Cpu,
  FileText,
  FolderOpen,
  Globe,
  KeyRound,
  Layers3,
  Maximize2,
  MessageSquare,
  Mic,
  Monitor,
  Pin,
  Plug,
  Radio,
  RefreshCw,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Upload,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import { api, buildWsUrl, fetchJSON, type StatusResponse, type SystemStats } from "@/lib/api";
import { ShivaCore, type ShivaCoreState } from "@/components/ShivaCore";
import { Markdown } from "@/components/Markdown";
import {
  ShivaHudGateway,
  type ConnectionState,
  type HudEvent,
} from "@/lib/shiva-hud-gateway";
import { usePlugins } from "@/plugins";
import { executeSlash } from "@/lib/slashExec";
import { SlashPopover, type SlashPopoverHandle } from "@/components/SlashPopover";
import { HudPops } from "@/components/HudPops";
import {
  createPopId,
  formatNowWithSeconds,
  isTimeQuestion,
  kindFromLabel,
  shouldAutoPin,
  toneForKind,
  type HudPop,
  type HudPopAction,
  type PopLifetime,
} from "@/lib/hud-pops";
import { useModalBehavior } from "@/hooks/useModalBehavior";
import { useI18n } from "@/i18n";

type HudRole = "assistant" | "user" | "system";

type HudMessage = {
  id: string;
  role: HudRole;
  text: string;
  time: string;
  streaming?: boolean;
};

type ActivityKind =
  | "agent"
  | "application"
  | "browser"
  | "document"
  | "terminal"
  | "computer"
  | "file"
  | "gateway"
  | "media"
  | "search"
  | "tool"
  | "skill"
  | "plugin"
  | "mcp"
  | "system";

type HudActivity = {
  id: string;
  kind: ActivityKind;
  label: string;
  detail: string;
  progress?: number;
  done?: boolean;
  failed?: boolean;
  preview?: string;
  order: number;
};

type ShivaWorkspacePage = {
  path: string;
  label: string;
};

type SystemSnapshot = {
  status: StatusResponse | null;
  stats: SystemStats | null;
};

type VoiceChatPhase = "off" | "listening" | "thinking" | "speaking";
type LocalCaptureMode = "draft" | "conversation" | "barge";

type TranscriptionResponse = {
  ok: boolean;
  transcript: string;
  provider?: string;
};

type SpeechResponse = {
  ok: boolean;
  data_url: string;
  provider?: string;
};

// Quick-start prompts shown in the empty conversation state.
const SUGGESTED_PROMPTS = [
  "Summarise the files in this folder",
  "Find and fix a bug in the code",
  "Explain how the agent loop works",
  "Search the web for the latest news",
] as const;

// Icon per suggested prompt so the empty-state pills read at a glance.
const PROMPT_ICONS: Record<string, typeof FolderOpen> = {
  "Summarise the files in this folder": FolderOpen,
  "Find and fix a bug in the code": Wrench,
  "Explain how the agent loop works": Cpu,
  "Search the web for the latest news": Globe,
};

const SETTINGS_PAGES = [
  ["/sessions", "Sessions"],
  ["/files", "Files"],
  ["/models", "Models"],
  ["/logs", "Logs"],
  ["/cron", "Cron"],
  ["/skills", "Skills"],
  ["/plugins", "Plugins"],
  ["/mcp", "MCP"],
  ["/channels", "Channels"],
  ["/webhooks", "Webhooks"],
  ["/pairing", "Pairing"],
  ["/profiles", "Profiles"],
  ["/config", "Configuration"],
  ["/env", "Keys & Environment"],
  ["/system", "System"],
  ["/docs", "Documentation"],
] as const;

const EXPANDED_CONVERSATION_STYLE: CSSProperties = {
  position: "fixed",
  inset: "5.4rem 1.25rem 1.25rem",
  zIndex: 55,
  minHeight: 0,
  borderColor: "rgba(18, 233, 244, .55)",
  background: "rgba(2, 13, 24, .98)",
  boxShadow: "0 1.5rem 5rem rgba(0, 0, 0, .72), 0 0 2rem rgba(18, 185, 244, .12)",
};

function nowLabel() {
  return new Intl.DateTimeFormat(undefined, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date());
}

function payloadText(payload: unknown): string {
  if (typeof payload === "string") return payload;
  if (!payload || typeof payload !== "object") return "";
  const value = payload as Record<string, unknown>;
  for (const key of ["text", "message", "content", "preview", "detail", "chunk", "line", "command"]) {
    if (typeof value[key] === "string") return value[key] as string;
  }
  return "";
}

function payloadRecord(payload: unknown): Record<string, unknown> {
  return payload && typeof payload === "object"
    ? (payload as Record<string, unknown>)
    : {};
}

function activityPreview(payload: unknown): string {
  const record = payloadRecord(payload);
  for (const key of ["inline_diff", "result_text", "output", "result", "chunk", "line", "command", "args_text", "context", "goal", "summary", "tool_preview", "text"]) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim().slice(0, 1_600);
    if (value && typeof value === "object") {
      try { return JSON.stringify(value, null, 2).slice(0, 1_600); } catch { /* safe fallback below */ }
    }
  }
  return "Live activity is in progress.";
}

function activityKind(name: string): ActivityKind {
  const value = name.toLowerCase();
  if (value.includes("subagent") || value.includes("agent")) return "agent";
  if (value.includes("gateway") || value.includes("connection")) return "gateway";
  if (value.includes("search")) return "search";
  if (value.includes("video") || value.includes("audio") || value.includes("media")) return "media";
  if (value.includes("document") || value.includes("pdf") || value.includes("sheet") || value.includes("slide")) return "document";
  if (value.includes("app") || value.includes("window") || value.includes("codex") || value.includes("openclaw")) return "application";
  if (value.includes("browser") || value.includes("web")) return "browser";
  if (value.includes("terminal") || value.includes("shell") || value.includes("command")) return "terminal";
  if (value.includes("computer") || value.includes("screen") || value.includes("camera")) return "computer";
  if (value.includes("file") || value.includes("edit") || value.includes("write")) return "file";
  if (value.includes("skill")) return "skill";
  if (value.includes("plugin")) return "plugin";
  if (value.includes("mcp")) return "mcp";
  return "tool";
}

/** Human-facing window title for a pop kind. */
function nameLabel(kind: ReturnType<typeof kindFromLabel>): string {
  switch (kind) {
    case "terminal": return "Terminal";
    case "browser":
    case "websearch": return "Web search";
    case "screen":
    case "gui":
    case "cloud": return "Screen";
    case "app": return "App";
    case "media": return "Music player";
    case "memory": return "Memory";
    case "file":
    case "document": return "File";
    case "subagent": return "Subagent";
    case "mcp": return "MCP";
    case "plugin": return "Plugin";
    case "skill": return "Skill";
    case "gateway": return "Gateway";
    case "search": return "Search";
    case "error": return "Error";
    default: return "Activity";
  }
}

/** Read a 0-100 progress value from an event payload, when present. */
function readProgress(payload: Record<string, unknown>): number | undefined {
  for (const key of ["progress", "percent", "pct", "done"]) {
    const value = payload[key];
    if (typeof value === "number" && Number.isFinite(value)) {
      return Math.max(0, Math.min(100, value));
    }
  }
  return undefined;
}

function workspaceIcon(path: string) {
  if (path === "/sessions") return MessageSquare;
  if (path === "/files") return FolderOpen;
  if (path === "/models") return Cpu;
  if (path === "/logs") return FileText;
  if (path === "/cron") return Clock3;
  if (path === "/skills") return Box;
  if (path === "/plugins") return Layers3;
  if (path === "/mcp") return Plug;
  if (path === "/channels") return Radio;
  if (path === "/webhooks") return Zap;
  if (path === "/pairing") return ShieldCheck;
  if (path === "/profiles") return Users;
  if (path === "/config") return Settings;
  if (path === "/env") return KeyRound;
  if (path === "/system") return Wrench;
  if (path === "/docs") return BookOpen;
  return Layers3;
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Could not read file"));
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read file"));
    };
    reader.readAsDataURL(file);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the microphone recording"));
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read the microphone recording"));
    };
    reader.readAsDataURL(blob);
  });
}

function preferredRecordingMimeType() {
  if (typeof MediaRecorder === "undefined") return "";
  return ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"]
    .find((candidate) => MediaRecorder.isTypeSupported(candidate)) ?? "";
}

function downsampleTo16k(buffer: Float32Array, inputRate: number): Int16Array {
  if (inputRate === 16000) {
    const out = new Int16Array(buffer.length);
    for (let i = 0; i < buffer.length; i++) out[i] = Math.max(-1, Math.min(1, buffer[i])) * 0x7fff;
    return out;
  }
  const ratio = inputRate / 16000;
  const newLen = Math.round(buffer.length / ratio);
  const result = new Int16Array(newLen);
  for (let i = 0; i < newLen; i++) {
    const idx = i * ratio;
    const idx0 = Math.floor(idx);
    const idx1 = Math.min(idx0 + 1, buffer.length - 1);
    const frac = idx - idx0;
    const sample = buffer[idx0] * (1 - frac) + buffer[idx1] * frac;
    result[i] = Math.max(-1, Math.min(1, sample)) * 0x7fff;
  }
  return result;
}

function int16ToBase64(int16: Int16Array): string {
  const bytes = new Uint8Array(int16.buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function toneForConnection(state: ConnectionState) {
  return state === "open" ? "online" : state === "connecting" ? "connecting" : "offline";
}

export default function ShivaHudPage() {
  const { t } = useI18n();
  const { manifests } = usePlugins();
  const [conversationExpanded, setConversationExpanded] = useState(false);
  const [messages, setMessages] = useState<HudMessage[]>([]);
  const [draft, setDraft] = useState("");
  // Sent-message history for Up/Down recall in the composer (shell-style).
  // `historyIndexRef` points at the entry currently shown; null means the
  // composer is on a fresh line. The draft in progress is saved before the
  // first recall so ArrowDown can return to it.
  const commandHistoryRef = useRef<string[]>([]);
  const historyIndexRef = useRef<number | null>(null);
  const historyDraftRef = useRef("");
  // True while a history recall is populating the draft, so the onChange below
  // knows not to cancel navigation for programmatic edits.
  const applyingHistoryRef = useRef(false);
  const [connection, setConnection] = useState<ConnectionState>("connecting");
  const [sessionId, setSessionId] = useState<string | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const [streamingText, setStreamingText] = useState("");
  const streamingTextRef = useRef("");
  const [isThinking, setIsThinking] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [speakerEnabled, setSpeakerEnabled] = useState(false);
  const speakerEnabledRef = useRef(false);
  const [voiceChatPhase, setVoiceChatPhase] = useState<VoiceChatPhase>("off");
  const voiceChatActiveRef = useRef(false);
  const voiceChatAwaitingResponseRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const microphoneStreamRef = useRef<MediaStream | null>(null);
  const microphoneContextRef = useRef<AudioContext | null>(null);
  const microphoneTimerRef = useRef<number | null>(null);
  const captureDiscardRef = useRef(false);
  const playbackRef = useRef<HTMLAudioElement | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const stopLocalCaptureRef = useRef<(discard?: boolean) => void>(() => undefined);
  const beginLocalCaptureRef = useRef<(mode: LocalCaptureMode) => void>(() => undefined);
  const speakTextRef = useRef<(text: string, onFinished?: () => void) => void>(() => undefined);
  const resumeVoiceChatRef = useRef<() => void>(() => undefined);
  // Realtime STT streaming (tiny whisper partials <450ms)
  const realtimeWsRef = useRef<WebSocket | null>(null);
  const realtimeProcessorRef = useRef<ScriptProcessorNode | null>(null);
  const realtimePcmRef = useRef<string>("");
  const [error, setError] = useState<string | null>(null);
  const [activities, setActivities] = useState<HudActivity[]>([]);
  const [expandedActivityId, setExpandedActivityId] = useState<string | null>(null);
  const [fullScreenActivityId, setFullScreenActivityId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [workspacePage, setWorkspacePage] = useState<ShivaWorkspacePage | null>(null);
  const [settingsAction, setSettingsAction] = useState<"restart" | "update" | null>(null);
  // Active model/provider shown in the conversation header, from config.
  const [modelName, setModelName] = useState<string | null>(null);
  const [providerName, setProviderName] = useState<string | null>(null);
  const settingsModalRef = useModalBehavior({ open: settingsOpen, onClose: () => setSettingsOpen(false) });
  const activityOrderRef = useRef(0);
  const activityTimers = useRef(new Map<string, number>());
  const gatewayRef = useRef<ShivaHudGateway | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
  const messageIdRef = useRef(0);
  const nextMessageId = useCallback((): string => `msg-${++messageIdRef.current}`, []);
  // Track whether the user is pinned to the bottom of the thread so streaming
  // only auto-follows while pinned; otherwise we surface a "new messages" pill.
  const [pinnedToBottom, setPinnedToBottom] = useState(true);
  const pinnedRef = useRef(true);
  const [showNewMessages, setShowNewMessages] = useState(false);
  const thinkingTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const slashPopoverRef = useRef<SlashPopoverHandle | null>(null);
  const [system, setSystem] = useState<SystemSnapshot>({
    status: null,
    stats: null,
  });

  // --- Pop layer state -----------------------------------------------------
  // The existing `.shiva-live-surface` cards become live-preview pop windows.
  // Every pop starts TEMPORARY; pinning (user or Shiva) promotes it to
  // PERMANENT and persists it. Timer pops auto-dismiss after ttlMs.
  const [pops, setPops] = useState<HudPop[]>([]);
  const popTimers = useRef(new Map<string, number>());
  const pinnedPopsRef = useRef<Set<string>>(new Set());
  // Persist permanent pops across sessions ("saved in the web UI").
  const PINNED_POPS_KEY = "shiva-hud-pinned-pops";
  useEffect(() => {
    try {
      const raw = localStorage.getItem(PINNED_POPS_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as HudPop[];
      if (Array.isArray(saved)) {
        setPops((current) => {
          const existing = new Set(current.map((p) => p.id));
          const restored = saved
            .filter((p) => p.lifetime === "permanent" && !existing.has(p.id))
            .map((p) => ({ ...p, id: createPopId(), createdAt: Date.now() }));
          if (!restored.length) return current;
          restored.forEach((p) => pinnedPopsRef.current.add(p.id));
          return current.concat(restored).slice(-6).sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
        });
      }
    } catch { /* ignore corrupt storage */ }
  }, []);
  useEffect(() => {
    try {
      const permanent = pops.filter((p) => p.lifetime === "permanent");
      localStorage.setItem(PINNED_POPS_KEY, JSON.stringify(permanent));
    } catch { /* storage may be unavailable */ }
  }, [pops]);

  const dismissPop = useCallback((id: string) => {
    const timer = popTimers.current.get(id);
    if (timer) window.clearTimeout(timer);
    popTimers.current.delete(id);
    pinnedPopsRef.current.delete(id);
    setPops((current) => current.filter((p) => p.id !== id));
  }, []);

  const promotePop = useCallback((id: string) => {
    const timer = popTimers.current.get(id);
    if (timer) window.clearTimeout(timer);
    popTimers.current.delete(id);
    pinnedPopsRef.current.add(id);
    setPops((current) => current.map((p) => (p.id === id ? { ...p, lifetime: "permanent" as PopLifetime } : p)));
  }, []);

  // Open a pop's full detail in the existing live-activity detail dialog.
  const [expandedPopId, setExpandedPopId] = useState<string | null>(null);
  const expandedPop = pops.find((p) => p.id === expandedPopId) ?? null;

  // Schedule auto-dismiss for a temp/timer pop; permanent pops never dismiss.
  const schedulePopDismiss = useCallback((pop: HudPop) => {
    if (pop.lifetime === "permanent") return;
    const ttl = pop.ttlMs ?? (pop.tone === "error" ? 12_000 : 7_000);
    const existing = popTimers.current.get(pop.id);
    if (existing) window.clearTimeout(existing);
    const timer = window.setTimeout(() => dismissPop(pop.id), ttl);
    popTimers.current.set(pop.id, timer);
  }, [dismissPop]);

  const addPop = useCallback((pop: Omit<HudPop, "id" | "createdAt" | "priority"> & { lifetime?: PopLifetime }) => {
    const lifetime: PopLifetime = pop.lifetime ?? (pinnedPopsRef.current.has(pop.title) ? "permanent" : "temp");
    const full: HudPop = {
      ...pop,
      id: createPopId(),
      lifetime,
      createdAt: Date.now(),
      priority: pop.priority ?? 0,
    };
    setPops((current) => {
      const next = current.filter((p) => p.id !== full.id).concat([full]).slice(-6);
      return next.sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));
    });
    schedulePopDismiss(full);
  }, [schedulePopDismiss]);

  useEffect(() => {
    return () => {
      for (const timer of popTimers.current.values()) window.clearTimeout(timer);
      popTimers.current.clear();
    };
  }, []);

  useEffect(() => {
    speakerEnabledRef.current = speakerEnabled;
  }, [speakerEnabled]);

  useEffect(() => {
    if (!conversationExpanded) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // Don't collapse the conversation when Escape was meant for the
      // slash-command popover (which consumes and stops propagation).
      if (event.key === "Escape" && slashPopoverRef.current?.getVisible()) return;
      if (event.key === "Escape") setConversationExpanded(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [conversationExpanded]);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      void Promise.allSettled([api.getStatus(), api.getSystemStats()]).then((results) => {
        if (cancelled) return;
        const stats = results[1].status === "fulfilled" ? results[1].value : null;
        setSystem({
          status: results[0].status === "fulfilled" ? results[0].value : null,
          stats,
        });
      });
    };
    load();
    const timer = window.setInterval(load, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  // Fetch the active model/provider once so the header can show what's in use.
  useEffect(() => {
    let cancelled = false;
    void api.getConfig().then((cfg) => {
      if (cancelled) return;
      const model = cfg?.model;
      if (typeof model === "string" && model) {
        setModelName(model);
      } else if (model && typeof model === "object") {
        const m = model as { provider?: unknown; name?: unknown; model?: unknown };
        const name = typeof m.name === "string" && m.name ? m.name
          : typeof m.model === "string" && m.model ? m.model : null;
        if (name) setModelName(name);
        if (typeof m.provider === "string" && m.provider) setProviderName(m.provider);
      }
      const p = (cfg as { provider?: unknown })?.provider;
      if (typeof p === "string" && p) setProviderName(p);
    }).catch(() => { /* model is optional */ });
    return () => { cancelled = true; };
  }, []);

  const removeActivity = useCallback((id: string) => {
    const timer = activityTimers.current.get(id);
    if (timer) window.clearTimeout(timer);
    activityTimers.current.delete(id);
    setActivities((current) => current.filter((item) => item.id !== id));
    setExpandedActivityId((current) => current === id ? null : current);
    setFullScreenActivityId((current) => current === id ? null : current);
  }, []);

  const finishActivitySoon = useCallback((id: string, delay = 1800) => {
    const existing = activityTimers.current.get(id);
    if (existing) window.clearTimeout(existing);
    const timer = window.setTimeout(() => removeActivity(id), delay);
    activityTimers.current.set(id, timer);
  }, [removeActivity]);

  // A per-turn watchdog so "SHIVA IS WORKING" / the STOP state can never wedge
  // if a generation terminates without message.complete or an error event.
  const clearThinking = useCallback(() => {
    if (thinkingTimerRef.current !== null) {
      window.clearTimeout(thinkingTimerRef.current);
      thinkingTimerRef.current = null;
    }
  }, []);
  const startThinkingWatchdog = useCallback(() => {
    clearThinking();
    thinkingTimerRef.current = window.setTimeout(() => {
      if (streamingTextRef.current) streamingTextRef.current = "";
      setStreamingText("");
      setIsThinking(false);
      thinkingTimerRef.current = null;
    }, 180_000);
  }, [clearThinking]);

  const surfaceActivity = useCallback((event: HudEvent) => {
    const payload = payloadRecord(event.payload);
    const name = String(payload.name ?? payload.tool_name ?? payload.tool ?? payload.kind ?? event.type.replaceAll(".", " "));
    // A source that does not expose an activity ID still receives one stable
    // surface. This keeps a browser/system feed live rather than creating a
    // new card for every progress event. Event producers with an ID remain
    // fully parallel and independently layered.
    const toolId = String(payload.tool_id ?? payload.process_id ?? payload.subagent_id ?? payload.task_id ?? payload.id ?? `${event.type}:${name}`);
    const detail = payloadText(event.payload) || String(payload.summary ?? payload.context ?? payload.goal ?? "Working through the current request");
    const kind = event.type === "status.update" ? "system" : activityKind(`${event.type} ${name}`);
    const done = /(?:complete|close|finished)$/.test(event.type) || event.type === "gateway.ready";
    const failed = event.type === "error" || String(payload.status ?? "").toLowerCase() === "failed";
    const preview = activityPreview(event.payload);
    setActivities((current) => {
      const found = current.find((item) => item.id === toolId);
      if (found) {
        return current.map((item) => item.id === toolId
          ? { ...item, kind, label: name, detail, preview, progress: done ? 100 : item.progress, done, failed, order: ++activityOrderRef.current }
          : item);
      }
      return [...current, { id: toolId, kind, label: name, detail, preview, progress: done ? 100 : undefined, done, failed, order: ++activityOrderRef.current }].slice(-12);
    });
    if (done || failed) finishActivitySoon(toolId, failed ? 7_000 : 3_500);
    else if (event.type === "status.update") finishActivitySoon(toolId, 5_000);

    // Surface a real-time live pop window for this activity. Whatever the
    // gateway carries (terminal output, browser progress, player info, …) is
    // shown — nothing fake. Pops never overlap the conversation column.
    const popKind = kindFromLabel(name, event.type);
    const donePop = done || failed;
    // Prefer the actual activity name (e.g. "Read file.txt") over the generic
    // kind label, and show the real preview when present — only fall back to
    // the descriptive detail line when the event carried no live text.
    const popTitle = name?.trim() ? name.trim() : nameLabel(popKind);
    const popBody = preview !== "Live activity is in progress." && preview
      ? preview
      : detail;
    addPop({
      kind: popKind,
      tone: failed ? "error" : toneForKind(popKind),
      title: popTitle,
      body: popBody,
      progress: donePop ? 100 : readProgress(payload),
      lifetime: "temp",
      priority: failed ? 100 : 50,
      requested: Boolean(payload.requested),
      detail: detail,
    });
  }, [addPop, finishActivitySoon]);

  // A pop.* / surface.pop event lets Shiva create a fully custom, interactive
  // pop — carrys its own title/body/kind/actions and renders as a real widget.
  const surfaceCustomPop = useCallback((event: HudEvent) => {
    const payload = payloadRecord(event.payload);
    const kindStr = String(payload.kind ?? payload.type ?? "tool");
    const popKind = kindFromLabel(kindStr, event.type);
    const title = String(payload.title ?? payload.name ?? payload.label ?? nameLabel(popKind));
    const body = payloadText(event.payload)
      || String(payload.body ?? payload.text ?? payload.message ?? "Custom pop")
      || "Custom pop";
    const rawActions = Array.isArray(payload.actions) ? payload.actions : [];
    const actions: HudPopAction[] = rawActions
      .filter((a): a is Record<string, unknown> => !!a && typeof a === "object")
      .map((a) => ({
        id: String(a.id ?? a.action ?? "action"),
        label: String(a.label ?? a.action ?? "Go"),
        action: String(a.action ?? a.id ?? "confirm"),
        tone: (a.tone as HudPopAction["tone"]) ?? undefined,
        icon: typeof a.icon === "string" ? a.icon : undefined,
      }));
    const meta = Array.isArray(payload.meta)
      ? payload.meta.filter((m): m is { label: string; value: string } =>
          !!m && typeof m === "object" && typeof (m as Record<string, unknown>).label === "string")
          .map((m) => ({ label: String((m as Record<string, unknown>).label), value: String((m as Record<string, unknown>).value ?? "") }))
      : undefined;
    const lifetime = payload.lifetime === "permanent" || payload.lifetime === "timer"
      ? payload.lifetime
      : "temp";
    const priority = typeof payload.priority === "number" ? payload.priority : 60;
    // "remember" / persist flag → keep it saved so the same pop returns later.
    const ttlMs = typeof payload.ttl === "number" ? payload.ttl * 1000
      : typeof payload.ttl_ms === "number" ? payload.ttl_ms : undefined;
    setPops((current) => {
      const next = current.concat([{
        id: createPopId(),
        kind: popKind,
        tone: payload.tone === "error" ? "error" : payload.tone === "success" ? "success" : toneForKind(popKind),
        title,
        body: body.length > 0 ? body : "Custom pop",
        bodyRows: Array.isArray(payload.rows) ? (payload.rows as string[]).filter((r): r is string => typeof r === "string") : undefined,
        meta,
        previewUrl: typeof payload.preview_url === "string" ? payload.preview_url
          : typeof payload.image === "string" ? payload.image
          : typeof payload.screenshot === "string" ? payload.screenshot : undefined,
        progress: typeof payload.progress === "number" ? payload.progress : undefined,
        lifetime: lifetime as PopLifetime,
        ttlMs,
        createdAt: Date.now(),
        priority,
        requested: true,
        detail: String(payload.detail ?? body),
        actions: actions.length ? actions : undefined,
        running: Boolean(payload.running),
        playing: Boolean(payload.playing),
        trackIndex: typeof payload.track_index === "number" ? payload.track_index : undefined,
      }]).slice(-6).sort((a, b) => a.priority - b.priority);
      return next;
    });
  }, []);

  useEffect(() => {
    const gateway = new ShivaHudGateway();
    gatewayRef.current = gateway;
    const timers = activityTimers.current;
    let cancelled = false;
    const offState = gateway.onState(({ state, lastError }) => {
      setConnection(state);
      if (state !== "open") {
        sessionIdRef.current = null;
        setSessionId(null);
        setIsThinking(false);
      }
      if (lastError) setError(lastError);
    });
    const offAny = gateway.onAny((event) => {
      if (cancelled) return;
      if (event.sessionId && sessionIdRef.current && event.sessionId !== sessionIdRef.current) return;
      switch (event.type) {
        case "message.start":
          setIsThinking(true);
          setPinnedToBottom(true);
          pinnedRef.current = true;
          startThinkingWatchdog();
          streamingTextRef.current = "";
          setStreamingText("");
          break;
        case "message.delta": {
          const delta = payloadText(event.payload);
          if (!delta) break;
          streamingTextRef.current += delta;
          setStreamingText(streamingTextRef.current);
          setIsThinking(true);
          break;
        }
        case "message.interim":
        case "thinking.delta":
        case "reasoning.delta":
          setIsThinking(true);
          break;
        case "message.complete": {
          const finalText = (payloadText(event.payload) || streamingTextRef.current).trim();
          const isVoiceChatReply = voiceChatAwaitingResponseRef.current;
          voiceChatAwaitingResponseRef.current = false;
          if (finalText) {
            setMessages((current) => [...current, {
              id: nextMessageId(),
              role: "assistant",
              text: finalText,
              time: nowLabel(),
            }]);
          }
          streamingTextRef.current = "";
          setStreamingText("");
          setIsThinking(false);
          clearThinking();
          if (finalText && (speakerEnabledRef.current || isVoiceChatReply)) {
            if (isVoiceChatReply && voiceChatActiveRef.current) setVoiceChatPhase("speaking");
            speakTextRef.current(finalText, () => {
              if (voiceChatActiveRef.current) resumeVoiceChatRef.current();
            });
          } else if (isVoiceChatReply && voiceChatActiveRef.current) {
            resumeVoiceChatRef.current();
          }
          break;
        }
        case "tool.start":
        case "tool.generating":
        case "tool.progress":
        case "tool.complete":
        case "status.update":
        case "agent.terminal.output":
        case "terminal.close":
        case "browser.progress":
        case "subagent.start":
        case "subagent.thinking":
        case "subagent.tool":
        case "subagent.complete":
        case "approval.request":
        case "background.complete":
        case "voice.status":
        case "voice.transcript":
        case "voice.interrupted":
        case "preview.restart.progress":
        case "moa.reference":
        case "moa.aggregating":
        case "moa.progress":
        case "moa.phase":
          surfaceActivity(event);
          break;
        case "error":
          surfaceActivity(event);
          setError(payloadText(event.payload) || "Shiva reported an error");
          setIsThinking(false);
          clearThinking();
          break;
        default:
          // Shiva can push its own fully-formed custom pop via a pop.* /
          // surface.pop event. This is the "Shiva creates a custom pop" path:
          // the payload carries the title/body/kind/actions, which the HUD
          // renders as a live, interactive pop window.
          if (/^(?:pop|surface\.pop)\./.test(event.type)) {
            surfaceCustomPop(event);
            break;
          }
          // The gateway accepts future namespaced producers (plugin.*, mcp.*,
          // app.*, artifact.*, surface.*, skill.* and gateway.*). They all
          // receive the same safe, generic live surface without needing a UI
          // release for every new tool or integration.
          if (/^(?:app|artifact|media|surface|plugin|skill|mcp|gateway)\./.test(event.type)) {
            surfaceActivity(event);
          }
          break;
      }
    });

    void gateway.connect()
      .then(() => gateway.createSession({ cols: 140 }))
      .then((response) => {
        if (cancelled) return;
        sessionIdRef.current = response.sessionId;
        setSessionId(response.sessionId);
      })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Could not connect to Shiva");
      });

    return () => {
      cancelled = true;
      offState();
      offAny();
      for (const timer of timers.values()) window.clearTimeout(timer);
      timers.clear();
      stopLocalCaptureRef.current(true);
      ttsAbortRef.current?.abort();
      playbackRef.current?.pause();
      playbackRef.current = null;
      gateway.dispose();
      gatewayRef.current = null;
    };
  }, [surfaceActivity, surfaceCustomPop]);

  // Smart scroll: only auto-follow while the user is pinned to the bottom.
  // If they scroll up to read history (mouse wheel, arrow keys, touch), stop
  // following and surface a "new messages" pill instead of yanking them down
  // mid-stream. Arrow-key scrolling works because the history is focusable.
  const handleHistoryScroll = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const atBottom = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
    pinnedRef.current = atBottom;
    setPinnedToBottom(atBottom);
    if (atBottom) setShowNewMessages(false);
  }, []);

  // Keyboard scrolling for the message list. The history has tabIndex=0 so it
  // can receive focus; arrow keys scroll it and update the pinned state, so
  // the list follows when you reach the bottom and stops when you move up.
  const handleHistoryKeys = useCallback((event: ReactKeyboardEvent<HTMLDivElement>) => {
    const element = scrollRef.current;
    if (!element) return;
    if (event.key === "ArrowDown" && event.shiftKey) {
      event.preventDefault();
      element.scrollBy({ top: element.clientHeight * 0.9, behavior: "smooth" });
      return;
    }
    if (event.key === "ArrowUp" && event.shiftKey) {
      event.preventDefault();
      element.scrollBy({ top: -element.clientHeight * 0.9, behavior: "smooth" });
      return;
    }
    if (event.key === "PageDown") {
      event.preventDefault();
      element.scrollBy({ top: element.clientHeight, behavior: "smooth" });
      return;
    }
    if (event.key === "PageUp") {
      event.preventDefault();
      element.scrollBy({ top: -element.clientHeight, behavior: "smooth" });
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      element.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
      pinnedRef.current = true;
      setPinnedToBottom(true);
      setShowNewMessages(false);
    }
  }, []);

  // Re-follow when the user explicitly sends or when new content arrives while
  // pinned. Smoothly animate the jump so keyboard scrolling feels continuous.
  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const wasPinned = pinnedRef.current;
    if (wasPinned) {
      element.scrollTop = element.scrollHeight;
      setShowNewMessages(false);
    } else if (messages.length > 0 || streamingText) {
      // New content arrived while reading history — offer a jump down.
      setShowNewMessages(true);
    }
  }, [messages, streamingText]);
  useEffect(() => {
    const element = scrollRef.current;
    if (element) element.scrollTop = element.scrollHeight;
    pinnedRef.current = true;
    setPinnedToBottom(true);
  }, [conversationExpanded]);

  const submitAgentTurn = useCallback(async (
    text: string,
    gateway: ShivaHudGateway,
    sid: string,
    fromVoiceChat = false,
  ) => {
    setMessages((current) => [...current, { id: nextMessageId(), role: "user", text, time: nowLabel() }]);
    setError(null);
    setIsThinking(true);
    setPinnedToBottom(true);
    pinnedRef.current = true;
    startThinkingWatchdog();

    // Shiva-side "pop" cues driven by real user intent:
    //  - a time/date question → temporary TIMER pop with the live time
    //  - a greeting / identity / "remember this" → permanent MEMORY pop
    if (isTimeQuestion(text)) {
      addPop({
        kind: "system",
        tone: "success",
        title: "Time",
        body: `Local time: ${formatNowWithSeconds()}`,
        lifetime: "timer",
        ttlMs: 8_000,
        priority: 40,
      });
    }
    if (shouldAutoPin(text)) {
      addPop({
        kind: "memory",
        tone: "mem",
        title: "Remembered",
        body: text.trim(),
        lifetime: "permanent",
        priority: 80,
      });
    }

    if (fromVoiceChat) {
      voiceChatAwaitingResponseRef.current = true;
      setVoiceChatPhase("thinking");
    }
    try {
      await gateway.submitPrompt(text, sid);
      return true;
    } catch (reason: unknown) {
      clearThinking();
      setIsThinking(false);
      if (fromVoiceChat) {
        voiceChatAwaitingResponseRef.current = false;
        setVoiceChatPhase("off");
        voiceChatActiveRef.current = false;
      }
      setError(reason instanceof Error ? reason.message : "Message could not be sent");
      return false;
    }
  }, [addPop, clearThinking, nextMessageId, startThinkingWatchdog]);

  // Copy any text to the clipboard with transient "Copied" feedback.
  const copyText = useCallback(async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback for older browsers / non-secure contexts.
      try {
        const el = document.createElement("textarea");
        el.value = text;
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        document.execCommand("copy");
        document.body.removeChild(el);
        return true;
      } catch {
        return false;
      }
    }
  }, []);

  // ---- Interactive pop actions --------------------------------------------
  // Built-in behaviors are handled here; unknown custom ids are treated as a
  // "pin / act" trigger so a pop button always does something sensible.
  const handlePopAction = useCallback((id: string, action: HudPopAction) => {
    const pop = pops.find((p) => p.id === id);
    if (!pop) return;

    switch (action.action) {
      case "start":
        setPops((cur) => cur.map((p) => p.id === id ? { ...p, running: true, ttlMs: p.ttlMs ?? 60_000 } : p));
        break;
      case "pause":
        setPops((cur) => cur.map((p) => p.id === id ? { ...p, running: false } : p));
        break;
      case "reset":
        setPops((cur) => cur.map((p) => p.id === id ? { ...p, running: false, ttlMs: p.ttlMs ?? 60_000, progress: undefined } : p));
        break;
      case "confirm": {
        if (pop.kind === "memory") {
          // Confirmed → save permanently and surface feedback.
          setPops((cur) => cur.map((p) => p.id === id ? { ...p, lifetime: "permanent", running: false, tone: "success" } : p));
        } else {
          setPops((cur) => cur.map((p) => p.id === id ? { ...p, tone: "success", running: false } : p));
        }
        break;
      }
      case "copy":
        void copyText(pop.body);
        break;
      case "dismiss":
        dismissPop(id);
        break;
      case "add-reminder": {
        if (composerInputRef.current) composerInputRef.current.focus();
        setDraft((cur) => cur || "Remind me ");
        break;
      }
      case "play":
        setPops((cur) => cur.map((p) => p.id === id ? { ...p, playing: true } : p));
        break;
      case "pause-media": {
        setPops((cur) => cur.map((p) => p.id === id ? { ...p, playing: false } : p));
        break;
      }
      case "next": {
        setPops((cur) => cur.map((p) => p.id === id ? { ...p, trackIndex: (p.trackIndex ?? 0) + 1, playing: true } : p));
        break;
      }
      case "prev": {
        setPops((cur) => cur.map((p) => p.id === id ? { ...p, trackIndex: Math.max(0, (p.trackIndex ?? 0) - 1), playing: true } : p));
        break;
      }
      default:
        // Custom action id → treat as "act": make the pop permanent so it sticks.
        setPops((cur) => cur.map((p) => p.id === id ? { ...p, lifetime: "permanent" } : p));
        break;
    }
  }, [pops, copyText, dismissPop, setDraft]);

  // Create a demo custom pop (music player / timer / confirm) to showcase the
  // interactive controls. Mirrors the shape Shiva sends via a pop.* event.
  const createDemoPop = useCallback((which: string) => {
    if (which === "timer") {
      addPop({
        kind: "system",
        tone: "info",
        title: "Timer",
        body: "00:00 — 60s",
        meta: [{ label: "Status", value: "Ready" }],
        lifetime: "timer",
        running: false,
        progress: 0,
        priority: 60,
        actions: [
          { id: "start", label: "Start", action: "start", tone: "primary" },
          { id: "pause", label: "Pause", action: "pause" },
          { id: "reset", label: "Reset", action: "reset" },
        ],
      });
      return;
    }
    if (which === "confirm") {
      addPop({
        kind: "memory",
        tone: "mem",
        title: "Save this?",
        body: "Remember 'shiva' as your working profile?",
        lifetime: "temp",
        priority: 80,
        actions: [
          { id: "yes", label: "Remember it", action: "confirm", tone: "success" },
          { id: "no", label: "No", action: "dismiss", tone: "danger" },
        ],
      });
      return;
    }
    // default: music player
    addPop({
      kind: "media",
      tone: "media",
      title: "Music player",
      body: "Now playing · Track 1",
      meta: [
        { label: "Track", value: "1 / 3" },
        { label: "Status", value: "Paused" },
      ],
      lifetime: "temp",
      playing: false,
      trackIndex: 0,
      priority: 60,
      actions: [
        { id: "prev", label: "Prev", action: "prev" },
        { id: "play", label: "Play", action: "play", tone: "primary" },
        { id: "pause", label: "Pause", action: "pause-media" },
        { id: "next", label: "Next", action: "next" },
      ],
    });
  }, [addPop]);

  const submitText = useCallback(async (rawText: string, fromVoiceChat = false) => {
    const text = rawText.trim();
    const gateway = gatewayRef.current;
    const sid = sessionIdRef.current;
    if (!text || !gateway || !sid || connection !== "open") {
      if (!sid) setError("Shiva is still connecting to the gateway.");
      else if (connection !== "open") setError("The Shiva gateway is not connected.");
      return false;
    }
    // Slash commands run through the command pipeline (autocomplete,
    // dispatch, /model, /help, …) rather than being sent to the agent as an
    // ordinary user turn. Command output renders as a system message. The
    // `send` callback routes any generated message to the agent path above.
    if (text.startsWith("/")) {
      setError(null);
      // /pin <text> → permanent pop; /unpin <text> → remove a pinned pop.
      if (text.startsWith("/pin ")) {
        const pinned = text.slice(5).trim();
        if (pinned) {
          addPop({
            kind: "memory",
            tone: "mem",
            title: "Pinned",
            body: pinned,
            lifetime: "permanent",
            priority: 80,
          });
          const sys = (t: string) => setMessages((current) => [...current, { id: nextMessageId(), role: "system", text: t, time: nowLabel() }]);
          sys(`Pinned: ${pinned}`);
          return true;
        }
      }
      if (text.startsWith("/unpin ")) {
        const unpinned = text.slice(7).trim();
        if (unpinned) {
          setPops((current) => current.filter((p) => !(p.lifetime === "permanent" && p.body.includes(unpinned))));
          const sys = (t: string) => setMessages((current) => [...current, { id: nextMessageId(), role: "system", text: t, time: nowLabel() }]);
          sys(`Unpinned: ${unpinned}`);
          return true;
        }
      }
      // /pop <music|timer|confirm> → create a live demo custom pop so the
      // interactive controls can be tried directly from the composer.
      if (text.startsWith("/pop ")) {
        const which = text.slice(5).trim().toLowerCase() || "music";
        createDemoPop(which);
        const sys = (t: string) => setMessages((current) => [...current, { id: nextMessageId(), role: "system", text: t, time: nowLabel() }]);
        sys(`Created a ${which} pop`);
        return true;
      }
      const sys = (t: string) => setMessages((current) => [...current, { id: nextMessageId(), role: "system", text: t, time: nowLabel() }]);
      try {
        const result = await executeSlash({
          command: text,
          sessionId: sid,
          gw: gateway,
          callbacks: { sys, send: (message) => { void submitAgentTurn(message, gateway, sid, false); } },
        });
        return result === "done" || result === "sent";
      } catch (reason: unknown) {
        setError(reason instanceof Error ? reason.message : "Slash command failed");
        return false;
      }
    }
    return submitAgentTurn(text, gateway, sid, fromVoiceChat);
  }, [addPop, connection, createDemoPop, nextMessageId, submitAgentTurn]);

  const sendMessage = useCallback(async () => {
    const sent = await submitText(draft);
    if (sent) {
      const trimmed = draft.trim();
      setDraft("");
      if (trimmed) {
        // Keep the last 100 sent messages for Up/Down recall, most-recent last.
        commandHistoryRef.current = [...commandHistoryRef.current, trimmed].slice(-100);
      }
      historyIndexRef.current = null;
      historyDraftRef.current = "";
      // Restore focus to the composer so subsequent keystrokes land in the box.
      requestAnimationFrame(() => composerInputRef.current?.focus());
    }
  }, [draft, submitText]);

  // Message-level actions.
  const retryLast = useCallback(() => {
    // Resend the last user turn. If there's no prior user message, fall back
    // to the current draft.
    const prior = [...messages].reverse().find((m) => m.role === "user");
    const promptText = prior?.text ?? draft.trim();
    if (!promptText) return;
    void submitAgentTurn(promptText, gatewayRef.current!, sessionIdRef.current!);
  }, [draft, messages, submitAgentTurn]);

  const regenerateLast = useCallback(() => {
    const lastUser = [...messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    void submitText(lastUser.text);
  }, [messages, submitText]);

  const pinMessage = useCallback((text: string) => {
    addPop({
      kind: "memory",
      tone: "mem",
      title: "Pinned",
      body: text.trim(),
      lifetime: "permanent",
      priority: 80,
    });
  }, [addPop]);

  const speakMessage = useCallback((text: string) => {
    speakTextRef.current(text);
  }, []);

  // Let the slash-command popover consume navigation keys (ArrowUp/Down,
  // Tab, Escape) while it is visible, so arrows don't move the caret and
  // Tab completes the command instead of leaving the field. When the popover
  // is not visible, Up/Down recall sent messages (shell history) and Enter
  // sends (Shift+Enter inserts a newline).
  const applyHistoryDraft = (next: string) => {
    applyingHistoryRef.current = true;
    setDraft(next);
    requestAnimationFrame(() => {
      applyingHistoryRef.current = false;
      const el = composerInputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(next.length, next.length);
      }
    });
  };

  const recallHistory = (direction: -1 | 1) => {
    const history = commandHistoryRef.current;
    if (!history.length) return;
    const current = historyIndexRef.current;

    // First recall: stash the in-progress draft so ArrowDown can restore it.
    if (current === null) {
      if (direction > 0) return;
      historyDraftRef.current = draft;
      historyIndexRef.current = history.length - 1;
    } else {
      const next = current + direction;
      if (next < 0) {
        historyIndexRef.current = 0;
      } else if (next >= history.length) {
        // Past the newest entry — return to the saved draft.
        historyIndexRef.current = null;
        applyHistoryDraft(historyDraftRef.current);
        return;
      } else {
        historyIndexRef.current = next;
      }
    }

    const idx = historyIndexRef.current;
    const recalled = idx === null ? "" : history[idx] ?? "";
    applyHistoryDraft(recalled);
  };

  const handleComposerChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const value = event.target.value;
    setDraft(value);
    if (!applyingHistoryRef.current) {
      // A manual edit exits history browsing; the next ArrowUp starts fresh.
      historyIndexRef.current = null;
    }
  };

  const handleComposerKeyDown = (event: ReactKeyboardEvent<HTMLTextAreaElement>) => {
    const consumed = slashPopoverRef.current?.handleKey(event) ?? false;
    if (consumed) {
      event.stopPropagation();
      return;
    }
    if (event.key === "ArrowUp") {
      const el = event.currentTarget;
      // Only treat a caret on the first line as history recall; otherwise let
      // the browser move the caret up through a multi-line draft.
      const lineStart = el.value.lastIndexOf("\n", el.selectionStart - 1) + 1;
      if (el.selectionStart === lineStart) {
        event.preventDefault();
        recallHistory(-1);
      }
      return;
    }
    if (event.key === "ArrowDown") {
      const el = event.currentTarget;
      const nextBreak = el.value.indexOf("\n", el.selectionEnd);
      const lineEnd = nextBreak === -1 ? el.value.length : nextBreak;
      if (el.selectionEnd === lineEnd) {
        event.preventDefault();
        recallHistory(1);
      }
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (isThinking) {
        stopTurn();
      } else if (!isListening) {
        void sendMessage();
      }
    }
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isThinking) {
      stopTurn();
      return;
    }
    void sendMessage();
  };

  const stopTurn = useCallback(() => {
    const gateway = gatewayRef.current;
    const sid = sessionIdRef.current;
    if (!gateway || !sid) return;
    void gateway.request("session.interrupt", { session_id: sid }).catch(() => undefined);
    clearThinking();
    setIsThinking(false);
    setStreamingText("");
    streamingTextRef.current = "";
  }, [clearThinking]);

  const stopLocalCapture = useCallback((discard = false) => {
    captureDiscardRef.current = discard;
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
  }, []);

  stopLocalCaptureRef.current = stopLocalCapture;

  const processLocalRecording = useCallback(async (blob: Blob, mode: LocalCaptureMode) => {
    if (!blob.size) {
      if (voiceChatActiveRef.current) resumeVoiceChatRef.current();
      return;
    }
    try {
      const dataUrl = await blobToDataUrl(blob);
      const result = await fetchJSON<TranscriptionResponse>("/api/audio/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data_url: dataUrl, mime_type: blob.type || "audio/webm" }),
      });
      const transcript = result.transcript.trim();
      if (!transcript) {
        if (voiceChatActiveRef.current) resumeVoiceChatRef.current();
        return;
      }
      if (mode === "draft") {
        setDraft((current) => `${current}${current ? " " : ""}${transcript}`);
        return;
      }
      await submitText(transcript, true);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "Whisper Tiny could not transcribe the recording");
      if (voiceChatActiveRef.current) resumeVoiceChatRef.current();
    }
  }, [submitText]);

  const beginLocalCapture = useCallback(async (mode: LocalCaptureMode) => {
    if (recorderRef.current || realtimeProcessorRef.current || typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setError("This browser cannot provide microphone audio to SHIVA.");
      }
      return;
    }
    // Realtime Tiny Whisper path for voice chat (conversation/barge) — streams PCM16 16k and shows partials <450ms
    if (mode !== "draft") {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const context = new AudioCtx();
        const source = context.createMediaStreamSource(stream);
        const processor = context.createScriptProcessor(4096, 1, 1);
        // The dashboard is auth-gated: hand-rolled ws:// URLs get 4401.
        // buildWsUrl appends the single-use ticket (or session token in
        // loopback) so the realtime STT channel authenticates like /api/ws.
        const wsUrl = await buildWsUrl("/api/audio/transcribe-stream");
        const ws = new WebSocket(wsUrl);
        realtimeWsRef.current = ws;
        realtimeProcessorRef.current = processor;
        microphoneStreamRef.current = stream;
        microphoneContextRef.current = context;
        let partialText = "";
        ws.onopen = () => setError(null);
        ws.onmessage = (ev) => {
          try {
            const data = JSON.parse(ev.data);
            if (data.type === "partial" && typeof data.text === "string") {
              partialText = data.text;
              realtimePcmRef.current = partialText;
              setDraft(partialText);
            } else if (data.type === "final" && typeof data.text === "string") {
              const final = data.text.trim();
              if (final) void submitText(final, true);
              else if (voiceChatActiveRef.current) resumeVoiceChatRef.current();
              partialText = "";
            }
          } catch { /* ignore */ }
        };
        ws.onerror = () => { /* silent fallback — realtime is optional, banner caused CORE OFFLINE confusion */ };
        ws.onclose = (ev) => {
          if (ev.code === 4401 || ev.code === 4403) setError("Voice realtime requires auth — using batch mode");
        };
        processor.onaudioprocess = (e) => {
          if (ws.readyState !== WebSocket.OPEN) return;
          const input = e.inputBuffer.getChannelData(0);
          const down = downsampleTo16k(input, context.sampleRate);
          if (!down.length) return;
          ws.send(JSON.stringify({ pcm16: int16ToBase64(down), sample_rate: 16000 }));
        };
        source.connect(processor);
        processor.connect(context.destination);
        // Also keep VAD for auto-stop + barge-in
        const analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        const samples = new Uint8Array(analyser.fftSize);
        const startedAt = Date.now();
        let speechDetected = false;
        let lastSpeechAt = startedAt;
        captureDiscardRef.current = false;
        setIsListening(true);
        setVoiceChatPhase("listening");
        setError(null);
        microphoneTimerRef.current = window.setInterval(() => {
          analyser.getByteTimeDomainData(samples);
          let sum = 0;
          for (const sample of samples) {
            const value = (sample - 128) / 128;
            sum += value * value;
          }
          const level = Math.sqrt(sum / samples.length);
          const now = Date.now();
          if (level > 0.018) {
            if (!speechDetected && mode === "barge") {
              playbackRef.current?.pause();
              playbackRef.current = null;
              stopTurn();
            }
            speechDetected = true;
            lastSpeechAt = now;
          }
          const maximumDuration = 18000;
          if ((speechDetected && now - lastSpeechAt > 900) || now - startedAt > maximumDuration) {
            // flush realtime
            try { ws.send(JSON.stringify({ flush: true })); } catch {}
            // cleanup after flush; ws final will trigger resume
            if (microphoneTimerRef.current !== null) window.clearInterval(microphoneTimerRef.current);
            microphoneTimerRef.current = null;
            processor.disconnect();
            source.disconnect();
            stream.getTracks().forEach((t) => t.stop());
            realtimeProcessorRef.current = null;
            realtimeWsRef.current = null;
            setIsListening(false);
          }
        }, 100);
        // Store cleanup for stopLocalCapture
        const origStop = stopLocalCaptureRef.current;
        stopLocalCaptureRef.current = (discard = false) => {
          captureDiscardRef.current = discard;
          if (discard) {
            try { ws.send(JSON.stringify({ reset: true })); } catch {}
            ws.close();
          } else {
            try { ws.send(JSON.stringify({ flush: true })); } catch {}
            // keep ws open for final, will close on final message
            setTimeout(() => { try { ws.close(); } catch {} }, 1200);
          }
          if (microphoneTimerRef.current !== null) window.clearInterval(microphoneTimerRef.current);
          microphoneTimerRef.current = null;
          try { processor.disconnect(); } catch {}
          try { source.disconnect(); } catch {}
          stream.getTracks().forEach((t) => t.stop());
          void context.close().catch(() => undefined);
          microphoneStreamRef.current = null;
          microphoneContextRef.current = null;
          realtimeProcessorRef.current = null;
          realtimeWsRef.current = null;
          setIsListening(false);
          if (discard) stopLocalCaptureRef.current = origStop;
        };
        return;
      } catch (reason: unknown) {
        setError(reason instanceof Error ? reason.message : "Microphone permission is required for realtime voice");
        if (voiceChatActiveRef.current) {
          voiceChatActiveRef.current = false;
          setVoiceChatPhase("off");
        }
        return;
      }
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      const mimeType = preferredRecordingMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks: BlobPart[] = [];
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      const startedAt = Date.now();
      let speechDetected = false;
      let lastSpeechAt = startedAt;

      captureDiscardRef.current = false;
      recorderRef.current = recorder;
      microphoneStreamRef.current = stream;
      microphoneContextRef.current = context;
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        if (microphoneTimerRef.current !== null) window.clearInterval(microphoneTimerRef.current);
        microphoneTimerRef.current = null;
        microphoneStreamRef.current?.getTracks().forEach((track) => track.stop());
        void microphoneContextRef.current?.close().catch(() => undefined);
        microphoneStreamRef.current = null;
        microphoneContextRef.current = null;
        recorderRef.current = null;
        setIsListening(false);
        const discard = captureDiscardRef.current;
        captureDiscardRef.current = false;
        if (!discard) void processLocalRecording(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }), mode);
      };
      recorder.start(250);
      setIsListening(true);
      if (mode !== "draft") setVoiceChatPhase("listening");
      setError(null);

      microphoneTimerRef.current = window.setInterval(() => {
        if (recorder.state === "inactive") return;
        analyser.getByteTimeDomainData(samples);
        let sum = 0;
        for (const sample of samples) {
          const value = (sample - 128) / 128;
          sum += value * value;
        }
        const level = Math.sqrt(sum / samples.length);
        const now = Date.now();
        if (level > 0.018) {
          if (!speechDetected && mode === "barge") {
            playbackRef.current?.pause();
            playbackRef.current = null;
            stopTurn();
          }
          speechDetected = true;
          lastSpeechAt = now;
        }
        const maximumDuration = mode === "draft" ? 90_000 : 18_000;
        if ((speechDetected && now - lastSpeechAt > 900) || now - startedAt > maximumDuration) recorder.stop();
      }, 100);
    } catch (reason: unknown) {
      setIsListening(false);
      setError(reason instanceof Error ? reason.message : "Microphone permission is required for local voice chat");
      if (voiceChatActiveRef.current) {
        voiceChatActiveRef.current = false;
        setVoiceChatPhase("off");
      }
    }
  }, [processLocalRecording, stopTurn]);

  beginLocalCaptureRef.current = (mode) => { void beginLocalCapture(mode); };

  const speakText = useCallback((text: string, onFinished?: () => void) => {
    ttsAbortRef.current?.abort();
    playbackRef.current?.pause();
    playbackRef.current = null;
    const controller = new AbortController();
    ttsAbortRef.current = controller;
    void fetchJSON<SpeechResponse>("/api/audio/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: controller.signal,
    }).then((result) => {
      if (controller.signal.aborted) return;
      const audio = new Audio(result.data_url);
      playbackRef.current = audio;
      audio.onplay = () => {
        if (voiceChatActiveRef.current) beginLocalCaptureRef.current("barge");
      };
      audio.onended = () => {
        if (playbackRef.current === audio) playbackRef.current = null;
        stopLocalCaptureRef.current(true);
        onFinished?.();
      };
      audio.onerror = () => {
        if (playbackRef.current === audio) playbackRef.current = null;
        stopLocalCaptureRef.current(true);
        onFinished?.();
      };
      void audio.play().catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : "Could not play KittenTTS audio");
        onFinished?.();
      });
    }).catch((reason: unknown) => {
      if (!controller.signal.aborted) {
        setError(reason instanceof Error ? reason.message : "KittenTTS could not generate speech");
        onFinished?.();
      }
    });
  }, []);

  speakTextRef.current = speakText;

  const stopVoiceChat = useCallback(() => {
    voiceChatActiveRef.current = false;
    voiceChatAwaitingResponseRef.current = false;
    stopLocalCapture(true);
    ttsAbortRef.current?.abort();
    playbackRef.current?.pause();
    playbackRef.current = null;
    setVoiceChatPhase("off");
  }, [stopLocalCapture]);

  const resumeVoiceChat = useCallback(() => {
    if (!voiceChatActiveRef.current || voiceChatAwaitingResponseRef.current || recorderRef.current) return;
    beginLocalCaptureRef.current("conversation");
  }, []);

  resumeVoiceChatRef.current = resumeVoiceChat;

  const toggleVoiceChat = useCallback(() => {
    if (voiceChatActiveRef.current) {
      stopVoiceChat();
      return;
    }
    if (!sessionIdRef.current || connection !== "open") {
      setError("Connect Shiva before starting Voice Chat.");
      return;
    }
    stopLocalCapture(true);
    voiceChatActiveRef.current = true;
    voiceChatAwaitingResponseRef.current = false;
    setError(null);
    resumeVoiceChat();
  }, [connection, resumeVoiceChat, stopLocalCapture, stopVoiceChat]);

  const toggleSpeaker = useCallback(() => {
    setSpeakerEnabled((current) => {
      const next = !current;
      speakerEnabledRef.current = next;
      if (!next) {
        ttsAbortRef.current?.abort();
        playbackRef.current?.pause();
        playbackRef.current = null;
      }
      return next;
    });
  }, []);

  const toggleListening = useCallback(() => {
    if (recorderRef.current) {
      stopLocalCapture();
      return;
    }
    beginLocalCaptureRef.current("draft");
  }, [stopLocalCapture]);

  const onFileSelected = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    const gateway = gatewayRef.current;
    const sid = sessionIdRef.current;
    if (!file || !gateway || !sid || connection !== "open") {
      if (file && connection !== "open") setError("The Shiva gateway is not connected.");
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      const method = file.type.startsWith("image/") ? "image.attach_bytes" : "file.attach";
      const params = file.type.startsWith("image/")
        ? { session_id: sid, content_base64: dataUrl, filename: file.name }
        : { session_id: sid, data_url: dataUrl, name: file.name };
      const result = await gateway.request<Record<string, unknown>>(method, params);
      const attachmentText = typeof result.text === "string"
        ? result.text
        : typeof result.ref_text === "string" ? result.ref_text : `[Attached: ${file.name}]`;
      setDraft((current) => `${current}${current ? " " : ""}${attachmentText}`);
      setError(null);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "Upload failed");
    }
  }, [connection]);

  const stats = system.stats;
  const status = system.status;
  const gatewayRunning = status?.gateway_running === true;
  // Fold the HUD's own websocket connection into the core state so the core
  // never claims "CORE ONLINE" while the composer/mic are actually disabled.
  const connected = connection === "open";
  const coreMode: ShivaCoreState = gatewayRunning && connected
    ? sessionId ? "online" : "ready"
    : "offline";
  // The standalone MIC button / composer reflect ONLY draft-capture, not
  // continuous Voice Chat. Voice Chat has its own active state in the header;
  // it must not light up the composer's mic/speaker buttons or flip the
  // placeholder/footer to "listening".
  const voiceChatActive = voiceChatPhase !== "off";
  const standaloneListening = isListening && !voiceChatActive;
  const expandedActivity = activities.find((activity) => activity.id === expandedActivityId) ?? null;
  const fullScreenActivity = activities.find((activity) => activity.id === fullScreenActivityId) ?? null;
  const workspacePages = useMemo<ShivaWorkspacePage[]>(() => {
    const standard = SETTINGS_PAGES.map(([path, label]) => ({ path, label }));
    const plugins = manifests
      .filter((manifest) => !manifest.tab.hidden)
      .map((manifest) => ({ path: manifest.tab.override ?? manifest.tab.path, label: manifest.label }));
    return [...standard, ...plugins].filter((page, index, pages) => page.path !== "/chat" && pages.findIndex((entry) => entry.path === page.path) === index);
  }, [manifests]);
  const pluginWorkspacePages = workspacePages.filter((page) => !SETTINGS_PAGES.some(([path]) => path === page.path));
  const runSettingsAction = useCallback(async (action: "restart" | "update") => {
    setSettingsAction(action);
    try {
      if (action === "restart") await api.restartGateway();
      else await api.updateShiva();
      setError(null);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : `Could not ${action} SHIVA.`);
    } finally {
      setSettingsAction(null);
    }
  }, []);

  return (
    <div className="shiva-hud" data-connection={toneForConnection(connection)} data-core={gatewayRunning ? "online" : "offline"} data-processing={isThinking} data-workspace-open={Boolean(workspacePage)}>
      <main className="shiva-hud__body">
        {!workspacePage ? <section className="shiva-hud__core-stage" aria-label="Shiva Core">
          <ShivaCore
            activeSessions={status?.active_sessions ?? 0}
            cpuLoad={typeof stats?.cpu_percent === "number" ? stats.cpu_percent : null}
            processing={isThinking}
            state={coreMode}
          />
        </section> : <section className="shiva-hud__workspace" aria-label={`${workspacePage.label} workspace`}>
          <header><div><span>SHIVA WORKSPACE</span><h2>{workspacePage.label}</h2></div><button type="button" onClick={() => setWorkspacePage(null)}>RETURN TO CORE</button></header>
          <iframe src={`${workspacePage.path}${workspacePage.path.includes("?") ? "&" : "?"}shiva_surface=1`} title={`${workspacePage.label} in Shiva workspace`} />
        </section>}

        <HudPops
          pops={pops}
          onAction={handlePopAction}
        />

        {!workspacePage && <section className={`shiva-hud__conversation${conversationExpanded ? " is-expanded" : ""}`} style={conversationExpanded ? EXPANDED_CONVERSATION_STYLE : undefined} aria-label="Shiva conversation">
          <div className={`shiva-conversation__history${messages.length > 0 || streamingText || isThinking ? " has-thread" : ""}`} ref={scrollRef} onScroll={handleHistoryScroll} onKeyDown={handleHistoryKeys} tabIndex={0} role="log" aria-live="polite" aria-busy={isThinking}>
            {showNewMessages && !pinnedToBottom && (
              <button type="button" className="shiva-conversation__new-messages" onClick={() => { const el = scrollRef.current; if (el) el.scrollTop = el.scrollHeight; pinnedRef.current = true; setPinnedToBottom(true); setShowNewMessages(false); }}>
                {t.hud?.newMessages ?? "↓ New messages"}
              </button>
            )}
            {messages.length === 0 && !streamingText && !isThinking && <div className="shiva-conversation__empty">
              <span className="shiva-empty__icon"><Bot /></span>
              <strong>{t.hud?.emptyTitle ?? "START A CONVERSATION WITH SHIVA"}</strong>
              <span className="shiva-empty__hint">{t.hud?.emptyBody ?? "Shiva is ready to assist you. How can I help you today?"}</span>
              <div className="shiva-empty__prompts" aria-label="Suggested prompts">
                {SUGGESTED_PROMPTS.map((p) => {
                  const Icon = PROMPT_ICONS[p] ?? Sparkles;
                  return <button key={p} type="button" onClick={() => { setDraft(p); requestAnimationFrame(() => composerInputRef.current?.focus()); }}><Icon /><span>{p}</span><ChevronRight /></button>;
                })}
              </div>
            </div>}
            {(messages.length > 0 || streamingText || isThinking) && <div className="shiva-conversation__thread" aria-label="Shiva message timeline">
              {messages.map((message) => <MessageBubble key={message.id} message={message} onCopy={copyText} onPin={pinMessage} onRetry={retryLast} onRegenerate={regenerateLast} onSpeak={speakMessage} />)}
              {streamingText && <MessageBubble message={{ id: "streaming", role: "assistant", text: streamingText, time: nowLabel(), streaming: true }} onCopy={copyText} onPin={pinMessage} onRetry={retryLast} onRegenerate={regenerateLast} onSpeak={speakMessage} />}
              {isThinking && !streamingText && <div className="shiva-thinking"><Bot /><div><b>{t.hud?.workingTitle ?? "SHIVA IS WORKING"}</b><span><i /><i /><i /> {t.hud?.analysing ?? "Analysing your request…"}</span></div></div>}
            </div>}
          </div>
          {error && <div className="shiva-conversation__error" role="alert">{error}</div>}
          <form className="shiva-composer" onSubmit={onSubmit}>
            <SlashPopover ref={slashPopoverRef} input={draft} gw={gatewayRef.current ?? null} onApply={(next) => { setDraft(next); }} />
            <div className="shiva-composer__label"><span>{t.hud?.commandInput ?? "YOUR MESSAGE"}</span><span>{standaloneListening ? (t.hud?.voiceCapture ?? "VOICE CAPTURE ACTIVE") : (t.hud?.enterToSend ?? "ENTER TO SEND")}</span></div>
            <div className="shiva-composer__field">
              <textarea ref={composerInputRef} className="shiva-composer__input" value={draft} onChange={handleComposerChange} onKeyDown={handleComposerKeyDown} onInput={(event) => { const el = event.currentTarget; el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 9 * 22)}px`; }} placeholder={standaloneListening ? (t.hud?.speakPlaceholder ?? "Speak, then press Enter to send…") : (t.hud?.askPlaceholder ?? "Ask Shiva anything…")} aria-label="Message Shiva" rows={1} role="combobox" aria-expanded={slashPopoverRef.current?.getVisible() ?? false} aria-controls={slashPopoverRef.current?.getListboxId() ?? undefined} aria-activedescendant={slashPopoverRef.current?.getActiveId() ?? undefined} aria-autocomplete="list" />
            </div>
            <div className="shiva-composer__bar">
              <div className="shiva-composer__tools">
                <button className={`shiva-composer__tool ${voiceChatPhase !== "off" ? "is-active" : ""}`} type="button" onClick={toggleVoiceChat} aria-label={voiceChatPhase === "off" ? "Start continuous Voice Chat" : "End Voice Chat"} aria-pressed={voiceChatPhase !== "off"} disabled={voiceChatPhase === "off" && (!sessionId || connection !== "open")} title={voiceChatPhase === "off" ? "Start continuous Voice Chat" : "End Voice Chat"}><AudioLines /><span>{voiceChatPhase === "off" ? "VOICE CHAT" : voiceChatPhase.toUpperCase()}</span></button>
                <button className="shiva-composer__tool" type="button" onClick={() => setSettingsOpen(true)} aria-label="Open Shiva settings" title="Shiva settings"><Settings /><span>SETTINGS</span></button>
                <button className={`shiva-composer__tool ${standaloneListening ? "is-active" : ""}`} type="button" onClick={toggleListening} aria-label={standaloneListening ? "Stop microphone" : "Start microphone"} aria-pressed={standaloneListening} title={standaloneListening ? "Stop microphone" : "Start microphone"}><Mic /><span>{standaloneListening ? "LISTENING" : "MIC"}</span></button>
                <button className={`shiva-composer__tool ${speakerEnabled ? "is-active" : ""}`} type="button" onClick={toggleSpeaker} aria-label={speakerEnabled ? "Turn reply voice off" : "Read Shiva replies aloud"} aria-pressed={speakerEnabled} title={speakerEnabled ? "Turn reply voice off" : "Read Shiva replies aloud"}>{speakerEnabled ? <Volume2 /> : <VolumeX />}<span>{speakerEnabled ? "SPEAKER" : "SPEAKER"}</span></button>
                <button className="shiva-composer__tool" type="button" onClick={() => fileInputRef.current?.click()} aria-label="Attach file" disabled={!sessionId || connection !== "open"} title="Attach file"><Upload /><span>UPLOAD</span></button>
                <input ref={fileInputRef} type="file" className="shiva-composer__file-input" onChange={onFileSelected} />
              </div>
              <div className="shiva-composer__actions">
                <span className="shiva-composer__model" title={providerName ? `${providerName} · ${modelName}` : modelName}><Cpu />{modelName}</span>
                <button className={`shiva-composer__send ${isThinking ? "is-stop" : ""}`} type={isThinking ? "button" : "submit"} onClick={isThinking ? stopTurn : undefined} disabled={!isThinking && (!draft.trim() || !sessionId || connection !== "open")} aria-label={isThinking ? "Stop Shiva reply" : "Send message"} title={isThinking ? "Stop Shiva reply" : "Send message"}>{isThinking ? <CircleStop /> : <Send />}</button>
              </div>
            </div>
            <div className="shiva-composer__footer"><div className={`shiva-composer__typing ${standaloneListening ? "is-listening" : ""}`}><span /><span /><span />{standaloneListening ? (t.hud?.listening ?? "Live transcription enabled") : isThinking ? (t.hud?.typing ?? "Shiva is typing…") : (t.hud?.readyPrompt ?? "Ready for your next request")}</div></div>
          </form>
        </section>}
      </main>

      {expandedActivity && <div className="shiva-live-detail-backdrop" role="presentation" onMouseDown={() => setExpandedActivityId(null)}><section className={`shiva-live-detail${fullScreenActivity ? " is-fullscreen" : ""}`} role="dialog" aria-modal="true" aria-label={`${expandedActivity.label} live activity`} onMouseDown={(event) => event.stopPropagation()}><header><span>{expandedActivity.kind.toUpperCase()} · LIVE ACTIVITY</span><div><button type="button" onClick={() => setFullScreenActivityId(expandedActivity.id)} aria-label="Open activity full screen"><Maximize2 /></button><button type="button" onClick={() => setExpandedActivityId(null)} aria-label="Close activity"><X /></button></div></header><h2>{expandedActivity.label}</h2><p>{expandedActivity.detail}</p><div className="shiva-live-detail__state">{expandedActivity.failed ? "ACTION REQUIRES ATTENTION" : expandedActivity.done ? "ACTIVITY COMPLETE" : "LIVE DATA STREAM"}</div><pre>{expandedActivity.preview}</pre></section></div>}
      {fullScreenActivity && <div className="shiva-live-detail-backdrop shiva-live-detail-backdrop--fullscreen" role="presentation" onMouseDown={() => setFullScreenActivityId(null)}><section className="shiva-live-detail is-fullscreen" role="dialog" aria-modal="true" aria-label={`${fullScreenActivity.label} full screen activity`} onMouseDown={(event) => event.stopPropagation()}><header><span>{fullScreenActivity.kind.toUpperCase()} · FULL SCREEN LIVE VIEW</span><button type="button" onClick={() => setFullScreenActivityId(null)} aria-label="Close full screen activity"><X /></button></header><h2>{fullScreenActivity.label}</h2><p>{fullScreenActivity.detail}</p><pre>{fullScreenActivity.preview}</pre></section></div>}

      {expandedPop && <PopDetailModal pop={expandedPop} onClose={() => setExpandedPopId(null)} onPin={() => promotePop(expandedPop.id)} />}

      {settingsOpen && <div className="shiva-settings-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) setSettingsOpen(false); }}><aside ref={settingsModalRef} className="shiva-settings" role="dialog" aria-modal="true" aria-labelledby="shiva-settings-title" onClick={(event) => event.stopPropagation()}><div className="shiva-settings__header"><div><span className="shiva-conversation__eyebrow">SHIVA CONTROL SURFACE</span><h2 id="shiva-settings-title">SHIVA SETTINGS</h2></div><button type="button" aria-label="Close Shiva settings" onClick={() => setSettingsOpen(false)}><X /></button></div><p className="shiva-settings__intro">Open pages in the SHIVA workspace on the left and middle. Your conversation remains on the right.</p><nav className="shiva-settings__nav" aria-label="Shiva management pages"><button type="button" className="shiva-settings__core-link" onClick={() => { setWorkspacePage(null); setSettingsOpen(false); }}><Bot /><span>SHIVA CORE</span></button>{SETTINGS_PAGES.map(([path, label]) => { const Icon = workspaceIcon(path); return <button type="button" key={path} onClick={() => { setWorkspacePage({ path, label }); setSettingsOpen(false); }}><Icon /><span>{label}</span><ChevronRight /></button>; })}{pluginWorkspacePages.length > 0 && <><span className="shiva-settings__section-label">PLUGINS</span>{pluginWorkspacePages.map((page) => { const Icon = workspaceIcon(page.path); return <button type="button" key={page.path} onClick={() => { setWorkspacePage(page); setSettingsOpen(false); }}><Icon /><span>{page.label}</span><ChevronRight /></button>; })}</>}</nav><section className="shiva-settings__system" aria-label="Shiva system actions"><span>SYSTEM</span><p>Gateway status: <b className={gatewayRunning ? "is-online" : "is-offline"}>{gatewayRunning ? "RUNNING" : "OFFLINE"}</b></p><p>Active sessions: <b>{status?.active_sessions ?? "—"}</b></p><button type="button" disabled={settingsAction !== null} onClick={() => void runSettingsAction("restart")}><Wrench /><span>{settingsAction === "restart" ? "RESTARTING…" : "RESTART GATEWAY"}</span></button><button type="button" disabled={settingsAction !== null} onClick={() => void runSettingsAction("update")}><Upload /><span>{settingsAction === "update" ? "UPDATING…" : "UPDATE SHIVA"}</span></button></section><footer className="shiva-settings__footer"><span>SHIVA HUD</span><span>EN</span></footer></aside></div>}

    </div>
  );
}

interface MessageBubbleProps {
  message: HudMessage;
  onCopy: (text: string) => boolean | Promise<boolean>;
  onPin: (text: string) => void;
  onRetry: () => void;
  onRegenerate: () => void;
  onSpeak: (text: string) => void;
}

function MessageBubble({ message, onCopy, onPin, onRetry, onRegenerate, onSpeak }: MessageBubbleProps) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";
  const [copied, setCopied] = useState(false);
  const speak = () => onSpeak(message.text);
  const copy = async () => {
    const ok = await onCopy(message.text);
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    }
  };
  return (
    <article className={`shiva-message shiva-message--${message.role}`}>
      <div className="shiva-message__avatar" aria-hidden="true">{isUser ? <Monitor /> : <Bot />}</div>
      <div className="shiva-message__body">
        <div className="shiva-message__meta">
          <b>{isUser ? "YOU · REQUEST" : isSystem ? "SYSTEM" : "SHIVA · RESPONSE"}</b>
          <time>{message.time}</time>
          {message.streaming && <span className="shiva-message__live">LIVE</span>}
        </div>
        {isUser || isSystem ? <p>{message.text}</p> : <Markdown content={message.text} streaming={message.streaming} />}
        <div className="shiva-message__actions">
          <button type="button" className={copied ? "is-active" : ""} onClick={copy} aria-label="Copy message" title="Copy">{copied ? <Check /> : <Copy />}<span>{copied ? "Copied" : "Copy"}</span></button>
          {isUser ? (
            <button type="button" onClick={onRetry} aria-label="Retry" title="Retry"><RefreshCw /><span>Retry</span></button>
          ) : !isSystem ? (
            <>
              <button type="button" onClick={onRegenerate} aria-label="Regenerate" title="Regenerate"><RefreshCw /><span>Regenerate</span></button>
              <button type="button" onClick={speak} aria-label="Read aloud" title="Read aloud"><Volume2 /><span>Speak</span></button>
              <button type="button" onClick={() => onPin(message.text)} aria-label="Pin message" title="Pin (permanent)"><Pin /><span>Pin</span></button>
            </>
          ) : null}
          {!isSystem && !message.streaming && <span className="shiva-message__expand" aria-hidden="true">Shift+Enter — new line</span>}
        </div>
      </div>
    </article>
  );
}

/** Full-screen detail view for an expanded pop. */
function PopDetailModal({ pop, onClose, onPin }: { pop: HudPop; onClose: () => void; onPin: () => void }) {
  const [pinLabel, setPinLabel] = useState("Pin");
  const backdropRef = useModalBehavior({ open: true, onClose });
  return (
    <div className="shiva-live-detail-backdrop" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={backdropRef} className="shiva-live-detail" role="dialog" aria-modal="true" aria-label={`${pop.title} live activity`}>
        <header>
          <span>{pop.kind.toUpperCase()} · LIVE ACTIVITY</span>
          <div>
            <button type="button" onClick={() => { onPin(); setPinLabel("Pinned"); }} aria-label="Pin this activity" title="Pin (permanent)"><Pin /></button>
            <button type="button" onClick={onClose} aria-label="Close activity"><X /></button>
          </div>
        </header>
        <h2>{pop.title}</h2>
        <p>{pop.detail}</p>
        <div className="shiva-live-detail__state">{pop.tone === "error" ? "ACTION REQUIRES ATTENTION" : pop.lifetime === "permanent" ? "SAVED" : "LIVE DATA STREAM"}</div>
        <pre>{pop.detail ?? pop.body}</pre>
      </section>
    </div>
  );
}
