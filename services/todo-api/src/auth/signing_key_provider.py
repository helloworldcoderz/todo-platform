import json
import threading
import time
from collections.abc import Mapping
from http.client import HTTPException as HTTPClientError
from typing import Protocol
from urllib.error import URLError
from urllib.parse import urlparse
from urllib.request import urlopen

import jwt
from cryptography.hazmat.primitives.asymmetric.rsa import RSAPublicKey

from src.config import settings

JWKS_CACHE_SECONDS = 3600
HTTP_TIMEOUT_SECONDS = 5


class SigningKeyServiceError(Exception):
    pass


class UnknownSigningKeyError(Exception):
    pass


class SigningKeyProvider(Protocol):
    def get_signing_key(self, kid: str) -> RSAPublicKey: ...


class MicrosoftEntraSigningKeyProvider:
    def __init__(self, tenant_id: str) -> None:
        self._tenant_id = tenant_id
        self._metadata_url = (
            f"https://login.microsoftonline.com/{tenant_id}/v2.0/.well-known/openid-configuration"
        )
        self._keys: dict[str, RSAPublicKey] = {}
        self._expires_at = 0.0
        self._lock = threading.Lock()

    def get_signing_key(self, kid: str) -> RSAPublicKey:
        with self._lock:
            if time.monotonic() >= self._expires_at or kid not in self._keys:
                self._refresh()
            signing_key = self._keys.get(kid)
            if signing_key is None:
                raise UnknownSigningKeyError(kid)
            return signing_key

    def _refresh(self) -> None:
        try:
            metadata = self._fetch_json(self._metadata_url)
            expected_issuer = f"https://login.microsoftonline.com/{self._tenant_id}/v2.0"
            issuer = metadata.get("issuer")
            jwks_uri = metadata.get("jwks_uri")
            if issuer != expected_issuer or not isinstance(jwks_uri, str):
                raise SigningKeyServiceError("Invalid OpenID metadata")
            try:
                parsed_uri = urlparse(jwks_uri)
            except ValueError as exc:
                raise SigningKeyServiceError("Invalid signing-key endpoint") from exc
            if parsed_uri.scheme != "https" or parsed_uri.hostname != "login.microsoftonline.com":
                raise SigningKeyServiceError("Invalid signing-key endpoint")

            jwks = self._fetch_json(jwks_uri)
            raw_keys = jwks.get("keys")
            if not isinstance(raw_keys, list):
                raise SigningKeyServiceError("Invalid signing-key document")

            keys: dict[str, RSAPublicKey] = {}
            for raw_key in raw_keys:
                if not isinstance(raw_key, Mapping):
                    raise SigningKeyServiceError("Invalid signing-key entry")
                if raw_key.get("kty") != "RSA" or raw_key.get("use", "sig") != "sig":
                    continue
                if raw_key.get("alg", "RS256") != "RS256":
                    continue
                kid = raw_key.get("kid")
                if not isinstance(kid, str) or not kid:
                    raise SigningKeyServiceError("Signing key has no key identifier")
                try:
                    keys[kid] = jwt.PyJWK.from_dict(dict(raw_key), algorithm="RS256").key
                except (jwt.PyJWTError, TypeError, ValueError) as exc:
                    raise SigningKeyServiceError("Unable to parse signing key") from exc

            if not keys:
                raise SigningKeyServiceError("No usable signing keys were found")
        except (
            HTTPClientError,
            URLError,
            OSError,
            TimeoutError,
            UnicodeDecodeError,
            json.JSONDecodeError,
        ) as exc:
            raise SigningKeyServiceError("Unable to fetch signing keys") from exc

        self._keys = keys
        self._expires_at = time.monotonic() + JWKS_CACHE_SECONDS

    @staticmethod
    def _fetch_json(url: str) -> dict[str, object]:
        try:
            with urlopen(url, timeout=HTTP_TIMEOUT_SECONDS) as response:
                payload: object = json.loads(response.read())
        except (
            HTTPClientError,
            URLError,
            OSError,
            TimeoutError,
            UnicodeDecodeError,
            json.JSONDecodeError,
        ) as exc:
            raise SigningKeyServiceError("Unable to fetch signing-key metadata") from exc
        if not isinstance(payload, dict):
            raise SigningKeyServiceError("Invalid signing-key metadata")
        return payload


_signing_key_provider = MicrosoftEntraSigningKeyProvider(str(settings.tenant_id))


def get_signing_key_provider() -> SigningKeyProvider:
    return _signing_key_provider
