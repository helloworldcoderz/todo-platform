export default function TodoRow({ todo, onStatusChange, onEdit, onDelete }) {
  const updated = todo.updated_at
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(todo.updated_at))
    : "";

  return (
    <tr>
      <td className="px-4 py-4 align-top">
        <strong className="font-semibold text-slate-900 dark:text-slate-100">
          {todo.title}
        </strong>
        <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          {todo.description}
        </div>
      </td>
      <td className="px-4 py-4 align-top">
        <select
          aria-label={`Status for ${todo.title}`}
          value={todo.status}
          className="min-w-36 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          onChange={(event) => onStatusChange?.(todo, event.target.value)}
        >
          <option value="todo">todo</option>
          <option value="in_progress">in_progress</option>
          <option value="done">done</option>
        </select>
      </td>
      <td className="whitespace-nowrap px-4 py-4 align-top text-sm text-slate-600 dark:text-slate-300">
        {updated}
      </td>
      <td className="px-4 py-4 align-top">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            onClick={() => onEdit?.(todo)}
          >
            Edit
          </button>
          <button
            type="button"
            className="rounded-md border border-red-200 bg-white px-3 py-2 text-sm font-medium text-red-700 transition hover:bg-red-50 dark:border-red-900 dark:bg-slate-800 dark:text-red-300 dark:hover:bg-red-950"
            onClick={() => onDelete?.(todo)}
          >
            Delete
          </button>
        </div>
      </td>
    </tr>
  );
}
