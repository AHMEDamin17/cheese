import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { FaBook, FaLayerGroup, FaCompass, FaCog, FaStar } from 'react-icons/fa';
import { ProgressTrack } from './ui/ProgressTrack';
import { apiService } from '../services/api';
import { UserPreferences } from '../types';

const navItems = [
  { label: 'Library', sub: 'Your word lists', path: '/lists', icon: <FaBook /> },
  { label: 'Templates', sub: 'Curated starters', path: '/templates', icon: <FaLayerGroup /> },
  { label: 'Discover', sub: 'Find new words', path: '/learn-new-words', icon: <FaCompass /> },
];

export const Sidebar: React.FC = () => {
  const location = useLocation();
  const isActive = (path: string) => location.pathname.startsWith(path);
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);

  useEffect(() => {
    const loadPrefs = async () => {
      try {
        const prefs = await apiService.getPreferences();
        setPreferences(prefs);
      } catch (error) {
        console.error('Failed to load preferences for sidebar', error);
      }
    };
    loadPrefs();
  }, []);

  const level = preferences?.level ?? 1;
  const exp = preferences?.exp ?? 0;

  // Each level requires a flat 1000 EXP. Total EXP for level N = 1000*(N-1)
  const expInLevel = exp % 1000;          // how far into the current level
  const expToNextLevel = 1000 - expInLevel; // how many more EXP to level up
  const progressPercent = Math.round(expInLevel / 10); // 0-100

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

      {preferences && (
        <div className="p-5 m-5 rounded-[10px] bg-white border border-[var(--border)] shadow-sm">
          <div className="flex items-center gap-1.5 mb-3 text-[var(--accent)]">
            <FaStar className="w-3.5 h-3.5" />
            <p className="text-[11px] font-medium uppercase tracking-[0.12em]">
              Level {level}
            </p>
          </div>
          <p className="text-[13px] leading-snug text-[var(--text-secondary)] mb-4">
            <strong className="font-medium text-[var(--foreground)]">{exp} EXP</strong> earned.<br/>
            {expToNextLevel} more EXP to reach Level {level + 1}.
          </p>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#1F1B16] text-white flex items-center justify-center font-serif text-sm">
              {level}
            </div>
            <div className="flex-1">
              <ProgressTrack value={progressPercent} />
            </div>
          </div>
        </div>
      )}
    </aside>
  );
};
