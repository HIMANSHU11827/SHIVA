import { useCalculator } from "./useCalculator";
import type { PopProps } from "../types";
import "./calculator.css";

export function CalculatorPop({ pop, onAction }: PopProps) {
  const { display, handleKey } = useCalculator();
  void pop;
  void onAction;
  return (
    <div className="shiva-pop__widget shiva-pop__widget--calculator">
      <div key={display} className="shiva-pop__calc-display">{display}</div>
      <div className="shiva-pop__calc-keypad">
        {["7", "8", "9", "÷", "4", "5", "6", "×", "1", "2", "3", "−", "0", ".", "=", "+"].map((key) => (
          <button key={key} type="button" className="shiva-pop__calc-key" onClick={() => handleKey(key)}>
            {key}
          </button>
        ))}
      </div>
    </div>
  );
}
