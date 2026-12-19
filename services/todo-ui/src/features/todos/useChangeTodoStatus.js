import { useCallback, useState } from "react";
import { createTodoApiClient } from "../../lib/apiClient.js";

export function isStatusNotFound(error) {
  return error?.status === 404 || error?.response?.status === 404;
}

export function getStatusProblem(error) {
  return (
    error?.response?.body?.detail ||
    error?.message ||
    "The status could not be changed."
  );
}

export function useChangeTodoStatus(onRefresh) {
  const [problem, setProblem] = useState("");
  const [notFound, setNotFound] = useState(false);

  const changeStatus = useCallback(
    async (todo, status) => {
      setProblem("");
      setNotFound(false);
      try {
        const api = createTodoApiClient();
        await api.v1TodosTodoIdPatch(todo.id, { status });
        await onRefresh?.();
        return { success: true };
      } catch (error) {
        if (isStatusNotFound(error)) {
          setNotFound(true);
          await onRefresh?.();
          return { success: false, notFound: true };
        }
        setProblem(getStatusProblem(error));
        return { success: false, notFound: false };
      }
    },
    [onRefresh],
  );

  return { changeStatus, problem, notFound };
}
