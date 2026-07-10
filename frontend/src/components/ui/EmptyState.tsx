import React from 'react';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  body: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, body, action }) => {
  return (
    <div className="flex flex-col items-center justify-center text-center py-20 px-6">
      {icon && (
        <div className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--surface-alt)] border border-[var(--border)] text-[var(--text-secondary)] text-xl">
          {icon}
        </div>
      )}
      <h3 className="font-serif text-2xl tracking-tight text-[var(--foreground)]">{title}</h3>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-[var(--text-secondary)] text-pretty">{body}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
};
