import type { PopProps } from "../types";
import { useGateway } from "./useGateway";
import "./gateway.css";

export function GatewayPop({ pop, onAction }: PopProps) {
  const { status } = useGateway(pop);
  const dotClass = status.online
    ? "shiva-pop__gateway-dot shiva-pop__gateway-dot--online"
    : "shiva-pop__gateway-dot shiva-pop__gateway-dot--offline";

  return (
    <div className="shiva-pop__widget shiva-pop__widget--gateway">
      <div className="shiva-pop__widget-header shiva-pop__gateway-header">
        <span className={dotClass} aria-hidden="true" />
        <span className="shiva-pop__gateway-title">
          {pop.title || "Gateway"}
        </span>
        <span className="shiva-pop__gateway-state">{status.label}</span>
      </div>
      <div className="shiva-pop__gateway-models">
        {status.modelCount} model{status.modelCount === 1 ? "" : "s"}
      </div>
      {status.models.length > 0 ? (
        <ul className="shiva-pop__gateway-list">
          {status.models.map((model) => (
            <li key={model} className="shiva-pop__gateway-model">
              <button
                type="button"
                onClick={() => onAction(pop.id, `model:${model}`)}
                title={`Use ${model}`}
              >
                {model}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="shiva-pop__gateway-empty">
          {pop.body || "No models announced"}
        </div>
      )}
      <div className="shiva-pop__gateway-actions">
        <button type="button" onClick={() => onAction(pop.id, "ping")}>
          Ping
        </button>
        <button type="button" onClick={() => onAction(pop.id, "refresh")}>
          Refresh
        </button>
      </div>
    </div>
  );
}
