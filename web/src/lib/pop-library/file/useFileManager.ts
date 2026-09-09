import { useMemo } from "react";
import {
  extractFiles,
  fileBarPercent,
  maxFileCount,
  totalFileCount,
} from "./file-engine";
import type { PopProps } from "../types";

export function useFileManager(pop: PopProps["pop"]) {
  const files = useMemo(
    () => extractFiles(pop.widgetData),
    [pop.widgetData],
  );
  const total = useMemo(() => totalFileCount(files), [files]);
  const max = useMemo(() => maxFileCount(files), [files]);
  const percentFor = (count: number): number =>
    fileBarPercent(count, max);

  return { files, total, max, percentFor };
}
