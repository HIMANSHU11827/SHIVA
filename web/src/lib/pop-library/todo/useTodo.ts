import { useCallback, useState } from "react";
import {
  addTodo,
  normalizeItems,
  removeTodo,
  toggleTodo,
  type TodoItem,
} from "./todo-engine";

interface UseTodoResult {
  items: TodoItem[];
  draft: string;
  setDraft: (value: string) => void;
  add: () => void;
  toggle: (id: string) => void;
  remove: (id: string) => void;
}

export function useTodo(widgetData: Record<string, unknown> | undefined): UseTodoResult {
  const [items, setItems] = useState<TodoItem[]>(() => normalizeItems(widgetData?.["items"]));
  const [draft, setDraft] = useState("");

  const add = useCallback(() => {
    setItems((prev) => {
      const next = addTodo(prev, draft);
      if (next !== prev) setDraft("");
      return next;
    });
  }, [draft]);

  const toggle = useCallback((id: string) => {
    setItems((prev) => toggleTodo(prev, id));
  }, []);

  const remove = useCallback((id: string) => {
    setItems((prev) => removeTodo(prev, id));
  }, []);

  return { items, draft, setDraft, add, toggle, remove };
}
