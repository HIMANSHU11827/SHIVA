import { useClock } from "./useClock";
import type { PopProps } from "../types";
import "./time.css";

const TICK_DEGREES = Array.from({ length: 60 }, (_, i) => i * 6);

export function TimePop({ pop }: PopProps) {
  void pop;
  const { timeText, dial } = useClock();
  const seconds = Number(timeText.slice(6, 8));

  return (
    <div className="shiva-pop__widget shiva-pop__widget--time shiva-pop__widget--dial">
      <div className="shiva-pop__clock-sweep" aria-hidden="true" />
      <svg viewBox="0 0 100 100" className="shiva-pop__clock-face" role="img" aria-label={`Current time ${timeText}, ${dial.weekday} ${dial.dayNum} ${dial.monthYear}`}>
        <circle cx="50" cy="50" r="46" className="shiva-pop__clock-ring" />
        <circle cx="50" cy="50" r="38" className="shiva-pop__clock-ring shiva-pop__clock-ring--inner" />
        {TICK_DEGREES.map((deg) => (
          <line
            key={deg}
            x1="50"
            y1="5"
            x2="50"
            y2={deg % 30 === 0 ? "12" : "9"}
            transform={`rotate(${deg} 50 50)`}
            className={deg % 30 === 0 ? "shiva-pop__clock-tick is-major" : "shiva-pop__clock-tick"}
          />
        ))}
        <line
          x1="50"
          y1="50"
          x2="50"
          y2="8"
          transform={`rotate(${seconds * 6} 50 50)`}
          className="shiva-pop__clock-hand shiva-pop__clock-hand--second"
        />
        <circle cx="50" cy="50" r="2" className="shiva-pop__clock-pin" />
      </svg>
      <div className="shiva-pop__dial-readout">
        <span className="shiva-pop__dial-eyebrow">{dial.weekday}</span>
        <span className="shiva-pop__dial-value">{dial.dayNum}</span>
        <span className="shiva-pop__dial-sub" key={seconds}>
          <span className="shiva-pop__clock-tick-flash">{timeText}</span>
          {" · "}
          {dial.monthYear}
        </span>
      </div>
    </div>
  );
}
