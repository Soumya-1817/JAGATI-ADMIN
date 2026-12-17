import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Moon, Sun } from 'lucide-react';

const STORAGE_KEY = 'jagati-admin-theme';

function getInitialDark(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [isDark, setIsDark] = useState<boolean>(getInitialDark);
  const btnRef = useRef<HTMLButtonElement>(null);

  const applyTheme = (nextDark: boolean) => {
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem(STORAGE_KEY, nextDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
    flushSync(() => setIsDark(nextDark));
  };

  const handleToggle = () => {
    const nextDark = !isDark;
    const rect = btnRef.current?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 48;
    const y = rect ? rect.top + rect.height / 2 : 48;
    const maxRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (
      prefersReduced ||
      typeof document === 'undefined' ||
      typeof document.startViewTransition !== 'function'
    ) {
      applyTheme(nextDark);
      return;
    }

    const transition = document.startViewTransition(() => {
      applyTheme(nextDark);
    });

    transition.ready
      .then(() => {
        document.documentElement.animate(
          {
            clipPath: [
              `circle(0px at ${x}px ${y}px)`,
              `circle(${maxRadius}px at ${x}px ${y}px)`,
            ],
          },
          {
            duration: 680,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            pseudoElement: '::view-transition-new(root)',
          }
        );
      })
      .catch(() => {});
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onClick={handleToggle}
      data-testid="admin-theme-toggle"
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      className={`group relative inline-flex items-center justify-center w-10 h-10 bg-white text-[#0f1714] border border-[#cbd5e1] hover:border-saffron transition-colors shadow-xs cursor-pointer shrink-0 ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-saffron transition-transform duration-300 group-hover:rotate-45" />
      ) : (
        <Moon className="w-4 h-4 text-[#0f1714] transition-transform duration-300 group-hover:-rotate-12" />
      )}
      <span
        aria-hidden="true"
        className="absolute top-0 right-0 w-1.5 h-1.5 bg-saffron"
      />
    </button>
  );
}
