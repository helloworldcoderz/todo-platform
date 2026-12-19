import ThemeToggle from "./ThemeToggle.jsx";

export default function AppHeader({
  theme,
  onToggleTheme,
  accountName,
  onSignOut,
}) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between border-b border-slate-200 px-4 py-4 dark:border-slate-700 sm:px-6">
      <h1 className="m-0 text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
        Todo Platform
      </h1>
      <div className="flex items-center gap-3">
        {accountName && (
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {accountName}
          </span>
        )}
        {onSignOut && (
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
            onClick={onSignOut}
          >
            Sign out
          </button>
        )}
        {theme && onToggleTheme && (
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        )}
      </div>
    </header>
  );
}
