import { useCallback, useState } from "react";
import { createTodoApiClient } from "../../lib/apiClient.js";

export function isNotFound(error) {
  return error?.status === 404 || error?.response?.status === 404;
}

export function useSaveTodo(onSuccess) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const [notFound, setNotFound] = useState(false);

  const save = useCallback(
    async (todo, draft) => {
      setPending(true);
      setProblem("");
      setNotFound(false);
      try {
        const api = createTodoApiClient();
        if (todo) await api.v1TodosTodoIdPatch(todo.id, draft);
        else await api.v1TodosPost(draft);
        onSuccess?.();
        return { success: true };
      } catch (error) {
        if (todo && isNotFound(error)) {
          setNotFound(true);
          return { success: false, notFound: true };
        }
        setProblem(
          error?.response?.body?.detail ||
            error?.body?.detail ||
            error?.message ||
            "The todo could not be saved.",
        );
        return { success: false, notFound: false };
      } finally {
        setPending(false);
      }
    },
    [onSuccess],
  );

  return { save, pending, problem, notFound };
}
