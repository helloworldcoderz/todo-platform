import AuthGate from "./features/auth/AuthGate.jsx";
import TodoListPage from "./features/todos/TodoListPage.jsx";

export default function App({ session }) {
  return (
    <AuthGate session={session}>
      <TodoListPage />
    </AuthGate>
  );
}
