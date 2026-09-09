/**
 * Slash command execution pipeline for the web chat.
 *
 * Mirrors the Ink TUI's createSlashHandler.ts:
 *
 *   1. Parse the command into `name` + `arg`.
 *   2. Try `slash.exec` — covers every registry-backed command the terminal
 *      UI knows about (/help, /resume, /compact, /model, …). Output is
 *      rendered into the transcript.
 *   3. If `slash.exec` errors (command rejected, unknown, or needs client
 *      behaviour), fall back to `command.dispatch` which returns a typed
 *      directive: `exec` | `plugin` | `alias` | `skill` | `send`.
 *   4. Each directive is dispatched to the appropriate callback.
 *
 * Keeping the pipeline here (instead of inline in ChatPage) lets future
 * clients (SwiftUI, Android) implement the same logic by reading the same
 * contract.
 */

import { COMMAND_REGISTRY, resolveCommand } from "./cli-commands";

 /**
 * Minimal RPC surface `executeSlash` depends on. Both the shared
 * `GatewayClient` (Ink TUI / ChatPage) and the HUD's `ShivaHudGateway`
 * satisfy it via their `.request()` method, so slash execution is portable
 * across every chat surface.
 */
export interface SlashGateway {
  request<T>(
    method: string,
    params?: Record<string, unknown>,
    timeoutMs?: number,
  ): Promise<T>;
}

export interface SlashExecResponse {
  output?: string;
  warning?: string;
}

export type CommandDispatchResponse =
  | { type: "exec" | "plugin"; output?: string }
  | { type: "alias"; target: string }
  | { type: "skill"; name: string; message?: string }
  | { type: "send"; message: string };

export interface SlashExecCallbacks {
  /** Render a transcript system message. */
  sys(text: string): void;
  /** Submit a user message to the agent (prompt.submit). */
  send(message: string): Promise<void> | void;
}

export interface SlashExecOptions {
  /** Raw command including the leading slash (e.g. "/model opus-4.6"). */
  command: string;
  /** Session id. If empty the call is still issued — some commands are session-less. */
  sessionId: string;
  gw: SlashGateway;
  callbacks: SlashExecCallbacks;
}

export type SlashExecResult = "done" | "sent" | "error";

/**
 * Run a slash command. Returns the terminal state so callers can decide
 * whether to clear the composer, queue retries, etc.
 */
