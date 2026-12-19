import {
  createContext,
  createElement,
  useContext,
  useSyncExternalStore,
} from "react";

const AuthSessionContext = createContext(null);

const noSubscription = () => () => {};
const noSnapshot = () => null;

export function AuthSessionProvider({ session, children }) {
  return createElement(
    AuthSessionContext.Provider,
    { value: session },
    children,
  );
}

/** Returns { session, snapshot } inside an AuthSessionProvider, otherwise null. */
export function useAuthSession() {
  const session = useContext(AuthSessionContext);
  const snapshot = useSyncExternalStore(
    session ? session.subscribe : noSubscription,
    session ? session.getSnapshot : noSnapshot,
  );
  return session ? { session, snapshot } : null;
}
