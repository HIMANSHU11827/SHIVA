/**
 * The transport-facing adapter for the Shiva HUD.
 *
 * This module deliberately contains no UI concerns. It wraps the existing
 * authenticated GatewayClient, keeps the shared JSON-RPC event contract, and
 * exposes only bounded, secret-redacted event payloads to HUD consumers.
 */

import {
  GatewayClient,
  type ConnectionState,
  type GatewayEvent,
  type GatewayEventName,
} from "@/lib/gatewayClient";

export const HUD_EVENT_TYPES = [
  "gateway.ready",
  "message.start",
  "message.delta",
  "message.interim",
  "message.complete",
  "thinking.delta",
  "reasoning.delta",
  "reasoning.available",
  "status.update",
  "tool.generating",
  "tool.start",
  "tool.progress",
  "tool.complete",
  "agent.terminal.output",
  "terminal.close",
  "browser.progress",
  "subagent.start",
  "subagent.thinking",
  "subagent.tool",
  "subagent.complete",
  "approval.request",
  "background.complete",
  "voice.status",
  "voice.transcript",
  "voice.interrupted",
  "preview.restart.progress",
  "moa.reference",
  "moa.aggregating",
  "moa.progress",
  "moa.phase",
  "error",
] as const;

export type HudKnownEventType = (typeof HUD_EVENT_TYPES)[number];
/**
 * Known event names get autocomplete, while integrations may safely add their
 * own namespaced lifecycle events without a dashboard redeploy.
 */
export type HudEventType = HudKnownEventType | (string & {});

export type HudSafeValue =
  | null
  | boolean
  | number
  | string
  | HudSafeValue[]
  | { [key: string]: HudSafeValue };

export interface HudEvent {
  type: HudEventType;
  sessionId?: string;
  seq?: number;
  profile?: string;
  connectionId?: string;
  payload: HudSafeValue;
}

export interface HudSessionSelection {
  model?: string;
  provider?: string;
}

export interface HudSessionCreateOptions extends HudSessionSelection {
  profile?: string;
  title?: string;
  cwd?: string;
  cols?: number;
  reasoningEffort?: string;
  fast?: boolean;
  parentSessionId?: string;
}

export interface HudSessionCreateParams extends Record<string, unknown> {
  source: "hud";
  surface: "hud";
  close_on_disconnect: true;
}

export interface HudPromptSubmitOptions {
  sessionId: string;
  text: string;
}

export interface HudPromptSubmitParams extends Record<string, unknown> {
  session_id: string;
  surface: "hud";
  text: string;
}

export interface HudSession {
  sessionId: string;
}

export interface HudPromptAcknowledgement {
  status?: string;
}

export interface HudConnectionStatus {
  state: ConnectionState;
  lastError: string | null;
}

export interface HudGatewayTransport {
  readonly connectionState: ConnectionState;
  connect(): Promise<void>;
  close(): void;
  request<T>(
    method: string,
    params?: Record<string, unknown>,
    timeoutMs?: number,
    signal?: AbortSignal,
  ): Promise<T>;
  onAny(handler: (event: GatewayEvent) => void): () => void;
  onState(handler: (state: ConnectionState) => void): () => void;
}

export interface ShivaHudGatewayOptions {
  client?: HudGatewayTransport;
  sessionRequestTimeoutMs?: number;
  promptRequestTimeoutMs?: number;
}

const DEFAULT_SESSION_REQUEST_TIMEOUT_MS = 120_000;
const DEFAULT_PROMPT_REQUEST_TIMEOUT_MS = 1_800_000;
const MAX_SAFE_DEPTH = 8;
const MAX_SAFE_OBJECT_ENTRIES = 100;
const MAX_SAFE_ARRAY_ENTRIES = 100;
const MAX_SAFE_STRING_LENGTH = 12_000;

const SECRET_KEY_PATTERN = /(?:^|[_-])(access[_-]?token|api[_-]?key|authorization|cookie|credential|password|private[_-]?key|secret|token)(?:$|[_-])/i;
const SECRET_TEXT_PATTERNS = [
  /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi,
  /\b(?:sk|pk|rk)-[A-Za-z0-9_-]{10,}\b/gi,
  /\b(?:token|api[_-]?key|secret|password|authorization|cookie)\s*[:=]\s*["']?[^\s,;"']+/gi,
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim();
  return normalized ? normalized : undefined;
}

function redactSecretText(value: string): string {
  return SECRET_TEXT_PATTERNS.reduce(
    (current, pattern) => current.replace(pattern, (match) => {
      const separator = match.match(/^([^A-Za-z0-9]*)/)?.[1] ?? "";
      const label = match.match(/^(Bearer|token|api[_-]?key|secret|password|authorization|cookie)/i)?.[1];
      return label ? `${separator}${label}=[REDACTED]` : `${separator}[REDACTED]`;
    }),
    value,
  );
}

/**
 * Convert arbitrary gateway data into a bounded JSON-like value.
 *
 * This is intentionally conservative: secret-shaped keys are replaced before
 * recursion, strings are scrubbed for common bearer/key forms, and cycles or
 * oversized values become explicit safe markers.
 */
export function sanitizeForHud(value: unknown, depth = 0, seen = new WeakSet<object>()): HudSafeValue {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === "string") {
    const redacted = redactSecretText(value);
    return redacted.length > MAX_SAFE_STRING_LENGTH
      ? `${redacted.slice(0, MAX_SAFE_STRING_LENGTH)}…`
      : redacted;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value !== "object") {
    return null;
  }

  if (depth >= MAX_SAFE_DEPTH) {
    return "[MAX_DEPTH]";
  }

  if (seen.has(value)) {
    return "[CIRCULAR]";
  }

  seen.add(value);

  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_SAFE_ARRAY_ENTRIES)
      .map((entry) => sanitizeForHud(entry, depth + 1, seen));
  }

  const output: { [key: string]: HudSafeValue } = {};
  for (const [key, entry] of Object.entries(value).slice(0, MAX_SAFE_OBJECT_ENTRIES)) {
    output[key] = SECRET_KEY_PATTERN.test(key)
      ? "[REDACTED]"
      : sanitizeForHud(entry, depth + 1, seen);
  }

  return output;
}

