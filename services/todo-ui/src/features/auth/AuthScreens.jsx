import AppHeader from "../../components/AppHeader.jsx";
import { useTheme } from "../theme/useTheme.js";

const buttonClass =
  "rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900";
const panelClass =
  "rounded-xl border border-dashed px-6 py-12 text-center text-slate-700 dark:text-slate-300";

function ScreenFrame({ children }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <>
      <AppHeader theme={theme} onToggleTheme={toggleTheme} />
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </>
  );
}

export function LoadingScreen({ message = "Checking sign-in…" }) {
  return (
    <ScreenFrame>
      <p
        role="status"
        className={`${panelClass} border-slate-300 text-slate-500 dark:border-slate-700 dark:text-slate-400`}
      >
        {message}
      </p>
    </ScreenFrame>
  );
}

export function ConfigErrorScreen({ problems = [] }) {
  return (
    <ScreenFrame>
      <div
        role="alert"
        className={`${panelClass} border-red-300 dark:border-red-900`}
      >
        <h2 className="mb-3 text-xl font-semibold text-slate-900 dark:text-slate-100">
          Sign-in is not configured
        </h2>
        <ul className="m-0 list-none p-0">
          {problems.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      </div>
    </ScreenFrame>
  );
}

const FAILURE_MESSAGES = {
  cancelled: "Sign-in was cancelled.",
  failed: "Sign-in failed.",
  recoveryFailed: "Your session could not be renewed.",
};

export function SignInFailedScreen({ failureReason, errorCode, onSignIn }) {
  return (
    <ScreenFrame>
      <div
        role="alert"
        className={`${panelClass} border-red-300 dark:border-red-900`}
      >
        <p className="mb-4">
          {FAILURE_MESSAGES[failureReason] ?? FAILURE_MESSAGES.failed}
        </p>
        {errorCode && (
          <p className="mb-4 text-sm text-slate-500 dark:text-slate-400">
            Error code: <code>{errorCode}</code>
          </p>
        )}
        <button type="button" className={buttonClass} onClick={onSignIn}>
          Sign in again
        </button>
      </div>
    </ScreenFrame>
  );
}

export function AccessDeniedScreen() {
  return (
    <ScreenFrame>
      <div
        role="alert"
        className={`${panelClass} border-red-300 dark:border-red-900`}
      >
        <p className="m-0">You don&apos;t have access to this application</p>
      </div>
    </ScreenFrame>
  );
}

export function SignedOutScreen({ onSignIn }) {
  return (
    <ScreenFrame>
      <div className={`${panelClass} border-slate-300 dark:border-slate-700`}>
        <p className="mb-4">You are signed out.</p>
        <button type="button" className={buttonClass} onClick={onSignIn}>
          Sign in
        </button>
      </div>
    </ScreenFrame>
  );
}
