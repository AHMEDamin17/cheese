import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FaCompass, FaLayerGroup } from 'react-icons/fa';
import { Button } from './ui/Button';

export const AppHeader: React.FC = () => {
  const location = useLocation();

  return (
    <header className="sticky top-0 z-30 h-16 border-b border-[var(--border)] bg-[var(--background)] flex items-center justify-between px-6 md:px-8">
      {/* Brand */}
      <Link to="/" className="flex items-center gap-3 group">
        <div className="w-8 h-8 flex items-center justify-center bg-[var(--surface-alt)] border border-[var(--border)] rounded-md text-sm transition-transform group-hover:scale-105">
          🪶
        </div>
        <span className="font-serif text-xl tracking-tight text-[var(--foreground)] mt-0.5">WordPecker</span>
      </Link>

      {/* Desktop Actions */}
      <div className="hidden md:flex items-center gap-3">
        <Link to="/learn-new-words">
          <Button variant="secondary" className="!rounded-full !px-4 !py-1.5 shadow-none">
            <FaCompass className="text-[var(--text-muted)] text-xs" />
            Find a word
          </Button>
        </Link>
        <Link to="/templates">
          <Button variant="secondary" className="!rounded-full !px-4 !py-1.5 !bg-[var(--surface-alt)] !border-transparent shadow-none text-[var(--text-secondary)]">
            <FaLayerGroup className="text-[var(--text-muted)] text-xs" />
            New list
          </Button>
        </Link>
      </div>

      {/* Mobile Menu Icon (Placeholder for now) */}
      <div className="flex md:hidden">
        {/* Mobile menu logic could go here */}
      </div>
    </header>
  );
};
