import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FaBook, FaLayerGroup, FaCompass, FaBookOpen, FaCog } from 'react-icons/fa';
import { ProgressTrack } from './ui/ProgressTrack';

const navItems = [
  { label: 'Library', sub: 'Your word lists', path: '/lists', icon: <FaBook /> },
  { label: 'Templates', sub: 'Curated starters', path: '/templates', icon: <FaLayerGroup /> },
  { label: 'Discover', sub: 'Find new words', path: '/learn-new-words', icon: <FaCompass /> },
  { label: 'Reading', sub: 'Read in context', path: '/reading/all', icon: <FaBookOpen /> },
];

export const Sidebar: React.FC = () => {
  const location = useLocation();
  const isActive = (path: string) => location.pathname.startsWith(path);

  return (
    <aside className="hidden md:flex flex-col w-[260px] border-r border-[var(--border)] bg-[var(--background)] shrink-0 min-h-[calc(100vh-4rem)]">
      <div className="flex-1 py-8 px-6 space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)] mb-6 ml-1">
          Workspace
        </p>
        
        <div className="flex flex-col gap-6">
          {navItems.map((item) => (
            <Link
              key={item.path}
              to={item.path}
              className={`flex items-start gap-4 transition-colors group ${
                isActive(item.path)
                  ? 'text-[var(--foreground)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--foreground)]'
              }`}
            >
              <div className={`mt-0.5 text-sm ${isActive(item.path) ? 'text-[var(--foreground)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'}`}>
                {item.icon}
              </div>
              <div className="flex flex-col">
                <span className="text-[15px] font-medium leading-tight">{item.label}</span>
                <span className={`text-[13px] mt-0.5 ${isActive(item.path) ? 'text-[var(--text-secondary)]' : 'text-[var(--text-muted)]'}`}>
                  {item.sub}
                </span>
              </div>
            </Link>
          ))}
        </div>

        <div className="pt-8 mt-8 border-t border-[var(--border)]">
          <Link
            to="/settings"
            className={`flex items-center gap-4 transition-colors group ${
              isActive('/settings')
                ? 'text-[var(--foreground)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--foreground)]'
            }`}
          >
            <div className={`text-sm ${isActive('/settings') ? 'text-[var(--foreground)]' : 'text-[var(--text-muted)] group-hover:text-[var(--text-secondary)]'}`}>
              <FaCog />
            </div>
            <span className="text-[15px] font-medium">Settings</span>
          </Link>
        </div>
      </div>

      <div className="p-5 m-5 rounded-[10px] bg-white border border-[var(--border)] shadow-sm">
        <div className="flex items-center gap-1.5 mb-3 text-[var(--text-muted)]">
          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--text-muted)]">
            Daily goal
          </p>
        </div>
        <p className="text-[13px] leading-snug text-[var(--text-secondary)] mb-4">
          <strong className="font-medium text-[var(--foreground)]">12 of 15</strong> words reviewed today.<br/>
          3 more to keep your streak.
        </p>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-full bg-[#1F1B16] text-white flex items-center justify-center font-serif text-sm">
            N
          </div>
          <div className="flex-1">
            <ProgressTrack value={80} />
          </div>
        </div>
      </div>
    </aside>
  );
};