export async function executeSlash({
  command,
  sessionId,
  gw,
  callbacks: { sys, send },
}: SlashExecOptions): Promise<SlashExecResult> {
  const { name, arg } = parseSlash(command);

  if (!name) {
    sys("empty slash command");
    return "error";
  }

  // Copy CLI logic: handle local commands first (like CLI does without gateway)
  // This makes web slash work even when gateway is offline — same as CLI.
  const local = await tryLocalSlash(name, arg, sys);
  if (local) return local;

  // Primary dispatcher — gateway registry (like CLI slash_exec.py EXECUTORS)
  try {
    const r = await gw.request<SlashExecResponse>("slash.exec", {
      command: command.replace(/^\/+/, ""),
      session_id: sessionId,
    });
    const body = r?.output || `/${name}: no output`;
    // Make /model show supertorn from config when gateway says unknown — like CLI does.
    // Gateway may return "(unknown)" when shiva_inference Llama is broken.
    const canonical = resolveCommand(name)?.name?.toLowerCase();
    if (canonical === "model") {
      const lower = body.toLowerCase();
      if (lower.includes("unknown") || lower.includes("(unknown)") || body.trim() === `/${name}: no output`) {
        try {
          const { api } = await import("./api");
          const cfg = (await api.getConfig().catch(() => null)) as Record<string, unknown> | null;
          const m = cfg?.model as string | Record<string, unknown> | undefined;
          const providerRaw = (cfg as Record<string, unknown> | null)?.provider as string | undefined;
          let modelName = "";
          let provider = providerRaw ?? "";
          if (typeof m === "string") modelName = m;
          else if (m && typeof m === "object") {
            const mo = m as Record<string, unknown>;
            modelName = String(mo.name ?? mo.model ?? "");
            if (!provider && typeof mo.provider === "string") provider = mo.provider as string;
          }
          if (modelName) {
            const prefix = provider ? `${provider}/` : "";
            const warn = r?.warning ? `warning: ${r.warning}\n` : "";
            sys(`${warn}Current model: ${prefix}${modelName}\n(Gateway: ${provider || "shiva_inference"} — if Llama fails, switch model in config.yaml)\n\nGateway said: ${body}`);
            return "done";
          }
        } catch {
          /* fall through to normal body */
        }
      }
    }
    sys(r?.warning ? `warning: ${r.warning}\n${body}` : body);
    return "done";
  } catch {
    /* fall through to command.dispatch */
  }

  try {
    const d = parseCommandDispatch(
      await gw.request<unknown>("command.dispatch", {
        name,
        arg,
        session_id: sessionId,
      }),
    );

    if (!d) {
      sys("error: invalid response: command.dispatch");
      return "error";
    }

    switch (d.type) {
      case "exec":
      case "plugin":
        sys(d.output ?? "(no output)");
        return "done";

      case "alias": {
        // Alias handling like CLI COMMAND_REGISTRY aliases (reset→new, bg→background, q→queue etc.)
        // Resolve via registry so alias chain is canonical.
        const targetCmd = resolveCommand(d.target);
        const target = targetCmd ? targetCmd.name : d.target;
        return executeSlash({
          command: `/${target}${arg ? ` ${arg}` : ""}`,
          sessionId,
          gw,
          callbacks: { sys, send },
        });
      }

      case "skill":
      case "send": {
        const msg = d.message?.trim() ?? "";
        if (!msg) {
          sys(
            `/${name}: ${d.type === "skill" ? "skill payload missing message" : "empty message"}`,
          );
          return "error";
        }
        if (d.type === "skill") sys(`⚡ loading skill: ${d.name}`);
        await send(msg);
        return "sent";
      }
    }
  } catch (err) {
    // If gateway is offline and command was /model with arg, try local fallback to show supertorn
    const cmd = resolveCommand(name);
    if (cmd?.name === "model") {
      try {
        const { api } = await import("./api");
        const cfg = (await api.getConfig().catch(() => null)) as Record<string, unknown> | null;
        const m = cfg?.model as string | Record<string, unknown> | undefined;
        const providerRaw = (cfg as Record<string, unknown> | null)?.provider as string | undefined;
        let modelName = "";
        let provider = providerRaw ?? "";
        if (typeof m === "string") modelName = m;
        else if (m && typeof m === "object") {
          const mo = m as Record<string, unknown>;
          modelName = String(mo.name ?? mo.model ?? "");
          if (!provider && typeof mo.provider === "string") provider = mo.provider as string;
        }
        if (modelName) {
          sys(`Current model: ${provider ? provider + "/" : ""}${modelName}\n(Gateway: ${provider || "shiva_inference"} — if Llama fails, switch model in config.yaml)\n\n(error: ${err instanceof Error ? err.message : String(err)})`);
          return "done";
        }
      } catch {
        /* ignore */
      }
    }
    sys(`error: ${err instanceof Error ? err.message : String(err)}`);
    return "error";
  }
  // Should not reach here
  sys(`error: unhandled slash /${name}`);
  return "error";
}

