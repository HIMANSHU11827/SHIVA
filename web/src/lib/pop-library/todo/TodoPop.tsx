import { Plus, X } from "lucide-react";
import { useTodo } from "./useTodo";
import { countDone } from "./todo-engine";
import type { PopProps } from "../types";
import "./todo.css";

export function TodoPop({ pop, onAction }: PopProps) {
  const { items, draft, setDraft, add, toggle, remove } = useTodo(pop.widgetData);
  const done = countDone(items);

  const handleAdd = () => {
    add();
    onAction(pop.id, "add-item");
  };

  const handleToggle = (id: string) => {
    toggle(id);
    onAction(pop.id, "toggle-item");
  };

  const handleRemove = (id: string) => {
    remove(id);
    onAction(pop.id, "remove-item");
  };

  return (
    <div className="shiva-pop__widget shiva-pop__widget--todo">
      <div className="shiva-pop__todo-hero">
        <svg viewBox="0 0 36 36" className="shiva-pop__todo-ring" role="img" aria-label={`${done} of ${items.length} tasks done`}>
          <circle cx="18" cy="18" r="15.5" className="shiva-pop__todo-ring-bg" />
          <circle
            cx="18"
            cy="18"
            r="15.5"
            className="shiva-pop__todo-ring-fg"
            strokeDasharray="97.4"
            strokeDashoffset={items.length === 0 ? 97.4 : 97.4 * (1 - done / items.length)}
            transform="rotate(-90 18 18)"
          />
        </svg>
        <span className="shiva-pop__todo-hero-count">{done}/{items.length}</span>
        <span className="shiva-pop__todo-hero-label">TASKS DONE</span>
      </div>
      <div className="shiva-pop__todo-input-row">
        <input
          type="text"
          className="shiva-pop__todo-input"
          placeholder="Add item..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAdd();
          }}
          aria-label="New task"
        />
        <button type="button" className="shiva-pop__todo-add" onClick={handleAdd} aria-label="Add task">
          <Plus aria-hidden="true" />
        </button>
      </div>
      {items.length === 0 ? (
        <div className="shiva-pop__todo-empty">No tasks yet — add one above.</div>
      ) : (
        <ul className="shiva-pop__todo-list">
          {items.map((item) => (
            <li
              key={item.id}
              className={`shiva-pop__todo-item${item.done ? " shiva-pop__todo-item--done" : ""}`}
            >
              <input
                type="checkbox"
                checked={item.done}
                onChange={() => handleToggle(item.id)}
                aria-label={item.text}
              />
              <span className="shiva-pop__todo-text">{item.text}</span>
              <button
                type="button"
                className="shiva-pop__todo-remove"
                onClick={() => handleRemove(item.id)}
                aria-label={`Remove ${item.text}`}
              >
                <X aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
