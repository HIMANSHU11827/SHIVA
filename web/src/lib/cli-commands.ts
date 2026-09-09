/**
 * CLI Command Registry — COPIED FROM shiva_cli/commands.py
 * Direction: CLI → Web UI (not reverse)
 * Single source: shiva_cli/commands.py COMMAND_REGISTRY
 * Web now has same slash behavior as CLI — same names, aliases, help, autocomplete
 * Keep in sync when shiva_cli/commands.py changes
 */

export interface CommandDef {
  name: string;
  description: string;
  category: string;
  aliases?: string[];
  args_hint?: string;
  subcommands?: string[];
  cli_only?: boolean;
  gateway_only?: boolean;
}

export const COMMAND_REGISTRY: CommandDef[] = [
  { name: "start", description: "Acknowledge platform start pings without a reply", category: "Session", gateway_only: true },
  { name: "new", description: "Start a new session (fresh session ID + history)", category: "Session", aliases: ["reset"], args_hint: "[name]" },
  { name: "topic", description: "Enable or inspect Telegram DM topic sessions", category: "Session", args_hint: "[off|help|session-id]", gateway_only: true },
  { name: "clear", description: "Clear screen and start a new session", category: "Session", cli_only: true },
  { name: "redraw", description: "Force a full UI repaint (recovers from terminal drift)", category: "Session", cli_only: true },
  { name: "history", description: "Show conversation history", category: "Session", cli_only: true },
  { name: "save", description: "Export the current conversation (bare /save shows usage)", category: "Session", args_hint: "<json|md|html> [filename] [redact]" },
  { name: "retry", description: "Retry the last message (resend to agent)", category: "Session" },
  { name: "prompt", description: "Compose your next prompt in $EDITOR (markdown), then send it", category: "Session", aliases: ["compose"], args_hint: "[initial text]", cli_only: true },
  { name: "undo", description: "Back up N user turns and re-prompt (default 1)", category: "Session", args_hint: "[N]" },
  { name: "title", description: "Set a title for the current session", category: "Session", args_hint: "[name]" },
  { name: "handoff", description: "Hand off this session to a messaging platform (Telegram, Discord, etc.)", category: "Session", args_hint: "<platform>", cli_only: true },
  { name: "branch", description: "Branch the current session (explore a different path)", category: "Session", aliases: ["fork"], args_hint: "[name]" },
  { name: "worktree", description: "Show, list, create, or prune isolated git worktrees", category: "Session", args_hint: "[new [name]|list|prune [--dry-run]]", subcommands: ["new", "list", "prune"], cli_only: true },
  { name: "compress", description: "Compress conversation context (add 'here [N]' to keep recent N turns; --preview shows what would happen)", category: "Session", aliases: ["compact"], args_hint: "[here [N] | focus topic | --preview|--dry-run]" },
  { name: "rollback", description: "List or restore filesystem checkpoints (restores keep your hand-edits; --all overrides)", category: "Session", args_hint: "[number] [--all]" },
  { name: "snapshot", description: "Create or restore state snapshots of Shiva config/state", category: "Session", aliases: ["snap"], args_hint: "[create|restore <id>|prune]", cli_only: true },
  { name: "export", description: "Export a profile (config, skills, theme) to a shareable archive", category: "Configuration", args_hint: "[profile] [-o output.tar.gz]", cli_only: true },
  { name: "import", description: "Import a shared profile archive as a new profile", category: "Configuration", args_hint: "<archive.tar.gz> [--name <name>]", cli_only: true },
  { name: "stop", description: "Kill all running background processes", category: "Session" },
  { name: "pause", description: "Pause new work globally (emergency stop); '/pause off' resumes", category: "Session", args_hint: "[reason | off]", gateway_only: true },
  { name: "approve", description: "Approve a pending dangerous command", category: "Session", args_hint: "[session|always]", gateway_only: true },
  { name: "deny", description: "Deny a pending dangerous command (optionally with a reason)", category: "Session", args_hint: "[all] [reason]", gateway_only: true },
  { name: "background", description: "Run a prompt in the background", category: "Session", aliases: ["bg", "btw"], args_hint: "<prompt>" },
  { name: "agents", description: "Show active agents and running tasks", category: "Session", aliases: ["tasks"] },
  { name: "journey", description: "Open the learning journey timeline", category: "Session", aliases: ["learning", "memory-graph"], args_hint: "[list|delete <id>|edit <id>]", subcommands: ["list", "delete", "edit"], cli_only: true },
  { name: "queue", description: "Queue a prompt for the next turn (doesn't interrupt)", category: "Session", aliases: ["q"], args_hint: "<prompt>" },
  { name: "steer", description: "Inject a message after the next tool call without interrupting", category: "Session", args_hint: "<prompt>" },
  { name: "goal", description: "Set a standing goal Shiva works on across turns until achieved", category: "Session", args_hint: "[text | draft <text> | show | gate add <cmd> | pause | resume | clear | status | wait <pid> | unwait]" },
  { name: "heartbeat", description: "Set a recurring prompt that re-enters this session when idle", category: "Session", aliases: ["hb"], args_hint: "[every <interval> <prompt> | status | pause | resume | clear]", subcommands: ["status", "pause", "resume", "clear"] },
  { name: "refine", description: "Review this conversation now and save lessons to memory/skills", category: "Session", args_hint: "[focus instructions]" },
  { name: "review", description: "Spawn an independent subagent to review the work just discussed (PR, code, docs)", category: "Session", args_hint: "[review instructions]" },
  { name: "loop", description: "Re-run a prompt on a recurring interval in this session", category: "Session", aliases: ["proactive"], args_hint: "[interval] <prompt> [--times N] [--until <condition>] | status | pause | resume | stop" },
  { name: "moa", description: "Run one prompt through the default Mixture of Agents preset, then restore your model", category: "Session", args_hint: "<prompt>" },
  { name: "subgoal", description: "Add or manage extra criteria on the active goal", category: "Session", args_hint: "[text | remove N | clear]" },
  { name: "status", description: "Show session, model, token, and context info", category: "Session" },
  { name: "egress", description: "Show Docker egress proxy status", category: "Session", args_hint: "[status]", subcommands: ["status"] },
  { name: "context", description: "Show detailed context window view with usage gauge, category breakdown, compression stats, and throughput", category: "Session", aliases: ["ctx"], args_hint: "[all]", subcommands: ["all"] },
  { name: "whoami", description: "Show your slash command access (admin / user)", category: "Info" },
  { name: "profile", description: "Show active profile name and home directory", category: "Info" },
  { name: "sethome", description: "Set this chat as the home channel", category: "Session", aliases: ["set-home"], gateway_only: true },
  { name: "resume", description: "Resume a previously-named session", category: "Session", args_hint: "[name]" },
  { name: "sessions", description: "Browse and resume previous sessions", category: "Session" },
  { name: "config", description: "Show current configuration", category: "Configuration", cli_only: true },
  { name: "model", description: "Switch model (session-scoped; --global to persist)", category: "Configuration", args_hint: "[model] [--provider name] [--global|--session] [--refresh]" },
  { name: "codex-runtime", description: "Toggle codex app-server runtime for OpenAI/Codex models", category: "Configuration", aliases: ["codex_runtime"], args_hint: "[auto|codex_app_server]" },
  { name: "personality", description: "Set a predefined personality", category: "Configuration", args_hint: "[name]" },
  { name: "statusbar", description: "Toggle the context/model status bar", category: "Configuration", aliases: ["sb"], cli_only: true },
  { name: "battery", description: "Toggle a color-coded battery indicator in the status bar", category: "Configuration", args_hint: "[on|off|status]", subcommands: ["on", "off", "status"], cli_only: true },
  { name: "timestamps", description: "Toggle [HH:MM] timestamps on messages and /history", category: "Configuration", aliases: ["ts"], args_hint: "[on|off|status]", subcommands: ["on", "off", "status"], cli_only: true },
  { name: "diff", description: "Show git changes in the working directory", category: "Info", args_hint: "[staged|all|session] [--stat] [path...]", subcommands: ["staged", "all", "session"] },
  { name: "verbose", description: "Cycle tool progress display: off -> new -> all -> verbose", category: "Configuration", cli_only: true },
  { name: "focus", description: "Toggle focus view — show only your prompt and the final response", category: "Configuration", args_hint: "[on|off|status]", subcommands: ["on", "off", "status"], cli_only: true },
  { name: "footer", description: "Toggle gateway runtime-metadata footer on final replies", category: "Configuration", args_hint: "[on|off|status]", subcommands: ["on", "off", "status"] },
  { name: "yolo", description: "Toggle YOLO mode (skip all dangerous command approvals)", category: "Configuration" },
  { name: "approvals", description: "Show or set the persistent dangerous-command approval mode", category: "Configuration", args_hint: "[manual|smart|off]", subcommands: ["manual", "smart", "off"] },
  { name: "reasoning", description: "Manage reasoning effort and display", category: "Configuration", args_hint: "[level|show|hide|full|clamp] [--global]", subcommands: ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra", "show", "hide", "on", "off", "full", "clamp", "--global"] },
  { name: "fast", description: "Toggle fast mode — OpenAI Priority Processing / Anthropic Fast Mode (Normal/Fast)", category: "Configuration", args_hint: "[normal|fast|status] [--global]", subcommands: ["normal", "fast", "status", "on", "off", "--global"] },
  { name: "skin", description: "Show or change the display skin/theme", category: "Configuration", args_hint: "[name]", cli_only: true },
  { name: "indicator", description: "Pick the TUI busy-indicator style", category: "Configuration", args_hint: "[ascii|emoji|kaomoji|unicode]", subcommands: ["ascii", "emoji", "kaomoji", "unicode"], cli_only: true },
  { name: "voice", description: "Toggle voice mode", category: "Configuration", args_hint: "[on|off|tts|status]", subcommands: ["on", "off", "tts", "status"] },
  { name: "wake", description: "Toggle the 'Hey Shiva's wake word listener", category: "Configuration", args_hint: "[on|off|status]", subcommands: ["on", "off", "status"], cli_only: true },
  { name: "busy", description: "Control what Enter does while Shiva is working", category: "Configuration", args_hint: "[queue|steer|interrupt|status]", subcommands: ["queue", "steer", "interrupt", "status"], cli_only: true },
  { name: "tools", description: "Manage tools: /tools [list|disable|enable] [name...]", category: "Tools & Skills", args_hint: "[list|disable|enable] [name...]", cli_only: true },
  { name: "toolsets", description: "List available toolsets", category: "Tools & Skills", cli_only: true },
  { name: "skills", description: "Search, install, inspect, or manage skills", category: "Tools & Skills", subcommands: ["search", "browse", "inspect", "install", "audit", "pending", "approve", "reject", "diff", "approval"], cli_only: true },
  { name: "memory", description: "Review pending memory writes / toggle the approval gate", category: "Tools & Skills", args_hint: "[pending|approve|reject|approval] [id|on|off]", subcommands: ["pending", "approve", "reject", "approval"] },
  { name: "bundles", description: "List skill bundles (aliases /<name> for multiple skills)", category: "Tools & Skills" },
  { name: "pet", description: "Toggle or adopt a petdex mascot (/pet, /pet list, /pet <slug>)", category: "Tools & Skills", args_hint: "[toggle|list|scale <n>|<slug>]", subcommands: ["toggle", "list", "scale", "off"], cli_only: true },
  { name: "hatch", description: "Generate a new petdex pet from a description", category: "Tools & Skills", aliases: ["generate-pet"], args_hint: "[description]", cli_only: true },
  { name: "learn", description: "Learn a reusable skill from anything you describe (dirs, URLs, this chat, notes)", category: "Tools & Skills", args_hint: "<what to learn from>" },
  { name: "init", description: "Generate or update AGENTS.md project instructions from a repo scan", category: "Tools & Skills", args_hint: "[notes]" },
  { name: "cron", description: "Manage scheduled tasks", category: "Tools & Skills", args_hint: "[subcommand]", subcommands: ["list", "add", "create", "edit", "pause", "resume", "run", "remove"], cli_only: true },
  { name: "suggestions", description: "Review suggested automations (accept/dismiss)", category: "Tools & Skills", aliases: ["suggest"], args_hint: "[accept|dismiss N | catalog]", subcommands: ["accept", "dismiss", "catalog", "clear"] },
  { name: "blueprint", description: "Set up an automation from a blueprint template", category: "Tools & Skills", aliases: ["bp"], args_hint: "[name] [slot=value ...]" },
  { name: "curator", description: "Background skill maintenance (status, run, pin, archive, list-archived)", category: "Tools & Skills", args_hint: "[subcommand]", subcommands: ["status", "run", "pause", "resume", "pin", "unpin", "restore", "list-archived"] },
  { name: "kanban", description: "Multi-profile collaboration board (tasks, links, comments)", category: "Tools & Skills", args_hint: "[subcommand]", subcommands: ["init", "boards", "create", "list", "ls", "show", "assign", "reclaim", "reassign", "diagnostics", "diag", "link", "unlink", "claim", "comment", "complete", "edit", "block", "unblock", "archive", "tail", "dispatch", "stats", "notify-subscribe", "notify-list", "notify-unsubscribe", "log", "runs", "heartbeat", "assignees", "context", "specify", "gc"] },
  { name: "reload", description: "Reload .env variables into the running session", category: "Tools & Skills", cli_only: true },
  { name: "reload-mcp", description: "Reload MCP servers from config", category: "Tools & Skills", aliases: ["reload_mcp"] },
  { name: "reload-skills", description: "Re-scan ~/.shiva/skills/ for newly installed or removed skills", category: "Tools & Skills", aliases: ["reload_skills"] },
  { name: "browser", description: "Connect browser tools to your live Chromium-family browser via CDP, or switch to Browser Use mode", category: "Tools & Skills", args_hint: "[connect|disconnect|status|use]", subcommands: ["connect", "disconnect", "status", "use"], cli_only: true },
  { name: "plugins", description: "List installed plugins and their status", category: "Tools & Skills", cli_only: true },
  { name: "commands", description: "Browse all commands and skills (paginated)", category: "Info", args_hint: "[page]", gateway_only: true },
  { name: "help", description: "Show available commands (/help skills lists skill commands, /help <text> filters)", category: "Info", args_hint: "[skills|<filter>]" },
  { name: "palette", description: "Open the fuzzy command palette (also Ctrl+P)", category: "Info", cli_only: true },
  { name: "restart", description: "Gracefully restart the gateway after draining active runs", category: "Session", gateway_only: true },
  { name: "usage", description: "Show token usage and rate limits; `reset` redeems a banked Codex limit reset", category: "Info", args_hint: "[reset [--force]]" },
  { name: "subscription", description: "View your Nous plan and change it in the browser", category: "Info", aliases: ["upgrade"], cli_only: true },
  { name: "topup", description: "Show your Nous balance and manage billing on the portal", category: "Info" },
  { name: "insights", description: "Show usage insights and analytics", category: "Info", args_hint: "[days]" },
  { name: "platforms", description: "Show gateway/messaging platform status", category: "Info", aliases: ["gateway"], cli_only: true },
  { name: "platform", description: "Pause, resume, or list a failing gateway platform", category: "Info", args_hint: "<pause|resume|list> [name]", gateway_only: true },
  { name: "copy", description: "Copy the last assistant response to clipboard", category: "Info", args_hint: "[number]", cli_only: true },
  { name: "paste", description: "Attach clipboard image from your clipboard", category: "Info", cli_only: true },
  { name: "image", description: "Attach a local image file for your next prompt", category: "Info", args_hint: "<path>", cli_only: true },
  { name: "update", description: "Update Shiva Agent to the latest version", category: "Info" },
  { name: "version", description: "Show Shiva Agent version", category: "Info", aliases: ["v"] },
  { name: "debug", description: "Upload debug report (system info + logs) and get shareable links", category: "Info", args_hint: "[nous|local]" },
  { name: "quit", description: "Exit the CLI (use --delete to also remove session history)", category: "Exit", aliases: ["exit"], args_hint: "[--delete]", cli_only: true },
  { name: "lightning", description: "Agent Lightning: status|export|compare", category: "Info", aliases: ["agent-lightning"], args_hint: "[status|export|compare]", subcommands: ["status","export","compare"] },
];

const lookup = new Map<string, CommandDef>();
for (const cmd of COMMAND_REGISTRY) {
  lookup.set(cmd.name.toLowerCase(), cmd);
  for (const a of cmd.aliases ?? []) lookup.set(a.toLowerCase(), cmd);
}

export function resolveCommand(name: string): CommandDef | undefined {
  return lookup.get(name.toLowerCase().replace(/^\//, ""));
}

export function isGatewayKnown(name: string): boolean {
  const cmd = resolveCommand(name);
  if (!cmd) return false;
  return !cmd.cli_only;
}

export const ALL_SLASH_NAMES = COMMAND_REGISTRY.flatMap(c => [c.name, ...(c.aliases ?? [])]).map(n => `/${n}`);
