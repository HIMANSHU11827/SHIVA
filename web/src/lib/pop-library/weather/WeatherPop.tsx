import { useWeather } from "./useWeather";
import { describeWeatherCode, iconForWeatherCode, tempToFraction } from "./weather-engine";
import type { PopProps } from "../types";
import "./weather.css";

const ARC_CIRCUMFERENCE = 2 * Math.PI * 44;

export function WeatherPop({ pop, onAction }: PopProps) {
  const { snapshot, loading, offline, lastUpdated, refresh } = useWeather(pop.widgetData);

  const handleRefresh = () => {
    refresh();
    onAction(pop.id, "refresh");
  };

  const showOffline = offline && snapshot === null && !loading;
  const temp = snapshot?.temperatureC;
  const fraction = temp === undefined ? 0 : tempToFraction(temp);
  const arcOffset = ARC_CIRCUMFERENCE * (1 - fraction);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--weather shiva-pop__widget--dial">
      <span className="shiva-pop__weather-cloud shiva-pop__weather-cloud--a" aria-hidden="true" />
      <span className="shiva-pop__weather-cloud shiva-pop__weather-cloud--b" aria-hidden="true" />
      <svg
        viewBox="0 0 100 100"
        className="shiva-pop__weather-ring"
        role="img"
        aria-label={snapshot ? `Temperature ${temp} degrees, ${describeWeatherCode(snapshot.weatherCode)}` : "Weather"}
      >
        <circle cx="50" cy="50" r="44" className="shiva-pop__weather-arc-bg" />
        <circle
          cx="50"
          cy="50"
          r="44"
          className="shiva-pop__weather-arc-fg"
          strokeDasharray={ARC_CIRCUMFERENCE}
          strokeDashoffset={arcOffset}
          transform="rotate(-90 50 50)"
        />
      </svg>
      <div className="shiva-pop__dial-readout">
        {loading && snapshot === null ? (
          <span className="shiva-pop__dial-value">…</span>
        ) : snapshot !== null ? (
          <>
            <span className="shiva-pop__dial-eyebrow" aria-hidden="true">
              {iconForWeatherCode(snapshot.weatherCode)}
            </span>
            <span className="shiva-pop__dial-value">{temp}°</span>
            <span className="shiva-pop__dial-sub">
              {describeWeatherCode(snapshot.weatherCode).toUpperCase()}
            </span>
          </>
        ) : (
          <span className="shiva-pop__dial-value">—</span>
        )}
      </div>
      {showOffline ? (
        <div className="shiva-pop__weather-offline">
          Weather unavailable — check connection and retry.
        </div>
      ) : null}
      {lastUpdated !== null ? (
        <button type="button" className="shiva-pop__weather-updated" onClick={handleRefresh} title="Refresh weather">
          {lastUpdated.toLocaleTimeString()} · REFRESH
        </button>
      ) : (
        <button type="button" className="shiva-pop__weather-refresh" onClick={handleRefresh}>
          Refresh
        </button>
      )}
    </div>
  );
}
