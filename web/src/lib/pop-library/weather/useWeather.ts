import { useCallback, useEffect, useState } from "react";
import {
  buildWeatherUrl,
  describeWeatherCode,
  parseCurrentWeather,
  readCoords,
  type WeatherSnapshot,
} from "./weather-engine";

interface UseWeatherResult {
  snapshot: WeatherSnapshot | null;
  loading: boolean;
  offline: boolean;
  label: string;
  lastUpdated: Date | null;
  refresh: () => void;
}

export function useWeather(widgetData: Record<string, unknown> | undefined): UseWeatherResult {
  const [snapshot, setSnapshot] = useState<WeatherSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [nonce, setNonce] = useState(0);

  const { latitude, longitude } = readCoords(widgetData);

  const refresh = useCallback(() => {
    setNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let settled = false;
    setLoading(true);

    fetch(buildWeatherUrl(latitude, longitude), { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: unknown = await res.json();
        return parseCurrentWeather(json, latitude, longitude);
      })
      .then((parsed) => {
        if (controller.signal.aborted) return;
        settled = true;
        if (parsed === null) {
          setOffline(true);
        } else {
          setSnapshot(parsed);
          setOffline(false);
          setLastUpdated(new Date());
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        settled = true;
        if (err instanceof Error && err.name === "AbortError") return;
        setOffline(true);
      })
      .finally(() => {
        if (!controller.signal.aborted && settled) setLoading(false);
      });

    return () => {
      controller.abort();
    };
  }, [latitude, longitude, nonce]);

  const label =
    snapshot !== null
      ? `${snapshot.temperatureC}°C ${describeWeatherCode(snapshot.weatherCode)}`
      : "Weather unavailable";

  return { snapshot, loading, offline, label, lastUpdated, refresh };
}
