export function useStarter(widgetData?: Record<string, unknown>) {
  const data = widgetData ?? {};
  const title =
    typeof data.title === "string" && data.title.trim() ? data.title : "READY FOR A NEW TASK";
  const hint =
    typeof data.hint === "string" && data.hint.trim()
      ? data.hint
      : "Ask a question, attach a file, or start a voice request.";
  const placeholder =
    typeof data.placeholder === "string" && data.placeholder.trim()
      ? data.placeholder
      : "Ask Shiva anything...";
  return { title, hint, placeholder };
}
