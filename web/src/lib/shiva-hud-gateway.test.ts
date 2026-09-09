import { describe, expect, it, vi } from "vitest";

import {
  createHudPromptParams,
  createHudSessionParams,
  normalizeHudEvent,
  sanitizeForHud,
  ShivaHudGateway,
  type HudGatewayTransport,
} from "./shiva-hud-gateway";

class FakeTransport implements HudGatewayTransport {
  connectionState: "idle" | "connecting" | "open" | "closed" | "error" = "idle";
  readonly requests: Array<{ method: string; params: Record<string, unknown>; timeoutMs?: number }> = [];
  private eventHandler: ((event: { type: string; payload?: unknown; session_id?: string; seq?: number }) => void) | null = null;
  private stateHandler: ((state: "idle" | "connecting" | "open" | "closed" | "error") => void) | null = null;
  response: unknown = { status: "streaming" };
  failure: unknown = null;

  connect = vi.fn(async () => undefined);
  close = vi.fn();

  async request<T>(method: string, params: Record<string, unknown>, timeoutMs?: number): Promise<T> {
    this.requests.push({ method, params, timeoutMs });
    if (this.failure) {
      throw this.failure;
    }
    return this.response as T;
  }

  onAny(handler: (event: { type: string; payload?: unknown; session_id?: string; seq?: number }) => void): () => void {
    this.eventHandler = handler;
    return () => { this.eventHandler = null; };
  }

  onState(handler: (state: "idle" | "connecting" | "open" | "closed" | "error") => void): () => void {
    this.stateHandler = handler;
    handler(this.connectionState);
    return () => { this.stateHandler = null; };
  }

  emit(event: { type: string; payload?: unknown; session_id?: string; seq?: number }): void {
    this.eventHandler?.(event);
  }

  setState(state: "idle" | "connecting" | "open" | "closed" | "error"): void {
    this.connectionState = state;
    this.stateHandler?.(state);
  }
}

describe("Shiva HUD gateway contract", () => {
  it("builds a HUD session without forcing a model or provider", () => {
    expect(createHudSessionParams()).toEqual({
      source: "hud",
      surface: "hud",
      close_on_disconnect: true,
    });
  });

  it("passes selected model/provider and prompt surface through", () => {
    expect(createHudSessionParams({ model: "mistral-large", provider: "mistral" })).toMatchObject({
      model: "mistral-large",
      provider: "mistral",
    });
    expect(createHudPromptParams({ sessionId: "abc123", text: "hello" })).toEqual({
      session_id: "abc123",
      surface: "hud",
      text: "hello",
    });
  });

  it("normalizes malformed values and recursively redacts secrets", () => {
    const circular: Record<string, unknown> = {
      model: "mistral-large",
      provider: "mistral",
      api_key: "sk-secret-value",
      nested: { authorization: "Bearer very-secret" },
      text: "token=plain-secret",
    };
    circular.circular = circular;

    expect(sanitizeForHud(circular)).toEqual({
      model: "mistral-large",
      provider: "mistral",
      api_key: "[REDACTED]",
      nested: { authorization: "[REDACTED]" },
      text: "token=[REDACTED]",
      circular: "[CIRCULAR]",
    });
    expect(normalizeHudEvent({ type: "message.delta", session_id: 4, payload: ["ok"] })).toEqual({
      type: "message.delta",
      payload: ["ok"],
    });
    expect(normalizeHudEvent({ type: "unsupported.event", payload: { api_key: "secret" } })).toBeNull();
  });

  it("keeps future namespaced live-surface events while redacting their payload", () => {
    expect(normalizeHudEvent({
      type: "plugin.activity",
      payload: { name: "calendar sync", api_key: "must-not-reach-the-hud", text: "Syncing 3 items" },
    })).toEqual({
      type: "plugin.activity",
      payload: { name: "calendar sync", api_key: "[REDACTED]", text: "Syncing 3 items" },
    });
  });

  it("uses real session/prompt RPCs and forwards normalized streaming events", async () => {
    const transport = new FakeTransport();
    const gateway = new ShivaHudGateway({ client: transport, promptRequestTimeoutMs: 1234 });
    const events: string[] = [];
    gateway.onAny((event) => events.push(`${event.type}:${event.sessionId ?? "global"}`));

    transport.response = { session_id: "abc123" };
    await expect(gateway.createSession({ model: "mistral-large", provider: "mistral" })).resolves.toEqual({
      sessionId: "abc123",
    });
    transport.response = { status: "streaming" };
    await expect(gateway.submitPrompt("hello")).resolves.toEqual({ status: "streaming" });

    transport.emit({ type: "message.start", session_id: "abc123", seq: 1, payload: {} });
    transport.emit({ type: "message.delta", session_id: "abc123", seq: 2, payload: { text: "Hi" } });
    transport.emit({ type: "tool.progress", session_id: "abc123", seq: 3, payload: { name: "terminal" } });

    expect(transport.requests).toEqual([
      {
        method: "session.create",
        params: expect.objectContaining({ source: "hud", surface: "hud", close_on_disconnect: true }),
        timeoutMs: 120_000,
      },
      {
        method: "prompt.submit",
        params: { session_id: "abc123", surface: "hud", text: "hello" },
        timeoutMs: 1234,
      },
    ]);
    expect(events).toEqual([
      "message.start:abc123",
      "message.delta:abc123",
      "tool.progress:abc123",
    ]);
  });

  it("surfaces connection and event errors without exposing transport data", async () => {
    const transport = new FakeTransport();
    const gateway = new ShivaHudGateway({ client: transport });
    const statuses: string[] = [];
    gateway.onState((status) => statuses.push(`${status.state}:${status.lastError ?? "none"}`));

    transport.setState("open");
    transport.emit({ type: "error", payload: { message: "authorization=super-secret" } });
    expect(gateway.connectionStatus.lastError).toBe("authorization=[REDACTED]");

    transport.failure = Object.assign(new Error("Bearer top-secret"), { data: { api_key: "do-not-leak" } });
    await expect(gateway.submitPrompt("hello", "abc123")).rejects.toMatchObject({
      name: "ShivaHudGatewayError",
      message: "Bearer=[REDACTED]",
    });
    expect(gateway.connectionStatus.lastError).toBe("Bearer=[REDACTED]");
    expect(statuses.some((status) => status.startsWith("open:"))).toBe(true);
  });

  it("sanitizes failures from supporting HUD RPCs", async () => {
    const transport = new FakeTransport();
    transport.failure = new Error("token=attachment-secret");
    const gateway = new ShivaHudGateway({ client: transport });

    await expect(gateway.request("file.attach", { session_id: "abc123" })).rejects.toMatchObject({
      name: "ShivaHudGatewayError",
      message: "token=[REDACTED]",
    });
  });

  it("records a sanitized connection failure", async () => {
    const transport = new FakeTransport();
    transport.connect = vi.fn(async () => {
      throw new Error("Bearer connection-secret");
    });
    const gateway = new ShivaHudGateway({ client: transport });

    await expect(gateway.connect()).rejects.toMatchObject({
      name: "ShivaHudGatewayError",
      message: "Bearer=[REDACTED]",
    });
    expect(gateway.connectionStatus.lastError).toBe("Bearer=[REDACTED]");
  });
});
