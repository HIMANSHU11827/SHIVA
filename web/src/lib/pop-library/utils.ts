// Shared utilities for the pop library
import type { PopDefinition } from "./types";

export function normalizeKind(kind: string): string {
  return kind.toLowerCase().trim();
}

export function getPopLabel(def: PopDefinition): string {
  return def.label || def.kind;
}

export function isTimerPop(def: PopDefinition): boolean {
  return def.defaultLifetime === "timer";
}

export function isPermanentPop(def: PopDefinition): boolean {
  return def.defaultLifetime === "permanent";
}

export function shouldAutoPin(def: PopDefinition): boolean {
  return def.autoPin === true;
}