async function tryLocalSlash(name: string, arg: string, sys: (t: string) => void): Promise<SlashExecResult | null> {
  const cmd = resolveCommand(name);
  if (!cmd) {
    if (["pin", "unpin", "pop"].includes(name.toLowerCase())) return null;
    return null;
  }
  const canonical = cmd.name.toLowerCase();

  // Handle /model locally to show config even when gateway says unknown — like CLI does.
  // Only intercept query (no arg); when arg is present we let gateway handle the switch, with fallback above.
  if (canonical === "model") {
    if (!arg.trim()) {
      try {
        const { api } = await import("./api");
        const cfg = (await api.getConfig().catch(() => null)) as Record<string, unknown> | null;
        const m = cfg?.model as string | Record<string, unknown> | undefined;
        const providerRaw = (cfg as Record<string, unknown> | null)?.provider as string | undefined;
        let modelName = "";
        let provider = providerRaw ?? "";
        if (typeof m === "string") modelName = m;
        else if (m && typeof m === "object") {
          const mo = m as Record<string, unknown>;
          modelName = String(mo.name ?? mo.model ?? "");
          if (!provider && typeof mo.provider === "string") provider = mo.provider as string;
        }
        if (modelName) {
          sys(`Current model: ${provider ? provider + "/" : ""}${modelName}\n(Gateway: ${provider || "shiva_inference"} — if Llama fails, switch model in config.yaml)`);
          return "done";
        }
      } catch {
        /* fall through to gateway */
      }
    }
    return null;
  }

  // Local executors without gateway: help, version, profile, bundles, egress, commands
  // These mirror shiva_cli/slash_exec.py EXECUTORS (gateway_help, gateway_commands, version, profile, bundles, egress)
  if (canonical === "help") {
    const filter = arg.trim().toLowerCase();
    // Help with skills filter or text filter like CLI
    if (filter === "skills") {
      try {
        const { api } = await import("./api");
        const skills = (await api.getSkills().catch(() => null)) as unknown[] | null;
        if (skills && Array.isArray(skills) && skills.length) {
          const lines = [`Skills (${skills.length}):`];
          for (const s of skills.slice(0, 20) as Array<Record<string, unknown>>) {
            const n = String(s.name ?? s.slug ?? "skill");
            const d = String(s.description ?? "");
            lines.push(`/${n} — ${d}`);
          }
          if (skills.length > 20) lines.push(`... and ${skills.length - 20} more — use /commands`);
          sys(lines.join("\n"));
          return "done";
        }
      } catch {}
      sys("No skills loaded. Use /skills to browse.");
      return "done";
    }
    // Build help lines like gateway_help_lines()
    const lines: string[] = [];
    // Group by category for readability, like CLI prompt_toolkit help
    const byCat = new Map<string, typeof COMMAND_REGISTRY>();
    for (const c of COMMAND_REGISTRY) {
      if (!byCat.has(c.category)) byCat.set(c.category, []);
      byCat.get(c.category)!.push(c);
    }
    for (const [cat, cmds] of byCat) {
      const catLines: string[] = [];
      for (const c of cmds) {
        const hay = `${c.name} ${(c.aliases ?? []).join(" ")} ${c.description}`.toLowerCase();
        if (filter && !hay.includes(filter)) continue;
        const args = c.args_hint ? ` ${c.args_hint}` : "";
        const aliasNote = c.aliases?.length ? ` (alias: ${c.aliases.map((a) => `/${a}`).join(", ")})` : "";
        catLines.push(`/${c.name}${args} -- ${c.description}${aliasNote}`);
      }
      if (catLines.length) {
        lines.push(`\n${cat}:`);
        lines.push(...catLines);
      }
    }
    if (filter && lines.length === 0) {
      sys(`No commands match "${arg.trim()}"`);
      return "done";
    }
    if (lines.length === 0) {
      // fallback to all
      const all = COMMAND_REGISTRY.map((c) => {
        const args = c.args_hint ? ` ${c.args_hint}` : "";
        const aliasNote = c.aliases?.length ? ` (alias: ${c.aliases.map((a) => `/${a}`).join(", ")})` : "";
        return `/${c.name}${args} -- ${c.description}${aliasNote}`;
      });
      sys(all.join("\n"));
      return "done";
    }
    sys(lines.join("\n"));
    return "done";
  }

  if (canonical === "commands") {
    const raw = arg.trim();
    let page = 1;
    if (raw) {
      const n = parseInt(raw, 10);
      if (!Number.isNaN(n)) page = n;
      else {
        sys(`usage: /commands [page]`);
        return "done";
      }
    }
    const pageSize = 20;
    const entries: string[] = COMMAND_REGISTRY.map((c) => {
      const args = c.args_hint ? ` ${c.args_hint}` : "";
      const aliasNote = c.aliases?.length ? ` (alias: ${c.aliases.map((a) => `/${a}`).join(", ")})` : "";
      return `/${c.name}${args} -- ${c.description}${aliasNote}`;
    });
    // Add skill commands if available
    try {
      const { api } = await import("./api");
      const skills = (await api.getSkills().catch(() => null)) as Array<Record<string, unknown>> | null;
      if (skills && skills.length) {
        entries.push("");
        entries.push(`Skills (${skills.length}):`);
        for (const s of skills) {
          const n = String(s.name ?? s.slug ?? "skill");
          const d = String(s.description ?? "");
          entries.push(`/${n} — ${d}`);
        }
      }
    } catch {}
    const totalPages = Math.max(1, Math.ceil(entries.length / pageSize));
    const clampedPage = Math.max(1, Math.min(page, totalPages));
    const start = (clampedPage - 1) * pageSize;
    const slice = entries.slice(start, start + pageSize);
    const header = `Commands — page ${clampedPage}/${totalPages} (total ${entries.length}):`;
    const nav: string[] = [];
    if (clampedPage > 1) nav.push(`prev: /commands ${clampedPage - 1}`);
    if (clampedPage < totalPages) nav.push(`next: /commands ${clampedPage + 1}`);
    const navLine = nav.length ? `\n${nav.join(" | ")}` : "";
    const outOfRange = page !== clampedPage ? `\n(requested page ${page} → showing ${clampedPage})` : "";
    sys([header, "", ...slice, navLine, outOfRange].filter(Boolean).join("\n"));
    return "done";
  }

  if (canonical === "version") {
    try {
      const { api } = await import("./api");
      const st = (await api.getStatus().catch(() => null)) as Record<string, unknown> | null;
      if (st?.version) {
        sys(`Shiva Agent v${String(st.version)}`);
        return "done";
      }
      const stats = (await api.getSystemStats().catch(() => null)) as Record<string, unknown> | null;
      const v = (stats as Record<string, unknown> | null)?.shiva_version ?? (stats as Record<string, unknown> | null)?.version;
      if (v) {
        sys(`Shiva Agent v${String(v)}`);
        return "done";
      }
    } catch {}
    sys(`Shiva Agent — version unknown (gateway offline)`);
    return "done";
  }

  if (canonical === "profile") {
    try {
      const { api } = await import("./api");
      const active = (await api.getActiveProfile().catch(() => null)) as Record<string, unknown> | null;
      const st = (await api.getStatus().catch(() => null)) as Record<string, unknown> | null;
      const cfg = (await api.getConfig().catch(() => null)) as Record<string, unknown> | null;
      const profileName = String((active as Record<string, unknown> | null)?.active ?? (active as Record<string, unknown> | null)?.name ?? (cfg as Record<string, unknown> | null)?.profile ?? "default");
      const home = String((st as Record<string, unknown> | null)?.shiva_home ?? (cfg as Record<string, unknown> | null)?.home ?? "~/.shiva");
      // Try to get display label if available
      sys(`Profile: ${profileName}\nHome: ${home}`);
      return "done";
    } catch {
      sys(`Profile: default\nHome: ~/.shiva`);
      return "done";
    }
  }

  if (canonical === "bundles") {
    try {
      const { api } = await import("./api");
      const skills = (await api.getSkills().catch(() => null)) as Array<Record<string, unknown>> | null;
      if (skills && skills.length) {
        const lines = [`Skill Bundles — ${skills.length} skills installed:`];
        // Grouping not available locally, just list skills as bundles fallback
        for (const s of skills.slice(0, 15)) {
          const n = String(s.name ?? s.slug ?? "skill");
          const d = String(s.description ?? "");
          lines.push(`/${n} — ${d}`);
        }
        if (skills.length > 15) lines.push(`... and ${skills.length - 15} more`);
        lines.push("Invoke a bundle with /<slug> to load all its skills.");
        sys(lines.join("\n"));
        return "done";
      }
    } catch {}
    sys(`No skill bundles installed.\nCreate one with: shiva bundles create <name> --skill <s1> --skill <s2>\nDirectory: ~/.shiva/bundles`);
    return "done";
  }

  if (canonical === "egress") {
    const sub = arg.trim().toLowerCase();
    if (sub && sub !== "status") {
      sys(`usage: /egress [status]`);
      return "done";
    }
    try {
      const { api } = await import("./api");
      const cfg = (await api.getConfig().catch(() => null)) as Record<string, unknown> | null;
      const egress = (cfg as Record<string, unknown> | null)?.egress ?? (cfg as Record<string, unknown> | null)?.proxy ?? null;
      if (egress && typeof egress === "object") {
        sys(`Egress proxy status:\n${JSON.stringify(egress, null, 2)}`);
        return "done";
      }
      const st = (await api.getStatus().catch(() => null)) as Record<string, unknown> | null;
      if (st?.gateway_running) {
        sys(`Egress proxy: gateway running — Docker egress status unavailable offline. Check gateway logs.`);
        return "done";
      }
    } catch {}
    sys(`Egress proxy: unavailable (gateway offline)\nDocker egress proxy status requires gateway.`);
    return "done";
  }

  if (canonical === "lightning" || name.toLowerCase().includes("lightning")) {
    sys(`Agent Lightning — use: /lightning status, /lightning export <path>, /lightning compare <before> <after>\nGateway will handle when online. Local status: collection disabled (enable in config.yaml)`);
    return "done";
  }

  return null;
}

export function parseSlash(command: string): { name: string; arg: string } {
  const m = command.replace(/^\/+/, "").match(/^(\S+)\s*(.*)$/);
  return m ? { name: m[1], arg: m[2].trim() } : { name: "", arg: "" };
}

function parseCommandDispatch(raw: unknown): CommandDispatchResponse | null {
  if (!raw || typeof raw !== "object") return null;

  const r = raw as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);

  switch (r.type) {
    case "exec":
    case "plugin":
      return { type: r.type, output: str(r.output) };

    case "alias":
      return typeof r.target === "string"
        ? { type: "alias", target: r.target }
        : null;

    case "skill":
      return typeof r.name === "string"
        ? { type: "skill", name: r.name, message: str(r.message) }
        : null;

    case "send":
      return typeof r.message === "string"
        ? { type: "send", message: r.message }
        : null;

    default:
      return null;
  }
}
