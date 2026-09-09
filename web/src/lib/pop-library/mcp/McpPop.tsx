import type { PopProps } from "../types";
import { useMcp } from "./useMcp";
import "./mcp.css";

export function McpPop({ pop, onAction }: PopProps) {
  const { servers, count, onlineCount } = useMcp(pop);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--mcp">
      <div className="shiva-pop__micro-head">
        <span className="shiva-pop__micro-glyph" aria-hidden="true">
          &#10554;
        </span>
        <span className="shiva-pop__micro-label">MCP ONLINE</span>
        <span className="shiva-pop__micro-count">{onlineCount}/{count}</span>
      </div>
      {servers.length === 0 ? (
        <div className="shiva-pop__mcp-empty">No servers connected</div>
      ) : (
        <ul className="shiva-pop__mcp-list">
          {servers.map((server) => (
            <li key={server.name} className="shiva-pop__mcp-row">
              <button
                type="button"
                className="shiva-pop__mcp-server-button"
                onClick={() => onAction(pop.id, `mcp:${server.name}`)}
              >
                <span
                  className={
                    server.online
                      ? "shiva-pop__mcp-dot shiva-pop__mcp-dot--online"
                      : "shiva-pop__mcp-dot shiva-pop__mcp-dot--offline"
                  }
                  aria-hidden="true"
                />
                <span className="shiva-pop__mcp-name">{server.name}</span>
                <span className="shiva-pop__mcp-status">
                  {server.online ? "online" : "offline"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
