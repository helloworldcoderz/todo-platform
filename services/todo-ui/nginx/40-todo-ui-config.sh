#!/bin/sh
# Writes /config.js from TODO_UI_* environment variables when the container starts.
# Values are copied only if they contain safe characters; anything else is written as an
# empty string so the UI shows its configuration error screen. Values are never logged.
# This script never fails container start: the UI owns the error presentation.

CONFIG_FILE="${TODO_UI_CONFIG_FILE:-/usr/share/nginx/html/config.js}"

safe_value() {
    name="$1"
    value="$2"
    if [ -z "$value" ]; then
        echo "todo-ui config: $name is not set" >&2
        printf ''
    elif printf '%s' "$value" | grep -Eq '^[A-Za-z0-9._:/-]+$'; then
        printf '%s' "$value"
    else
        echo "todo-ui config: $name contains unsupported characters and was ignored" >&2
        printf ''
    fi
}

tenant_id="$(safe_value TODO_UI_TENANT_ID "${TODO_UI_TENANT_ID:-}")"
client_id="$(safe_value TODO_UI_CLIENT_ID "${TODO_UI_CLIENT_ID:-}")"
api_scope="$(safe_value TODO_UI_API_SCOPE "${TODO_UI_API_SCOPE:-}")"

if printf 'window.__TODO_UI_CONFIG__ = {"tenantId":"%s","clientId":"%s","apiScope":"%s"};\n' \
    "$tenant_id" "$client_id" "$api_scope" > "$CONFIG_FILE"; then
    echo "todo-ui config: wrote $CONFIG_FILE" >&2
else
    echo "todo-ui config: could not write $CONFIG_FILE" >&2
fi

exit 0
