'use client';

import { useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { MenuItem } from '@/components/ui';

type Theme = 'light' | 'dark' | 'system';
const STORAGE_KEY = 'radiona-theme';

function apply(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('system');

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') {
      setTheme(stored);
      apply(stored);
    }
  }, []);

  function choose(next: Theme) {
    setTheme(next);
    apply(next);
    window.localStorage.setItem(STORAGE_KEY, next);
  }

  const options: { value: Theme; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ];

  return (
    <>
      {options.map((option) => (
        <MenuItem
          key={option.value}
          onClick={() => choose(option.value)}
          hideOnClick={false}
          className={theme === option.value ? 'text-accent-ink' : undefined}
        >
          <option.icon />
          {option.label}
        </MenuItem>
      ))}
    </>
  );
}

/** The same choice as a row of buttons, for the account page. */
export function ThemeChoice() {
  const [theme, setTheme] = useState<Theme>('system');
  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'light' || stored === 'dark' || stored === 'system') setTheme(stored);
  }, []);

  const options: { value: Theme; label: string; icon: typeof Sun }[] = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'Match my device', icon: Monitor },
  ];
  return (
    <div role="radiogroup" aria-label="Theme" className="flex flex-wrap gap-2">
      {options.map((option) => {
        const active = theme === option.value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => {
              setTheme(option.value);
              apply(option.value);
              window.localStorage.setItem(STORAGE_KEY, option.value);
            }}
            className={
              active
                ? 'flex h-9 items-center gap-2 rounded border border-accent/50 bg-accent-weak px-3 text-ui font-medium text-ink'
                : 'flex h-9 items-center gap-2 rounded border border-line-strong px-3 text-ui text-ink-muted hover:text-ink'
            }
          >
            <option.icon className="size-4" aria-hidden />
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Applies the stored theme before paint, so there's no flash on load. */
export function ThemeScript() {
  const script = `(function(){try{var t=localStorage.getItem('${STORAGE_KEY}');if(t==='light'||t==='dark'){document.documentElement.setAttribute('data-theme',t);}}catch(e){}})();`;
  return <script dangerouslySetInnerHTML={{ __html: script }} />;
}
