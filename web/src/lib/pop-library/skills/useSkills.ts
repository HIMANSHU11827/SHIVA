import { useMemo } from "react";
import { normalizeSkills } from "./skills-engine";
import type { PopProps } from "../types";

export function useSkills(pop: PopProps["pop"]) {
  const skills = useMemo(
    () => normalizeSkills(pop.widgetData?.["skills"] ?? pop.widgetData?.["items"]),
    [pop.widgetData],
  );
  const count = skills.length;

  return { skills, count };
}
