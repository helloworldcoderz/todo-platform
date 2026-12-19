import { useCallback, useEffect, useRef, useState } from "react";
import { createTodoApiClient } from "../../lib/apiClient.js";

export function useTodoList(view) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const requestSequence = useRef(0);

  const load = useCallback(async () => {
    const sequence = ++requestSequence.current;
    setLoading(true);
    setError(null);

    try {
      const api = createTodoApiClient();
      const result = await api.v1TodosGet({
        offset: (view.page - 1) * 10,
        limit: 10,
        status: view.status === "all" ? undefined : view.status,
        search: view.search || undefined,
        sort: view.sort,
        order: view.order,
      });
      if (sequence === requestSequence.current) setData(result);
    } catch (requestError) {
      if (sequence === requestSequence.current) setError(requestError);
    } finally {
      if (sequence === requestSequence.current) setLoading(false);
    }
  }, [view.page, view.search, view.status, view.sort, view.order]);

  useEffect(() => {
    load();
  }, [load]);

  const retry = useCallback(() => load(), [load]);

  return { data, loading, error, retry, refresh: retry };
}
