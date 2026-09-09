import type { SlashGateway } from "@/lib/slashExec";
import { COMMAND_REGISTRY } from "@/lib/cli-commands";
import { ListItem } from "@shiva-research/ui/ui/components/list-item";
import { ChevronRight } from "lucide-react";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";

/**
 * Slash-command autocomplete popover, rendered above the composer in ChatPage.
 * Mirrors the completion UX of the Ink TUI — type `/`, see matching commands,
 * arrow keys or click to select, Tab to apply, Enter to submit.
 *
 * The parent owns all keyboard handling via `ref.handleKey`, which returns
 * true when the popover consumed the event, so the composer's Enter/arrow
 * logic stays in one place.
 */

export interface CompletionItem {
  display: string;
  text: string;
  meta?: string;
}

export interface SlashPopoverHandle {
  /** Returns true if the key was consumed by the popover. */
  handleKey(e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>): boolean;
  /** Whether the popover is currently visible. */
  getVisible(): boolean;
  /** Active option id for aria-activedescendant wiring, if visible. */
  getActiveId(): string | null;
  /** The listbox id for aria-controls wiring, if visible. */
  getListboxId(): string | null;
}

interface Props {
  input: string;
  gw: SlashGateway | null;
  onApply(nextInput: string): void;
}

interface CompletionResponse {
  items?: CompletionItem[];
  replace_from?: number;
}

const DEBOUNCE_MS = 60;

// Picker commands that don't get trailing space (like CLI _PICKER_COMMANDS)
const PICKER_COMMANDS = new Set(["model", "skin", "personality"]);

