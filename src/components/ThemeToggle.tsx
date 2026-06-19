import { Sun, Moon } from 'lucide-react';

interface ThemeToggleProps {
  isDarkMode: boolean;
  onToggle: () => void;
}

export default function ThemeToggle({ isDarkMode, onToggle }: ThemeToggleProps) {
  return (
    <button
      id="theme-toggle-btn"
      onClick={onToggle}
      className="p-2.5 rounded-full bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 transition-all duration-300 shadow-sm border border-zinc-200/50 dark:border-zinc-700/50 flex items-center justify-center cursor-pointer"
      aria-label="Toggle dark mode"
    >
      {isDarkMode ? (
        <Sun id="sun-icon" className="w-5 h-5 text-amber-500 animate-pulse" />
      ) : (
        <Moon id="moon-icon" className="w-5 h-5 text-indigo-600" />
      )}
    </button>
  );
}
