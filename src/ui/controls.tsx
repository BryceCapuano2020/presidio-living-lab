// Shared form primitives. Match the existing .slider-group / .slider-label /
// checkbox markup used throughout the app so all controls look identical.

import { useState, type ReactNode } from "react";
import { ChevronIcon } from "./icons";

interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  /** Optional extra content rendered inline after the label text. */
  suffix?: React.ReactNode;
}

export function LabeledSlider({ label, value, min, max, step = 0.05, onChange, suffix }: SliderProps) {
  return (
    <label className="slider-group">
      <span className="slider-label">
        {label}
        {suffix}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </label>
  );
}

interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

export function LabeledCheckbox({ label, checked, onChange }: CheckboxProps) {
  return (
    <label>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

interface CollapsibleProps {
  title: string;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}

/** Section with a click-to-toggle header. Collapse state is local — persists
 *  while the component is mounted; resets when it remounts (e.g. species switch
 *  for sections outside the always-mounted inspector header). */
export function CollapsibleSection({ title, defaultOpen = true, className, children }: CollapsibleProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={`collapsible${open ? " open" : ""}${className ? ` ${className}` : ""}`}>
      <button
        className="collapsible-head"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
      >
        <span>{title}</span>
        <span className="collapsible-chevron">
          <ChevronIcon size={12} />
        </span>
      </button>
      {open && <div className="collapsible-body">{children}</div>}
    </div>
  );
}
