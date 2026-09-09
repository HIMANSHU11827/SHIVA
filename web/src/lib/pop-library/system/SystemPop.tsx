import { useSystemStats } from "./useSystemStats";
import type { PopProps } from "../types";
import "./system.css";

function StatRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="shiva-pop__system-row">
      <div className="shiva-pop__system-row-top">
        <span className="shiva-pop__system-row-label">{label}</span>
        <span className="shiva-pop__system-row-value">{value}%</span>
      </div>
      <div className="shiva-pop__system-row-track">
        <div className="shiva-pop__system-row-fill" style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

export function SystemPop({ pop }: PopProps) {
  const { cpu, ram, swap, live } = useSystemStats(pop.widgetData);
  const waiting = cpu === 0 && ram === 0;

  return (
    <div className="shiva-pop__widget shiva-pop__widget--system shiva-pop__widget--panel">
      <span className="shiva-pop__panel-corner shiva-pop__panel-corner--tl" aria-hidden="true" />
      <span className="shiva-pop__panel-corner shiva-pop__panel-corner--tr" aria-hidden="true" />
      <span className="shiva-pop__panel-corner shiva-pop__panel-corner--bl" aria-hidden="true" />
      <span className="shiva-pop__panel-corner shiva-pop__panel-corner--br" aria-hidden="true" />
      <div className="shiva-pop__system-header">
        <span className="shiva-pop__system-title">СИСТЕМА</span>
        {live ? <span className="shiva-pop__system-live">LIVE</span> : null}
      </div>
      <StatRow label="CPU" value={cpu} />
      <StatRow label="RAM" value={ram} />
      {swap > 0 ? <StatRow label="SWAP" value={swap} /> : null}
      {waiting ? (
        <div className="shiva-pop__system-waiting">Waiting for telemetry…</div>
      ) : null}
    </div>
  );
}
