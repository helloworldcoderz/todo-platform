import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { PublicClientApplication } from "@azure/msal-browser";
import { MsalProvider } from "@azure/msal-react";
import App from "./App.jsx";
import { readRuntimeConfig } from "./config/runtimeConfig.js";
import {
  ConfigErrorScreen,
  LoadingScreen,
} from "./features/auth/AuthScreens.jsx";
import { createAuthSession } from "./features/auth/authSession.js";
import { buildMsalOptions } from "./features/auth/msalConfig.js";
import {
  decodeRedirectState,
  restoreReturnAddress,
} from "./features/auth/returnAddress.js";
import { setAuthSession } from "./lib/apiClient.js";

/**
 * Starts the app: loading screen first (never a blank page), then runtime configuration,
 * MSAL start-up and redirect handling, and finally the signed-in or sign-in screens.
 */
export async function bootstrap(rootElement) {
  const root = createRoot(rootElement);
  const render = (node) => root.render(<StrictMode>{node}</StrictMode>);

  render(<LoadingScreen message="Checking sign-in…" />);

  const configResult = readRuntimeConfig();
  if (!configResult.ok) {
    render(<ConfigErrorScreen problems={configResult.problems} />);
    return { root, session: null };
  }
  const { config } = configResult;

  const msal = new PublicClientApplication(buildMsalOptions(config));
  let outcome;
  try {
    await msal.initialize();
    const result = await msal.handleRedirectPromise({
      navigateToLoginRequestUrl: false,
    });
    outcome = { result };
    if (result?.state)
      restoreReturnAddress(decodeRedirectState(result.state).returnTo);
  } catch (error) {
    outcome = { error };
  }

  const session = createAuthSession({ msal, config });
  setAuthSession(session);
  session.start(outcome);

  render(
    <MsalProvider instance={msal}>
      <App session={session} />
    </MsalProvider>,
  );
  return { root, session };
}
