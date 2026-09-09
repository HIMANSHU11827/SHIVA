export interface TerminalLine {
  role: "input" | "output";
  text: string;
}

const HELP_LINES: readonly string[] = [
  "Available commands:",
  "  help            Show this help",
  "  echo <text>     Print text",
  "  date            Show current date/time",
  "  whoami          Show current user",
  "  pwd             Print working directory",
  "  ls              List known locations",
  "  clear           Clear history",
];

export function isClearCommand(raw: string): boolean {
  return raw.trim().toLowerCase() === "clear";
}

/** Split a command line into argv, honouring single/double quotes. */
export function splitArgs(raw: string): string[] {
  const args: string[] = [];
  let current = "";
  let quote: string | null = null;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i]!;
    if (quote !== null) {
      if (ch === quote) {
        quote = null;
      } else if (ch === "\\" && i + 1 < raw.length && raw[i + 1] === quote) {
        current += raw[i + 1]!;
        i++;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (current.length > 0) {
        args.push(current);
        current = "";
      }
    } else {
      current += ch;
    }
  }
  if (current.length > 0) args.push(current);
  return args;
}

export function parseCommand(raw: string): string[] {
  const argv = splitArgs(raw.trim());
  if (argv.length === 0) return [];
  const cmd = argv[0]!.toLowerCase();
  const rest = argv.slice(1);
  switch (cmd) {
    case "help":
      return [...HELP_LINES];
    case "echo":
      return [rest.join(" ")];
    case "date":
      return [new Date().toString()];
    case "whoami":
      return ["shiva"];
    case "pwd":
      return ["/home/shiva"];
    case "ls":
      return ["pop-library  hud  system  memory"];
    case "clear":
      return [];
    default:
      return [`command not found: ${argv[0]} (try "help")`];
  }
}

export function appendCommand(
  history: TerminalLine[],
  raw: string,
  maxLines = 200,
): TerminalLine[] {
  const next: TerminalLine[] = [...history, { role: "input", text: `$ ${raw}` }];
  for (const line of parseCommand(raw)) {
    next.push({ role: "output", text: line });
  }
  return next.length > maxLines ? next.slice(next.length - maxLines) : next;
}
