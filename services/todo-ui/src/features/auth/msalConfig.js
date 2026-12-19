import { LogLevel } from "@azure/msal-browser";

function logMsalMessage(level, message, containsPii) {
  if (containsPii) return;
  if (level === LogLevel.Error || level === LogLevel.Warning) {
    console.warn(message);
  }
}

/**
 * MSAL options derived from the validated runtime configuration.
 * The cache lives in session storage only (one session per tab, ended with the
 * browser); verifySSO stays off because it writes to local storage.
 */
export function buildMsalOptions(config) {
  const origin = `${window.location.origin}/`;
  return {
    auth: {
      clientId: config.clientId,
      authority: `https://login.microsoftonline.com/${config.tenantId}`,
      redirectUri: origin,
      postLogoutRedirectUri: origin,
      verifySSO: false,
    },
    cache: {
      cacheLocation: "sessionStorage",
    },
    system: {
      loggerOptions: {
        logLevel: LogLevel.Warning,
        piiLoggingEnabled: false,
        loggerCallback: logMsalMessage,
      },
    },
  };
}
