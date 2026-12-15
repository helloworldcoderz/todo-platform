import { useEffect } from "react";
import AppHeader from "../../components/AppHeader.jsx";
import TodoRow from "./TodoRow.jsx";
import { useListViewState } from "./useListViewState.js";
import { useTodoList } from "./useTodoList.js";

export default function TodoListPage() {
  const { view, searchInput, setSearch, setView } = useListViewState();
  const { data, loading, error, retry } = useTodoList(view);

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

  return (
    <>
      <AppHeader />
      <main>
        <h2>Todos</h2>
        <div aria-label="List controls">
          <label>
            Search
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <label>
            Status
            <select
              value={view.status}
              onChange={(event) => setView({ status: event.target.value })}
            >
              <option value="all">All</option>
              <option value="todo">todo</option>
              <option value="in_progress">in_progress</option>
              <option value="done">done</option>
            </select>
          </label>
          <label>
            Sort
            <select
              value={view.sort}
              onChange={(event) => setView({ sort: event.target.value })}
            >
              <option value="created_at">Created time</option>
              <option value="updated_at">Updated time</option>
              <option value="title">Title</option>
              <option value="status">Status</option>
            </select>
          </label>
          <label>
            Direction
            <select
              value={view.order}
              onChange={(event) => setView({ order: event.target.value })}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </label>
        </div>

        {loading ? (
          <p role="status">Loading todos</p>
        ) : error ? (
          <div role="alert">
            <p>Could not retrieve todos</p>
            <button type="button" onClick={retry}>
              Retry
            </button>
          </div>
        ) : (
          <>
            {total === 0 ? (
              view.search || view.status !== "all" ? (
                <div>
                  <p>No todos match</p>
                  <button type="button" onClick={clearFilters}>
                    Clear filters
                  </button>
                </div>
              ) : (
                <p>No todos yet</p>
              )
            ) : (
              <>
                <p>{total} todos</p>
                <table>
                  <thead>
                    <tr>
                      <th>Todo</th>
                      <th>Status</th>
                      <th>Last updated</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(data?.items || []).map((todo) => (
                      <TodoRow key={todo.id} todo={todo} />
                    ))}
                  </tbody>
                </table>
                {pageCount > 0 && (
                  <nav aria-label="Pagination">
                    <button
                      type="button"
                      aria-label="Previous page"
                      disabled={view.page <= 1}
                      onClick={() => setView({ page: view.page - 1 })}
                    >
                      Previous
                    </button>
                    <span>
                      Page {view.page} of {pageCount}
                    </span>
                    <button
                      type="button"
                      aria-label="Next page"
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
    </>
  );
}
