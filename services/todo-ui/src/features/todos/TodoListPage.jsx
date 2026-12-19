import { useEffect } from "react";
import { useState } from "react";
import ConfirmationMessage from "../../components/ConfirmationMessage.jsx";
import AppHeader from "../../components/AppHeader.jsx";
import TodoRow from "./TodoRow.jsx";
import TodoDialog from "./TodoDialog.jsx";
import { useSaveTodo } from "./useSaveTodo.js";
import DeleteConfirmation from "./DeleteConfirmation.jsx";
import { useChangeTodoStatus } from "./useChangeTodoStatus.js";
import { useDeleteTodo } from "./useDeleteTodo.js";
import { useTheme } from "../theme/useTheme.js";
import { useListViewState } from "./useListViewState.js";
import { useTodoList } from "./useTodoList.js";
import { useAuthSession } from "../auth/useAuthSession.js";

export default function TodoListPage() {
  const { theme, toggleTheme } = useTheme();
  const auth = useAuthSession();
  const account = auth?.snapshot?.account;
  const accountName = account ? account.name || account.username : undefined;
  const handleSignOut = auth ? () => auth.session.signOut() : undefined;
  const { view, searchInput, setSearch, setView } = useListViewState();
  const { data, loading, error, retry, refresh } = useTodoList(view);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState(null);
  const [confirmation, setConfirmation] = useState("");
  const [deleteTodo, setDeleteTodo] = useState(null);
  const { save, pending, problem } = useSaveTodo(async () => {
    setConfirmation("Todo saved.");
    setDialogOpen(false);
    setEditingTodo(null);
    await refresh();
  });
  const { changeStatus, problem: statusProblem } = useChangeTodoStatus(refresh);
  const {
    deleteTodo: confirmDelete,
    pending: deletePending,
    problem: deleteProblem,
  } = useDeleteTodo(async () => {
    setDeleteTodo(null);
    setConfirmation("Todo deleted.");
    await refresh();
  });

  const total = data?.total ?? 0;
  const pageCount = Math.ceil(total / 10);

  useEffect(() => {
    if (!loading && data && view.page > pageCount) {
      setView({ page: pageCount || 1 });
    }
  }, [data, loading, pageCount, setView, view.page]);

  const clearFilters = () => {
    setSearch("");
    setView({ status: "all", sort: "created_at", order: "desc" });
  };

  const openCreate = () => {
    setEditingTodo(null);
    setDialogOpen(true);
  };

  const openEdit = (todo) => {
    setEditingTodo(todo);
    setDialogOpen(true);
  };

  const saveDraft = async (draft) => {
    const result = await save(editingTodo, draft);
    if (result.notFound) {
      setConfirmation("Todo no longer exists.");
      setDialogOpen(false);
      setEditingTodo(null);
      await refresh();
    }
  };

  const handleStatusChange = async (todo, status) => {
    const result = await changeStatus(todo, status);
    if (result.notFound) setConfirmation("Todo no longer exists.");
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTodo) return;
    const soleRowLaterPage = data?.items?.length === 1 && view.page > 1;
    if (soleRowLaterPage) setView({ page: view.page - 1 });

    const result = await confirmDelete(deleteTodo);
    if (result.notFound) setConfirmation("Todo no longer exists.");
  };

  return (
    <>
      <AppHeader
        theme={theme}
        onToggleTheme={toggleTheme}
        accountName={accountName}
        onSignOut={handleSignOut}
      />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="m-0 text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Todos
          </h2>
          <button
            type="button"
            className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
            onClick={openCreate}
          >
            New todo
          </button>
        </div>
        <ConfirmationMessage message={confirmation} />
        {statusProblem && (
          <p
            role="alert"
            className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
          >
            {statusProblem}
          </p>
        )}
        <div
          aria-label="List controls"
          className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:grid-cols-2 lg:grid-cols-[minmax(16rem,1fr)_repeat(3,minmax(9rem,12rem))]"
        >
          <label className="grid gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
            Search
            <input
              type="search"
              value={searchInput}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
            Status
            <select
              value={view.status}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              onChange={(event) => setView({ status: event.target.value })}
            >
              <option value="all">All</option>
              <option value="todo">todo</option>
              <option value="in_progress">in_progress</option>
              <option value="done">done</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
            Sort
            <select
              value={view.sort}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              onChange={(event) => setView({ sort: event.target.value })}
            >
              <option value="created_at">Created time</option>
              <option value="updated_at">Updated time</option>
              <option value="title">Title</option>
              <option value="status">Status</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
            Direction
            <select
              value={view.order}
              className="min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              onChange={(event) => setView({ order: event.target.value })}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </label>
        </div>

        {loading ? (
          <p
            role="status"
            className="rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400"
          >
            Loading todos
          </p>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-dashed border-red-300 px-6 py-10 text-center dark:border-red-900"
          >
            <p className="mb-4 text-slate-700 dark:text-slate-300">
              Could not retrieve todos
            </p>
            <button
              type="button"
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              onClick={retry}
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {total === 0 ? (
              view.search || view.status !== "all" ? (
                <div className="rounded-xl border border-dashed border-slate-300 px-6 py-10 text-center dark:border-slate-700">
                  <p className="mb-4 text-slate-600 dark:text-slate-300">
                    No todos match
                  </p>
                  <button
                    type="button"
                    className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-300 px-6 py-12 text-center text-slate-500 dark:border-slate-700 dark:text-slate-400">
                  No todos yet
                </p>
              )
            ) : (
              <>
                <p className="mb-3 text-sm font-medium text-slate-600 dark:text-slate-300">
                  {total} todos
                </p>
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-900">
                  <table className="w-full border-collapse text-left text-sm">
                    <thead className="bg-slate-100 text-xs uppercase tracking-wide text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Todo</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">
                          Last updated
                        </th>
                        <th className="px-4 py-3 font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                      {(data?.items || []).map((todo) => (
                        <TodoRow
                          key={todo.id}
                          todo={todo}
                          onStatusChange={handleStatusChange}
                          onEdit={openEdit}
                          onDelete={setDeleteTodo}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
                {pageCount > 0 && (
                  <nav
                    aria-label="Pagination"
                    className="flex items-center justify-center gap-4 pt-2"
                  >
                    <button
                      type="button"
                      aria-label="Previous page"
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      disabled={view.page <= 1}
                      onClick={() => setView({ page: view.page - 1 })}
                    >
                      Previous
                    </button>
                    <span className="min-w-28 text-center text-sm text-slate-600 dark:text-slate-300">
                      Page {view.page} of {pageCount}
                    </span>
                    <button
                      type="button"
                      aria-label="Next page"
                      className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                      disabled={view.page >= pageCount}
                      onClick={() => setView({ page: view.page + 1 })}
                    >
                      Next
                    </button>
                  </nav>
                )}
              </>
            )}
          </>
        )}
      </main>
      <TodoDialog
        open={dialogOpen}
        todo={editingTodo}
        onClose={() => setDialogOpen(false)}
        onSave={saveDraft}
        pending={pending}
        problem={problem}
      />
      <DeleteConfirmation
        todo={deleteTodo}
        open={Boolean(deleteTodo)}
        pending={deletePending}
        problem={deleteProblem}
        onCancel={() => setDeleteTodo(null)}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}
