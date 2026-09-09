import { useCallback, useState } from "react";
import { getSearchQuery } from "./search-engine";

export function useSearch(widgetData: Record<string, unknown> | undefined, body: string) {
  const [query, setQuery] = useState<string>(() => getSearchQuery(widgetData, body));

  const handleQuery = useCallback((value: string) => {
    setQuery(value);
  }, []);

  return { query, handleQuery };
}
