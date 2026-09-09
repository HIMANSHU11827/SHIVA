export function calculate(expression: string): string {
  try {
    const sanitized = expression
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-")
      .replace(/[^0-9+\-*/.()\s]/g, "");
    if (!sanitized.trim()) return "Error";
    const result = Function(`"use strict"; return (${sanitized})`)();
    if (typeof result !== "number" || !Number.isFinite(result)) return "Error";
    return String(result);
  } catch {
    return "Error";
  }
}
