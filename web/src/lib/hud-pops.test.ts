import { describe, expect, it } from "vitest";
import {
  createPopId,
  isTimeQuestion,
  kindFromLabel,
  shouldAutoPin,
  toneForKind,
} from "@/lib/hud-pops";

describe("hud-pops", () => {
  it("creates unique monotonic ids", () => {
    const a = createPopId();
    const b = createPopId();
    expect(a).not.toBe(b);
  });

  it("maps kinds to tones", () => {
    expect(toneForKind("terminal")).toBe("terminal");
    expect(toneForKind("websearch")).toBe("browser");
    expect(toneForKind("memory")).toBe("mem");
    expect(toneForKind("error")).toBe("error");
  });

  it("detects kinds from labels", () => {
    expect(kindFromLabel("Running bash", "tool.start")).toBe("terminal");
    expect(kindFromLabel("Web search", "tool.progress")).toBe("websearch");
    expect(kindFromLabel("Music player", "media.progress")).toBe("music_player");
    expect(kindFromLabel("Reading file", "tool.complete")).toBe("file");
  });

  it("detects greetings / identity / remember for auto-pin", () => {
    expect(shouldAutoPin("hello")).toBe(true);
    expect(shouldAutoPin("my name is Anu")).toBe(true);
    expect(shouldAutoPin("please remember this")).toBe(true);
    expect(shouldAutoPin("what time is it")).toBe(false);
  });

  it("detects time questions", () => {
    expect(isTimeQuestion("what time is it")).toBe(true);
    expect(isTimeQuestion("tell me the current time")).toBe(true);
    expect(isTimeQuestion("what's today's date")).toBe(true);
    expect(isTimeQuestion("hello")).toBe(false);
  });
});
