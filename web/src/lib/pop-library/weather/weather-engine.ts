export interface WeatherSnapshot {
  temperatureC: number;
  weatherCode: number;
  latitude: number;
  longitude: number;
}

export const DEFAULT_LATITUDE = 28.61;
export const DEFAULT_LONGITUDE = 77.2;

export function buildWeatherUrl(latitude: number, longitude: number): string {
  const params = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "temperature_2m,weather_code",
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

export function describeWeatherCode(code: number): string {
  if (code === 0) return "Clear sky";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Showers";
  if (code >= 95 && code <= 99) return "Thunderstorm";
  return "Unknown";
}

export function iconForWeatherCode(code: number): string {
  if (code === 0 || code === 1) return "☀";
  if (code === 2) return "⛅";
  if (code === 3) return "☁";
  if (code === 45 || code === 48) return "🌫";
  if ((code >= 51 && code <= 57) || (code >= 80 && code <= 82)) return "🌦";
  if (code >= 61 && code <= 67) return "🌧";
  if (code >= 71 && code <= 77) return "🌨";
  if (code >= 95 && code <= 99) return "⛈";
  return "🌡";
}

function toNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function parseCurrentWeather(
  json: unknown,
  latitude: number,
  longitude: number,
): WeatherSnapshot | null {
  if (typeof json !== "object" || json === null) return null;
  const current = (json as { current?: unknown }).current;
  if (typeof current !== "object" || current === null) return null;
  const c = current as { temperature_2m?: unknown; weather_code?: unknown };
  if (typeof c.temperature_2m !== "number" || typeof c.weather_code !== "number") {
    return null;
  }
  return {
    temperatureC: c.temperature_2m,
    weatherCode: c.weather_code,
    latitude: toNumber(latitude, DEFAULT_LATITUDE),
    longitude: toNumber(longitude, DEFAULT_LONGITUDE),
  };
}

export function readCoords(widgetData: Record<string, unknown> | undefined): {
  latitude: number;
  longitude: number;
} {
  const lat = toNumber(
    widgetData?.["latitude"],
    toNumber(widgetData?.["lat"], DEFAULT_LATITUDE),
  );
  const lon = toNumber(
    widgetData?.["longitude"],
    toNumber(widgetData?.["lon"], DEFAULT_LONGITUDE),
  );
  return { latitude: lat, longitude: lon };
}

/** Map a Celsius temp onto a 0..1 arc fill (-20°C empty, 40°C full). */
export function tempToFraction(tempC: number): number {
  if (!Number.isFinite(tempC)) return 0;
  return Math.min(1, Math.max(0, (tempC + 20) / 60));
}
