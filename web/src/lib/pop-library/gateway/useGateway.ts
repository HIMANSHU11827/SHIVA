import { useMemo } from "react";
import { gatewayStatusTone, parseGatewayStatus } from "./gateway-engine";
import type { PopProps } from "../types";

export function useGateway(pop: PopProps["pop"]) {
  const status = useMemo(
    () => parseGatewayStatus(pop.widgetData),
    [pop.widgetData],
  );
  const tone = useMemo(() => gatewayStatusTone(status), [status]);

  return { status, tone };
}
