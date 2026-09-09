import type { PopDefinition } from "../types";

export const todo: PopDefinition = {
  kind: "todo",
  shape: "list",
  label: "Todo",
  icon: "ListTodo",
  number: "19",
  defaultSize: "md",
  pinnable: true,
  popout: false,
  defaultLifetime: "permanent",
  autoPin: true,
  gatherKey: "todo",
  theme: {
    bg: "rgba(6,26,16,0.94)",
    border: "rgba(34,197,94,0.45)",
    glow: "rgba(34,197,94,0.15)",
    accent: "#22c55e",
    text: "#e8ffee",
    muted: "#86efac",
  },
  controls: [
    { id: "input", label: "Add item...", kind: "input", action: "add-item", placeholder: "Add item..." },
    { id: "add", label: "Add", kind: "button", tone: "success", action: "add-item" },
  ],
};

export { TodoPop } from "./TodoPop";
export { useTodo } from "./useTodo";
