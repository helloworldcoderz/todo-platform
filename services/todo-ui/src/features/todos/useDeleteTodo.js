import { useCallback, useState } from "react";
import { createTodoApiClient } from "../../lib/apiClient.js";

export function isDeleteNotFound(error) {
  return error?.status === 404 || error?.response?.status === 404;
}

export function getDeleteProblem(error) {
  return (
    error?.response?.body?.detail ||
    error?.message ||
    "The todo could not be deleted."
  );
}

export function useDeleteTodo(onRefresh) {
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState("");
  const [notFound, setNotFound] = useState(false);

  const deleteTodo = useCallback(
    async (todo) => {
      setPending(true);
      setProblem("");
      setNotFound(false);
      try {
        const api = createTodoApiClient();
        await api.v1TodosTodoIdDelete(todo.id);
        await onRefresh?.();
        return { success: true };
      } catch (error) {
        if (isDeleteNotFound(error)) {
          setNotFound(true);
          await onRefresh?.();
          return { success: false, notFound: true };
        }
        setProblem(getDeleteProblem(error));
        return { success: false, notFound: false };
      } finally {
        setPending(false);
      }
    },
    [onRefresh],
  );

  return { deleteTodo, pending, problem, notFound };
}
