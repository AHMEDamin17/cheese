import React from 'react';

interface ViewHeaderProps {
  eyebrow?: string;
  title: React.ReactNode;
  description?: string;
  action?: React.ReactNode;
}

export const ViewHeader: React.FC<ViewHeaderProps> = ({ eyebrow, title, description, action }) => {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-10">
      <div className="space-y-2 max-w-2xl">
        {eyebrow && (
          <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--text-muted)]">
            {eyebrow}
          </p>
        )}
        <h1 className="font-serif text-3xl md:text-[34px] leading-[1.15] tracking-tight text-[var(--foreground)] text-balance">
          {title}
        </h1>
        {description && (
          <p className="text-[15px] leading-relaxed text-pretty text-[var(--text-secondary)]">
            {description}
          </p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
};
