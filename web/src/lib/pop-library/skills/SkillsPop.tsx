import type { PopProps } from "../types";
import { useSkills } from "./useSkills";
import "./skills.css";

export function SkillsPop({ pop, onAction }: PopProps) {
  const { skills, count } = useSkills(pop);

  return (
    <div className="shiva-pop__widget shiva-pop__widget--skills">
      <div className="shiva-pop__micro-head">
        <span className="shiva-pop__micro-glyph" aria-hidden="true">
          &#10022;
        </span>
        <span className="shiva-pop__micro-label">SKILLS</span>
        <span className="shiva-pop__micro-count">{count}</span>
      </div>
      {skills.length === 0 ? (
        <div className="shiva-pop__skills-empty">No skills loaded yet</div>
      ) : (
        <ul className="shiva-pop__skills-list">
          {skills.map((skill) => (
            <li key={skill.name} className="shiva-pop__skills-row">
              <button
                type="button"
                className="shiva-pop__skills-button"
                onClick={() => onAction(pop.id, `skills:${skill.name}`)}
              >
                <span
                  className="shiva-pop__skills-twinkle"
                  aria-hidden="true"
                >
                  &#10022;
                </span>
                {skill.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
