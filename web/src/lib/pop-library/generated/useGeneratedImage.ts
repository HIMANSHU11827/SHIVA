import { getGeneratedCard } from "./generated-engine";

export function useGeneratedImage(
  widgetData: Record<string, unknown> | undefined,
  previewUrl: string | undefined,
  title: string,
  body: string,
) {
  return getGeneratedCard(widgetData, previewUrl, title, body);
}
