import { useCallback, useState } from "react";
import { calculate } from "./calculator-engine";

export function useCalculator() {
  const [display, setDisplay] = useState("0");
  const [expression, setExpression] = useState("");

  const handleKey = useCallback(
    (key: string) => {
      if (key === "=") {
        setDisplay(calculate(expression));
        setExpression("");
      } else if (["+", "−", "×", "÷"].includes(key)) {
        setExpression((prev) => prev + key);
        setDisplay("0");
      } else {
        setDisplay((prev) => (prev === "0" ? key : prev + key));
        setExpression((prev) => prev + key);
      }
    },
    [expression],
  );

  return { display, handleKey };
}
