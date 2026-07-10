import React from 'react';

export type PillTone = "neutral" | "accent" | "amber" | "danger";

interface PillProps {
  children: React.ReactNode;
  tone?: PillTone;
  className?: string;
}

export const Pill: React.FC<PillProps> = ({ children, tone = "neutral", className = "" }) => {
  const tones = {
    neutral: "bg-[var(--surface-alt)] text-[var(--text-secondary)] border-[var(--border)]",
    accent:  "bg-[var(--accent-soft)] text-[var(--accent)] border-transparent",
    amber:   "bg-[#FAF1E6] text-[var(--warm-amber)] border-transparent",
    danger:  "bg-[#FAEAE7] text-[var(--destructive)] border-transparent",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
};
