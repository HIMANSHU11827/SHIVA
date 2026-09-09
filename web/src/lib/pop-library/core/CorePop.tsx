import { ShivaCore } from "@/components/ShivaCore";
import { useCore } from "./useCore";
import type { PopProps } from "../types";
import "./core.css";

export function CorePop({ pop }: PopProps) {
  const { state, processing, activeSessions, cpuLoad, caption } = useCore(pop.widgetData);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--core">
      <div className="shiva-pop__core-stage">
        <ShivaCore
          activeSessions={activeSessions}
          cpuLoad={cpuLoad}
          processing={processing}
          state={state}
        />
      </div>
      <div className="shiva-pop__core-caption">{pop.body || caption}</div>
    </div>
  );
}
