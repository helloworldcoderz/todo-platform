export default function DeleteConfirmation({
  todo,
  open,
  pending,
  problem,
  onCancel,
  onConfirm,
}) {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
    >
      <section className="my-auto w-full max-w-md space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
        <h2
          id="delete-dialog-title"
          className="text-xl font-semibold text-slate-900 dark:text-slate-100"
        >
          Delete todo permanently?
        </h2>
        <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">
          Deletion of &quot;{todo?.title}&quot; is permanent and cannot be
          undone.
        </p>
        {problem && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
          >
            {problem}
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-slate-200 pt-4 dark:border-slate-700">
          <button
            type="button"
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            onClick={onCancel}
            disabled={pending}
          >
            Cancel
          </button>
          <button
            type="button"
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={onConfirm}
            disabled={pending}
          >
            {pending ? "Deleting..." : "Confirm delete"}
          </button>
        </div>
      </section>
    </div>
  );
}
