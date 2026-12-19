import { useSyncExternalStore } from "react";
import { AuthStatus } from "./authSession.js";
import {
  AccessDeniedScreen,
  LoadingScreen,
  SignInFailedScreen,
  SignedOutScreen,
} from "./AuthScreens.jsx";
import { AuthSessionProvider } from "./useAuthSession.js";

/** Renders exactly one screen for the session status; children only when signed in. */
export default function AuthGate({ session, children }) {
  const { status, failureReason, errorCode } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  const signIn = () => session.signIn("user");

  let content;
  switch (status) {
    case AuthStatus.SIGNED_IN:
      content = children;
      break;
    case AuthStatus.SIGNED_OUT:
      content = <SignedOutScreen onSignIn={signIn} />;
      break;
    case AuthStatus.SIGN_IN_FAILED:
      content = (
        <SignInFailedScreen
          failureReason={failureReason}
          errorCode={errorCode}
          onSignIn={signIn}
        />
      );
      break;
    case AuthStatus.ACCESS_DENIED:
      content = <AccessDeniedScreen />;
      break;
    case AuthStatus.REDIRECTING:
      content = <LoadingScreen message="Redirecting to sign-in…" />;
      break;
    default:
      content = <LoadingScreen message="Checking sign-in…" />;
  }

  return <AuthSessionProvider session={session}>{content}</AuthSessionProvider>;
}
