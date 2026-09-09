import { Bot, Plus, Send } from "lucide-react";
import { useStarter } from "./useStarter";
import type { PopProps } from "../types";
import "./starter.css";

export function StarterPop({ pop }: PopProps) {
  const { title, hint, placeholder } = useStarter(pop.widgetData);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--starter">
      <span className="shiva-pop__starter-icon" aria-hidden="true">
        <Bot />
      </span>
      <strong className="shiva-pop__starter-title">{pop.body || title}</strong>
      <span className="shiva-pop__starter-hint">{hint}</span>
      <div className="shiva-pop__starter-composer" aria-hidden="true">
        <span className="shiva-pop__starter-add">
          <Plus />
        </span>
        <span className="shiva-pop__starter-placeholder">{placeholder}</span>
        <span className="shiva-pop__starter-send">
          <Send />
        </span>
      </div>
    </div>
  );
}