export function isHudEventType(value: unknown): value is HudEventType {
  if (typeof value !== "string") return false;
  if ((HUD_EVENT_TYPES as readonly string[]).includes(value)) return true;
  // Future tools, plugins and app integrations publish namespaced lifecycle
  // events. Keep the HUD extensible without exposing unsanitized payloads.
  return /^(?:app|artifact|media|surface|plugin|skill|mcp|gateway)\./.test(value);
}

/** Normalize a shared GatewayEvent without allowing raw payloads into the HUD. */
export function normalizeHudEvent(input: unknown): HudEvent | null {
  if (!isRecord(input) || !isHudEventType(input.type)) {
    return null;
  }

  const seq = input.seq;
  return {
    type: input.type,
    ...(typeof input.session_id === "string" && input.session_id
      ? { sessionId: input.session_id }
      : {}),
    ...(typeof seq === "number" && Number.isFinite(seq) ? { seq } : {}),
    ...(typeof input.profile === "string" && input.profile ? { profile: input.profile } : {}),
    ...(typeof input.connectionId === "string" && input.connectionId
      ? { connectionId: input.connectionId }
      : {}),
    payload: sanitizeForHud(input.payload),
  };
}

export function createHudSessionParams(options: HudSessionCreateOptions = {}): HudSessionCreateParams {
  const model = nonEmptyString(options.model);
  const provider = nonEmptyString(options.provider);
  const params: HudSessionCreateParams = {
    source: "hud",
    surface: "hud",
    close_on_disconnect: true,
  };

  const addString = (key: string, value: unknown) => {
    const normalized = nonEmptyString(value);
    if (normalized) {
      params[key] = normalized;
    }
  };

  addString("model", model);
  // The backend only persists provider when a model override is present.
  if (model && provider) {
    params.provider = provider;
  }
  addString("profile", options.profile);
  addString("title", options.title);
  addString("cwd", options.cwd);
  addString("reasoning_effort", options.reasoningEffort);
  addString("parent_session_id", options.parentSessionId);

  if (typeof options.cols === "number" && Number.isInteger(options.cols) && options.cols > 0) {
    params.cols = options.cols;
  }
  if (typeof options.fast === "boolean") {
    params.fast = options.fast;
  }

  return params;
}

export function createHudPromptParams(options: HudPromptSubmitOptions): HudPromptSubmitParams {
  const sessionId = nonEmptyString(options.sessionId);
  if (!sessionId) {
    throw new Error("HUD prompt requires a session id");
  }
  if (typeof options.text !== "string" || !options.text.trim()) {
    throw new Error("HUD prompt requires non-empty text");
  }

  return {
    session_id: sessionId,
    surface: "hud",
    text: options.text,
  };
}

function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return redactSecretText(message).slice(0, MAX_SAFE_STRING_LENGTH) || "Shiva gateway request failed";
}

function safeErrorCode(error: unknown): number | undefined {
  if (!isRecord(error) || typeof error.code !== "number" || !Number.isFinite(error.code)) {
    return undefined;
  }

  return error.code;
}

export class ShivaHudGatewayError extends Error {
  readonly code?: number;

  constructor(message: string, code?: number) {
    super(message);
    this.name = "ShivaHudGatewayError";
    this.code = code;
  }
}

function acknowledgement(value: unknown): HudPromptAcknowledgement {
  if (!isRecord(value) || typeof value.status !== "string") {
    return {};
  }

  return { status: value.status };
}

export class ShivaHudGateway {
  readonly client: HudGatewayTransport;

  private readonly eventHandlers = new Map<HudEventType, Set<(event: HudEvent) => void>>();
  private readonly anyHandlers = new Set<(event: HudEvent) => void>();
  private readonly statusHandlers = new Set<(status: HudConnectionStatus) => void>();
  private readonly offTransportEvent: () => void;
  private readonly offTransportState: () => void;
  private readonly sessionRequestTimeoutMs: number;
  private readonly promptRequestTimeoutMs: number;
  private sessionId: string | null = null;
  private status: HudConnectionStatus;

