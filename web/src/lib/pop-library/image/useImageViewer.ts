import { useCallback, useState } from "react";
import { getImageUrls } from "./image-engine";

export function useImageViewer(
  widgetData: Record<string, unknown> | undefined,
  previewUrl: string | undefined,
  previewUrl2: string | undefined,
) {
  const images = getImageUrls(widgetData, previewUrl, previewUrl2);
  const [selected, setSelected] = useState(0);

  const select = useCallback((index: number) => {
    setSelected(index);
  }, []);

  const safeIndex = images.length === 0 ? 0 : Math.min(Math.max(0, selected), images.length - 1);
  const current = images.length === 0 ? "" : images[safeIndex];

  return { images, selected: safeIndex, select, current };
}
