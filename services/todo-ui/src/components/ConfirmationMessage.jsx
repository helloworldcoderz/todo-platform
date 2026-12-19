export default function ConfirmationMessage({ message }) {
  if (!message) return null;

  return (
    <p
      role="status"
      aria-live="polite"
      className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900 shadow-sm dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100"
    >
      {message}
    </p>
  );
}