  constructor(options: ShivaHudGatewayOptions = {}) {
    this.client = options.client ?? new GatewayClient();
    this.sessionRequestTimeoutMs = options.sessionRequestTimeoutMs ?? DEFAULT_SESSION_REQUEST_TIMEOUT_MS;
    this.promptRequestTimeoutMs = options.promptRequestTimeoutMs ?? DEFAULT_PROMPT_REQUEST_TIMEOUT_MS;
    this.status = { state: this.client.connectionState, lastError: null };

    this.offTransportEvent = this.client.onAny((event) => this.handleTransportEvent(event));
    this.offTransportState = this.client.onState((state) => {
      this.status = { ...this.status, state };
      this.emitStatus();
    });
  }

  get connectionState(): ConnectionState {
    return this.status.state;
  }

  get currentSessionId(): string | null {
    return this.sessionId;
  }

  get connectionStatus(): HudConnectionStatus {
    return this.status;
  }

  async connect(): Promise<void> {
    try {
      await this.client.connect();
      this.clearError();
    } catch (error) {
      throw this.recordFailure(error);
    }
  }

  /**
   * Run a HUD-scoped RPC with the same sanitized failure handling used by
   * session creation and prompt submission.  It is intended for supporting
   * actions such as attachments and interrupt, not for rendering raw events.
   */
  async request<T>(
    method: string,
    params?: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<T> {
    try {
      const result = await this.client.request<T>(method, params, timeoutMs);
      this.clearError();
      return result;
    } catch (error) {
      throw this.recordFailure(error);
    }
  }

  close(): void {
    this.client.close();
  }

  dispose(): void {
    this.offTransportEvent();
    this.offTransportState();
    this.eventHandlers.clear();
    this.anyHandlers.clear();
    this.statusHandlers.clear();
    this.client.close();
  }

  async createSession(options: HudSessionCreateOptions = {}): Promise<HudSession> {
    try {
      const result = await this.client.request<unknown>(
        "session.create",
        createHudSessionParams(options),
        this.sessionRequestTimeoutMs,
      );
      const sessionId = isRecord(result) ? nonEmptyString(result.session_id) : undefined;
      if (!sessionId) {
        throw new Error("session.create returned no session_id");
      }

      this.sessionId = sessionId;
      this.clearError();
      return { sessionId };
    } catch (error) {
      throw this.recordFailure(error);
    }
  }

  async submitPrompt(text: string, sessionId = this.sessionId ?? ""): Promise<HudPromptAcknowledgement> {
    let params: HudPromptSubmitParams;
    try {
      params = createHudPromptParams({ sessionId, text });
    } catch (error) {
      throw this.recordFailure(error);
    }

    try {
      const result = await this.client.request<unknown>(
        "prompt.submit",
        params,
        this.promptRequestTimeoutMs,
      );
      this.clearError();
      return acknowledgement(result);
    } catch (error) {
      throw this.recordFailure(error);
    }
  }

  on(type: HudEventType, handler: (event: HudEvent) => void): () => void {
    const handlers = this.eventHandlers.get(type) ?? new Set<(event: HudEvent) => void>();
    handlers.add(handler);
    this.eventHandlers.set(type, handlers);
    return () => handlers.delete(handler);
  }

  onAny(handler: (event: HudEvent) => void): () => void {
    this.anyHandlers.add(handler);
    return () => this.anyHandlers.delete(handler);
  }

  onState(handler: (status: HudConnectionStatus) => void): () => void {
    this.statusHandlers.add(handler);
    handler(this.status);
    return () => this.statusHandlers.delete(handler);
  }

  private handleTransportEvent(event: GatewayEvent): void {
    const normalized = normalizeHudEvent(event);
    if (!normalized) {
      return;
    }

    if (normalized.type === "error") {
      const payload = isRecord(normalized.payload) ? normalized.payload : undefined;
      const message = payload && typeof payload.message === "string"
        ? payload.message
        : "Shiva reported an error";
      this.setError(message);
    }

    for (const handler of this.eventHandlers.get(normalized.type) ?? []) {
      handler(normalized);
    }
    for (const handler of this.anyHandlers) {
      handler(normalized);
    }
  }

  private recordFailure(error: unknown): ShivaHudGatewayError {
    const failure = new ShivaHudGatewayError(safeErrorMessage(error), safeErrorCode(error));
    this.setError(failure.message);
    return failure;
  }

  private clearError(): void {
    if (this.status.lastError === null) {
      return;
    }
    this.status = { ...this.status, lastError: null };
    this.emitStatus();
  }

  private setError(message: string): void {
    const safeMessage = safeErrorMessage(message);
    this.status = { ...this.status, lastError: safeMessage };
    this.emitStatus();
  }

  private emitStatus(): void {
    for (const handler of this.statusHandlers) {
      handler(this.status);
    }
  }
}

export type { ConnectionState, GatewayEvent, GatewayEventName };
