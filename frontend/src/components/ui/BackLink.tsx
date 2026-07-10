import React from 'react';
import { Link, LinkProps } from 'react-router-dom';
import { FaArrowLeft } from 'react-icons/fa';

interface BackLinkProps extends Omit<LinkProps, 'to'> {
  to: string;
  children: React.ReactNode;
}

export const BackLink: React.FC<BackLinkProps> = ({ to, children, className = '', ...props }) => {
  return (
    <Link 
      to={to} 
      className={`inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--foreground)] transition-colors mb-8 ${className}`}
      {...props}
    >
      <FaArrowLeft className="text-xs" />
      {children}
    </Link>
  );
};
