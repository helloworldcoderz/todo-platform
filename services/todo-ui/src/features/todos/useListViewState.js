import { useCallback, useEffect, useRef, useState } from "react";

const DEFAULT_VIEW = {
  page: 1,
  search: "",
  status: "all",
  sort: "created_at",
  order: "desc",
};

const VALID_STATUSES = new Set(["all", "todo", "in_progress", "done"]);
const VALID_SORTS = new Set(["created_at", "updated_at", "title", "status"]);
const VALID_ORDERS = new Set(["asc", "desc"]);

function positiveInteger(value, fallback) {
  const parsed = Number.parseInt(value || "", 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseView(search) {
  const params = new URLSearchParams(search);
  const status = params.get("status");
  const sort = params.get("sort");
  const order = params.get("order");

  return {
    page: positiveInteger(params.get("page"), 1),
    search: params.get("search") || "",
    status: VALID_STATUSES.has(status) ? status : "all",
    sort: VALID_SORTS.has(sort) ? sort : "created_at",
    order: VALID_ORDERS.has(order) ? order : "desc",
  };
}

function writeView(view) {
  const params = new URLSearchParams();
  if (view.page !== 1) params.set("page", String(view.page));
  if (view.search) params.set("search", view.search);
  if (view.status !== "all") params.set("status", view.status);
  if (view.sort !== "created_at") params.set("sort", view.sort);
  if (view.order !== "desc") params.set("order", view.order);

  const query = params.toString();
  window.history.pushState({}, "", query ? `/?${query}` : "/");
}

export function useListViewState() {
  const [view, setView] = useState(() => parseView(window.location.search));
  const [searchInput, setSearchInput] = useState(
    () => parseView(window.location.search).search,
  );
  const searchTimer = useRef(undefined);

  useEffect(() => {
    const handlePopState = () => {
      const next = parseView(window.location.search);
      setView(next);
      setSearchInput(next.search);
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const updateView = useCallback((patch) => {
    setView((current) => {
      const next = { ...current, ...patch };
      writeView(next);
      return next;
    });
  }, []);

  const setSearch = useCallback((value) => {
    setSearchInput(value);
    window.clearTimeout(searchTimer.current);
    searchTimer.current = window.setTimeout(() => {
      setView((current) => {
        const next = { ...current, search: value, page: 1 };
        writeView(next);
        return next;
      });
    }, 300);
  }, []);

  useEffect(() => () => window.clearTimeout(searchTimer.current), []);

  const setViewPatch = useCallback(
    (patch) => {
      const resetsPage = ["status", "sort", "order"].some(
        (key) => key in patch,
      );
      updateView(resetsPage ? { ...patch, page: 1 } : patch);
    },
    [updateView],
  );

  return {
    view,
    searchInput,
    setSearch,
    setView: setViewPatch,
  };
}

export { DEFAULT_VIEW };
