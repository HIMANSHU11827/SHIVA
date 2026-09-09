import { useEffect, useState } from "react";
import { formatDate, formatDialParts, formatTime, type DialParts } from "./clock-engine";

interface UseClockResult {
  now: Date;
  timeText: string;
  dateText: string;
  dial: DialParts;
}

export function useClock(): UseClockResult {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, []);

  return { now, timeText: formatTime(now), dateText: formatDate(now), dial: formatDialParts(now) };
}
