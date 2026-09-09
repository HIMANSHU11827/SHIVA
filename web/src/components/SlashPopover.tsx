import type { SlashGateway } from "@/lib/slashExec";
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

      // Only "remember" a slash prefix once the gateway is available, so a
      // command typed while still connecting still populates once `gw` arrives.
      if (!gw) return;
      if (!trimmed.startsWith("/") || trimmed === lastInputRef.current) {
        if (!trimmed.startsWith("/")) lastInputRef.current = "";
        return;
      }
      lastInputRef.current = trimmed;

      const timer = window.setTimeout(async () => {
        if (lastInputRef.current !== trimmed) return;
        try {
          const r = await gw.request<CompletionResponse>("complete.slash", {
            text: trimmed,
          });
          if (lastInputRef.current !== trimmed) return;
          setItems(r?.items ?? []);
          setReplaceFrom(r?.replace_from ?? 1);
          setSelected(0);
        } catch {
          if (lastInputRef.current === trimmed) setItems([]);
        }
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
