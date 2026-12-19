const SIGNED_OUT_PARAM = "signedOut";
const REASONS = new Set(["initial", "recovery", "user"]);

function currentLocation() {
  return window.location;
}

function replaceAddress(address) {
  window.history.replaceState(window.history.state, "", address);
}

function addressWithoutMarker(location) {
  const params = new URLSearchParams(location.search);
  params.delete(SIGNED_OUT_PARAM);
  const query = params.toString();
  return `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
}

/** A same-origin path: starts with one "/" and is not protocol-relative. */
export function isSafeReturnAddress(value) {
  return (
    typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.startsWith("/\\")
  );
}

/** The current path, query, and hash, without the signed-out marker. */
export function captureReturnAddress(location = currentLocation()) {
  return addressWithoutMarker(location);
}

export function encodeRedirectState({ returnTo, reason }) {
  return JSON.stringify({ returnTo, reason });
}

/** Parses MSAL's state parameter; unsafe or malformed values fall back to "/". */
export function decodeRedirectState(state) {
  try {
    const parsed = JSON.parse(state);
    return {
      returnTo: isSafeReturnAddress(parsed?.returnTo) ? parsed.returnTo : "/",
      reason: REASONS.has(parsed?.reason) ? parsed.reason : null,
    };
  } catch {
    return { returnTo: "/", reason: null };
  }
}

export function restoreReturnAddress(returnTo) {
  replaceAddress(isSafeReturnAddress(returnTo) ? returnTo : "/");
}

export function hasSignedOutMarker(location = currentLocation()) {
  return new URLSearchParams(location.search).get(SIGNED_OUT_PARAM) === "1";
}

export function setSignedOutMarker() {
  const location = currentLocation();
  const params = new URLSearchParams(location.search);
  params.set(SIGNED_OUT_PARAM, "1");
  replaceAddress(`${location.pathname}?${params.toString()}${location.hash}`);
}

export function clearSignedOutMarker() {
  const location = currentLocation();
  if (!new URLSearchParams(location.search).has(SIGNED_OUT_PARAM)) return;
  replaceAddress(addressWithoutMarker(location));
}
