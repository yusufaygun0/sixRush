"use client";

import clsx from "clsx";
import type { CSSProperties } from "react";

type DiceProps = {
  value: number;
  index?: number;
  rolling?: boolean;
  highlighted?: boolean;
  muted?: boolean;
};

/** 3x3 grid cell visibility for each face (indices 0–8, row-major). */
const PIP_MASKS: Record<number, boolean[]> = {
  1: [false, false, false, false, true, false, false, false, false],
  2: [true, false, false, false, false, false, false, false, true],
  3: [true, false, false, false, true, false, false, false, true],
  4: [true, false, true, false, false, false, true, false, true],
  5: [true, false, true, false, true, false, true, false, true],
  6: [true, false, true, true, false, true, true, false, true]
};

export function Dice({
  value,
  index = 0,
  rolling = false,
  highlighted = false,
  muted = false
}: DiceProps) {
  const style = {
    "--dice-delay": `${(index % 10) * 28}ms`
  } as CSSProperties;

  const face = Math.min(6, Math.max(1, value));
  const mask = PIP_MASKS[face] ?? PIP_MASKS[1];

  return (
    <div
      className={clsx(
        "dice",
        highlighted && "dice--six",
        rolling && "dice--rolling",
        muted && "dice--muted"
      )}
      style={style}
      role="img"
      aria-label={`Die showing ${face}`}
    >
      <div className="dice-dots" aria-hidden="true">
        {mask.map((visible, pipIndex) => (
          <span
            key={pipIndex}
            className={clsx("dice-dot", !visible && "dice-dot--empty")}
          />
        ))}
      </div>
    </div>
  );
}
