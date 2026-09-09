export interface TodoItem {
  id: string;
  text: string;
  done: boolean;
}

let todoCounter = 0;

function nextId(prefix: string): string {
  todoCounter += 1;
  return `${prefix}-${Date.now()}-${todoCounter}`;
}

export function createTodoItem(text: string): TodoItem | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  return { id: nextId("todo"), text: trimmed, done: false };
}

export function addTodo(items: TodoItem[], text: string): TodoItem[] {
  const item = createTodoItem(text);
  if (item === null) return items;
  return [...items, item];
}

export function toggleTodo(items: TodoItem[], id: string): TodoItem[] {
  let changed = false;
  const next = items.map((item) => {
    if (item.id !== id) return item;
    changed = true;
    return { ...item, done: !item.done };
  });
  return changed ? next : items;
}

export function removeTodo(items: TodoItem[], id: string): TodoItem[] {
  const next = items.filter((item) => item.id !== id);
  return next.length === items.length ? items : next;
}

export function normalizeItems(raw: unknown): TodoItem[] {
  if (!Array.isArray(raw)) return [];
  const out: TodoItem[] = [];
  for (const entry of raw) {
    if (typeof entry === "string") {
      const item = createTodoItem(entry);
      if (item !== null) out.push(item);
      continue;
    }
    if (typeof entry === "object" && entry !== null) {
      const e = entry as { id?: unknown; text?: unknown; label?: unknown; done?: unknown };
      const text =
        typeof e.text === "string" ? e.text : typeof e.label === "string" ? e.label : "";
      if (!text.trim()) continue;
      out.push({
        id: typeof e.id === "string" && e.id ? e.id : nextId("todo"),
        text: text.trim(),
        done: e.done === true,
      });
    }
  }
  return out;
}

export function countDone(items: TodoItem[]): number {
  return items.filter((item) => item.done).length;
}
