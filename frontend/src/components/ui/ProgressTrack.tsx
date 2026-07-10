import React from 'react';

interface ProgressTrackProps {
  value: number;
}

export const ProgressTrack: React.FC<ProgressTrackProps> = ({ value }) => {
  const v = Math.max(0, Math.min(100, value));
  const color = v >= 70 ? "var(--accent)" : v >= 30 ? "var(--warm-amber)" : "var(--destructive)";
  return (
    <div className="h-1 w-full rounded-full bg-[var(--surface-alt)] overflow-hidden">
      <div 
        className="h-full rounded-full transition-[width] duration-500" 
        style={{ width: `${v}%`, background: color }} 
      />
    </div>
  );
};
