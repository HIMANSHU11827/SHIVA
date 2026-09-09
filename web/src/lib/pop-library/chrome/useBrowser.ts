import { useCallback, useState } from "react";
import { initialBrowserUrl, normalizeUrl } from "./browser-engine";

export function useBrowser(
  widgetData: Record<string, unknown> | undefined,
  previewUrl: string | undefined,
  body: string,
) {
  const [url, setUrl] = useState<string>(() => initialBrowserUrl(widgetData, previewUrl, body));
  const [draft, setDraft] = useState<string>(url);

  const handleDraft = useCallback((value: string) => {
    setDraft(value);
  }, []);

  const go = useCallback((): string => {
    const next = normalizeUrl(draft);
    if (next !== "") setUrl(next);
    return next;
  }, [draft]);

  return { url, draft, handleDraft, go };
}
