import ThemeToggle from "./ThemeToggle.jsx";

export default function AppHeader({ theme, onToggleTheme }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between border-b border-slate-200 px-4 py-4 dark:border-slate-700 sm:px-6">
      <h1 className="m-0 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        Todo Platform
      </h1>
      {theme && onToggleTheme && (
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      )}
    </header>
  );
}
