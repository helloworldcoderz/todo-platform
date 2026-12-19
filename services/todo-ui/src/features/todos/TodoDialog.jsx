import { useEffect, useState } from "react";

const EMPTY_DRAFT = { title: "", description: "", status: "todo" };

export default function TodoDialog({
  open,
  todo,
  onClose,
  onSave,
  pending,
  problem,
}) {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setDraft(
        todo
          ? {
              title: todo.title,
              description: todo.description,
              status: todo.status,
            }
          : EMPTY_DRAFT,
      );
      setErrors({});
    }
  }, [open, todo]);

  if (!open) return null;

  const update = (field, value) =>
    setDraft((current) => ({ ...current, [field]: value }));
  const validate = () => {
    const next = {};
    if (!draft.title.trim()) next.title = "Title is required.";
    else if (draft.title.length > 50)
      next.title = "Title must be 50 characters or fewer.";
    if (!draft.description.trim())
      next.description = "Description is required.";
    else if (draft.description.length > 100)
      next.description = "Description must be 100 characters or fewer.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = (event) => {
    event.preventDefault();
    if (validate()) onSave(draft);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="todo-dialog-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
    >
      <form
        onSubmit={submit}
        className="my-auto w-full max-w-lg space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
      >
        <h2
          id="todo-dialog-title"
          className="text-xl font-semibold text-slate-900 dark:text-slate-100"
        >
          {todo ? "Edit todo" : "New todo"}
        </h2>
        <label className="block space-y-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          Title
          <input
            name="title"
            aria-label="Title"
            value={draft.title}
            maxLength={50}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 placeholder:text-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            onChange={(event) => update("title", event.target.value)}
          />
          <span className="block text-right text-xs font-normal text-slate-500 dark:text-slate-400">
            {draft.title.length}/50
          </span>
          {errors.title && (
            <span
              role="alert"
              className="block text-sm font-normal text-red-700 dark:text-red-300"
            >
              {errors.title}
            </span>
          )}
        </label>
        <label className="block space-y-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          Description
          <textarea
            name="description"
            aria-label="Description"
            value={draft.description}
            maxLength={100}
            rows={4}
            className="block w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 placeholder:text-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            onChange={(event) => update("description", event.target.value)}
          />
          <span className="block text-right text-xs font-normal text-slate-500 dark:text-slate-400">
            {draft.description.length}/100
          </span>
          {errors.description && (
            <span
              role="alert"
              className="block text-sm font-normal text-red-700 dark:text-red-300"
            >
              {errors.description}
            </span>
          )}
        </label>
        <label className="block space-y-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          Status
          <select
            name="status"
            value={draft.status}
            className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            onChange={(event) => update("status", event.target.value)}
          >
            <option value="todo">todo</option>
            <option value="in_progress">in_progress</option>
            <option value="done">done</option>
          </select>
        </label>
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
            onClick={onClose}
            disabled={pending}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            disabled={pending}
          >
            {pending ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  );
}
