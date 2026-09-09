export interface ClockAngles {
  hourDeg: number;
  minuteDeg: number;
  secondDeg: number;
}

export function formatTime(date: Date): string {
  const hours = date.getHours().toString().padStart(2, "0");
  const minutes = date.getMinutes().toString().padStart(2, "0");
  const seconds = date.getSeconds().toString().padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export interface DialParts {
  /** Big numeral, e.g. "02". */
  dayNum: string;
  /** Tiny caps label, e.g. "TUESDAY". */
  weekday: string;
  /** Micro caption, e.g. "SEPTEMBER 2026". */
  monthYear: string;
}

/** Split a date into JARVIS-dial parts: one huge numeral + micro labels. */
export function formatDialParts(date: Date): DialParts {
  const dayNum = date.getDate().toString().padStart(2, "0");
  const weekday = date
    .toLocaleDateString(undefined, { weekday: "long" })
    .toUpperCase();
  const monthYear = date
    .toLocaleDateString(undefined, { month: "long", year: "numeric" })
    .toUpperCase();
  return { dayNum, weekday, monthYear };
}

export function clockAngles(date: Date): ClockAngles {
  const seconds = date.getSeconds() + date.getMilliseconds() / 1000;
  const minutes = date.getMinutes() + seconds / 60;
  const hours = (date.getHours() % 12) + minutes / 60;
  return {
    hourDeg: hours * 30,
    minuteDeg: minutes * 6,
    secondDeg: seconds * 6,
  };
}
