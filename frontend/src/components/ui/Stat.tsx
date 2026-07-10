import React from 'react';

interface StatProps {
  label: string;
  value: React.ReactNode;
  subtext?: string;
}

export const Stat: React.FC<StatProps> = ({ label, value, subtext }) => {
  return (
    <div className="flex flex-col">
      <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--text-muted)] mb-1">
        {label}
      </p>
      <div className="font-serif text-3xl md:text-4xl text-[var(--foreground)] tracking-tight">
        {value}
      </div>
      {subtext && (
        <p className="text-[13.5px] leading-snug text-[var(--text-secondary)] mt-1">
          {subtext}
        </p>
      )}
    </div>
  );
};
