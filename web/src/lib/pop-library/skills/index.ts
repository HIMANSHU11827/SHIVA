import type { PopDefinition } from "../types";

export const skills: PopDefinition = {
  kind: "skills",
  shape: "list",
  label: "Skills",
  icon: "Sparkles",
  number: "4",
  defaultSize: "md",
  pinnable: false,
  popout: false,
  defaultLifetime: "temp",
  autoPin: false,
  gatherKey: "skills",
  theme: {
    bg: "rgba(26,20,6,0.94)",
    border: "rgba(250,204,21,0.45)",
    glow: "rgba(250,204,21,0.15)",
    accent: "#facc15",
    text: "#fffbe6",
    muted: "#fde047",
  },
  controls: [],
};

export { SkillsPop } from "./SkillsPop";
export { useSkills } from "./useSkills";
export * from "./skills-engine";
