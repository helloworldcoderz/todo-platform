export default function TodoRow({ todo, onStatusChange, onEdit, onDelete }) {
  const updated = todo.updated_at
    ? new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(todo.updated_at))
    : "";

  return (
    <tr>
      <td>
        <strong>{todo.title}</strong>
        <div>{todo.description}</div>
      </td>
      <td>
        <label>
          <span>Status</span>
          <select
            aria-label={`Status for ${todo.title}`}
            value={todo.status}
            onChange={(event) => onStatusChange?.(todo, event.target.value)}
          >
            <option value="todo">todo</option>
            <option value="in_progress">in_progress</option>
            <option value="done">done</option>
          </select>
        </label>
      </td>
      <td>{updated}</td>
      <td>
        <button type="button" onClick={() => onEdit?.(todo)}>
          Edit
        </button>
        <button type="button" onClick={() => onDelete?.(todo)}>
          Delete
        </button>
      </td>
    </tr>
  );
}