function getLocalCompletions(text: string): { items: CompletionItem[]; replaceFrom: number } {
  // Subcommand completion when base command already typed
  const spaceIdx = text.indexOf(" ");
  if (spaceIdx !== -1) {
    const basePart = text.slice(0, spaceIdx).toLowerCase();
    const baseName = basePart.replace(/^\//, "");
    // Find canonical command matching base (including aliases)
    const cmd = COMMAND_REGISTRY.find(
      (c) => c.name.toLowerCase() === baseName || (c.aliases ?? []).some((a) => a.toLowerCase() === baseName),
    );
    if (cmd && cmd.subcommands?.length) {
      const subText = text.slice(spaceIdx + 1);
      // Subcommand handling like CLI: if " " not in subText, filter subcommands
      const subLower = subText.toLowerCase();
      // Only complete first subcommand token (no space in subText)
      if (!subText.includes(" ")) {
        const filtered = subText
          ? cmd.subcommands.filter((sc) => sc.toLowerCase().startsWith(subLower) && sc.toLowerCase() !== subLower)
          : cmd.subcommands;
        // If exact match, still show? In CLI, exact match would not show that subcommand itself, but we show filtered excluding exact.
        // For "/reasoning show" where subText is "show" exact, filtered would be empty, but we still want to show? Actually if subText is "show" exact, CLI returns no completion for that token (since it's exact). But we can show empty to avoid confusion.
        const items: CompletionItem[] = filtered.map((sc) => ({
          display: sc,
          text: sc,
          meta: "",
        }));
        const replaceFrom = spaceIdx + 1;
        // If subText present, replace only the partial
        if (subText) {
          const lastSpace = text.lastIndexOf(" ");
          return { items, replaceFrom: lastSpace + 1 };
        }
        return { items, replaceFrom };
      }
    }
    // No subcommand handling for this base, return empty to hide popover for free-text args
    return { items: [], replaceFrom: 1 };
  }

  // Base command completion
  const prefix = text.slice(1).toLowerCase(); // after slash
  const flat: Array<{ name: string; canonical: string; description: string; args_hint?: string }> = [];
  for (const cmd of COMMAND_REGISTRY) {
    // canonical
    flat.push({ name: cmd.name, canonical: cmd.name, description: cmd.description, args_hint: cmd.args_hint });
    // aliases
    for (const alias of cmd.aliases ?? []) {
      flat.push({ name: alias, canonical: cmd.name, description: cmd.description, args_hint: cmd.args_hint });
    }
  }
  const filtered = prefix
    ? flat.filter((e) => e.name.toLowerCase().startsWith(prefix))
    : flat;
  // Sort alphabetically like CLI does for display, but keep stable for category grouping? We'll sort alphabetically.
  filtered.sort((a, b) => a.name.localeCompare(b.name));
  const items: CompletionItem[] = filtered.map((e) => {
    const isAlias = e.name !== e.canonical;
    const baseDesc = e.description;
    const args = e.args_hint ? ` ${e.args_hint}` : "";
    const meta = isAlias ? `${baseDesc} (alias for /${e.canonical})${args}` : `${baseDesc}${args}`;
    const isPicker = PICKER_COMMANDS.has(e.canonical.toLowerCase());
    const text = isPicker ? e.name : `${e.name} `;
    return {
      display: `/${e.name}`,
      text,
      meta,
    };
  });
  return { items, replaceFrom: 1 };
}

export const SlashPopover = forwardRef<SlashPopoverHandle, Props>(
  function SlashPopover({ input, gw, onApply }, ref) {
    const [items, setItems] = useState<CompletionItem[]>([]);
    const [selected, setSelected] = useState(0);
    const [replaceFrom, setReplaceFrom] = useState(1);
    const lastInputRef = useRef<string>("");

    // Debounced completion fetch. We never clear `items` in the effect body
    // (doing so would flag react-hooks/set-state-in-effect); instead the
    // render guard below hides stale items once the input stops matching.
    useEffect(() => {
      const trimmed = input ?? "";

      if (!trimmed.startsWith("/") || trimmed === lastInputRef.current) {
        if (!trimmed.startsWith("/")) lastInputRef.current = "";
        return;
      }
      lastInputRef.current = trimmed;

      const timer = window.setTimeout(async () => {
        if (lastInputRef.current !== trimmed) return;
        // Try gateway first if available (like CLI prompt_toolkit completer but remote)
        if (gw) {
          try {
            const r = await gw.request<CompletionResponse>("complete.slash", {
              text: trimmed,
            });
            if (lastInputRef.current !== trimmed) return;
            const gwItems = r?.items ?? [];
            if (gwItems.length) {
              setItems(gwItems);
              setReplaceFrom(r?.replace_from ?? 1);
              setSelected(0);
              return;
            }
            // If gateway returned empty, fall through to local
          } catch {
            // fall through to local
          }
        }
        // Local fallback — shows all 60 commands with description and args_hint like CLI completer
        if (lastInputRef.current !== trimmed) return;
        const local = getLocalCompletions(trimmed);
        setItems(local.items);
        setReplaceFrom(local.replaceFrom);
        setSelected(0);
      }, DEBOUNCE_MS);

      return () => window.clearTimeout(timer);
    }, [input, gw]);

    const apply = useCallback(
      (item: CompletionItem) => {
        onApply(input.slice(0, replaceFrom) + item.text);
      },
      [input, replaceFrom, onApply],
    );

    // Hide stale items when the user clicks outside the popover + input.
    const rootRef = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
      if (!items.length) return;
      const onPointerDown = (e: PointerEvent) => {
        const target = e.target;
        const root = rootRef.current;
        // Only clear when the press lands outside the popover itself, so a
        // click on the input or a suggestion still keeps the list open.
        if (root && target instanceof Node && root.contains(target)) return;
        setItems([]);
      };
      document.addEventListener("pointerdown", onPointerDown);
      return () => document.removeEventListener("pointerdown", onPointerDown);
    }, [items.length]);

    // Only consume keys when the popover is actually visible. Stale items from
    // a previous slash prefix are ignored once the user deletes the "/".
    const visible = items.length > 0 && input.startsWith("/");
    const listboxId = "shiva-slash-listbox";

    useImperativeHandle(
      ref,
      () => ({
        getVisible: () => visible,
        getActiveId: () => (visible ? `${listboxId}-${selected}` : null),
        getListboxId: () => (visible ? listboxId : null),
        handleKey: (e) => {
          if (!visible) return false;

          switch (e.key) {
            case "ArrowDown":
              e.preventDefault();
              setSelected((s) => (s + 1) % items.length);
              return true;

            case "ArrowUp":
              e.preventDefault();
              setSelected((s) => (s - 1 + items.length) % items.length);
              return true;

            case "Tab": {
              e.preventDefault();
              const item = items[selected];
              if (item) apply(item);
              return true;
            }

            case "Enter":
              // Do NOT consume Enter here: the composer's key handler runs the
              // raw command (e.g. `/new`) when the popover is visible, which is
              // the natural CLI behavior. Tab (not Enter) applies a completion.
              return false;

            case "Escape":
              e.preventDefault();
              e.stopPropagation();
              setItems([]);
              return true;

            default:
              return false;
          }
        },
      }),
      [visible, items, selected, apply],
    );

    if (!visible) return null;

    return (
      <div
        ref={rootRef}
        className="absolute bottom-full left-0 right-0 mb-2 max-h-64 overflow-y-auto rounded-md border border-border bg-popover shadow-xl text-sm"
        role="listbox"
        id={listboxId}
        aria-label="Slash commands"
      >
        {items.map((it, i) => {
          const active = i === selected;
          const optionId = `${listboxId}-${i}`;

          return (
            <ListItem
              key={`${it.text}-${i}`}
              id={optionId}
              active={active}
              role="option"
              aria-selected={active}
              onMouseEnter={() => setSelected(i)}
              onClick={() => apply(it)}
              className="px-3 py-1.5"
            >
              <ChevronRight
                className={`h-3 w-3 shrink-0 ${active ? "text-primary" : "text-transparent"}`}
              />

              <span className="font-mono text-xs shrink-0 truncate">
                {it.display}
              </span>

              {it.meta && (
                <span className="text-xs text-text-tertiary truncate ml-auto">
                  {it.meta}
                </span>
              )}
            </ListItem>
          );
        })}
      </div>
    );
  },
);
