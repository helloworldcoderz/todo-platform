import uuid

import jwt

from src.config import settings

from .signing_key_provider import (
    SigningKeyProvider,
    SigningKeyServiceError,
    UnknownSigningKeyError,
)

TOKEN_LEEWAY_SECONDS = 60


class InvalidAccessTokenError(Exception):
    pass


class InsufficientScopeError(Exception):
    pass


def validate_access_token(token: str, key_provider: SigningKeyProvider) -> uuid.UUID:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise InvalidAccessTokenError from exc
    if header.get("alg") != "RS256":
        raise InvalidAccessTokenError
    kid = header.get("kid")
    if not isinstance(kid, str) or not kid:
        raise InvalidAccessTokenError

    try:
        signing_key = key_provider.get_signing_key(kid)
    except UnknownSigningKeyError as exc:
        raise InvalidAccessTokenError from exc
    except SigningKeyServiceError:
        raise
    except KeyError as exc:
        raise InvalidAccessTokenError from exc

    expected_issuer = f"https://login.microsoftonline.com/{settings.tenant_id}/v2.0"
    try:
        claims = jwt.decode(
            token,
            signing_key,
            algorithms=["RS256"],
            audience=settings.audience,
            issuer=expected_issuer,
            leeway=TOKEN_LEEWAY_SECONDS,
            options={"require": ["exp", "iss", "aud"]},
        )
    except jwt.PyJWTError as exc:
        raise InvalidAccessTokenError from exc

    if (
        claims.get("aud") != settings.audience
        or claims.get("tid") != str(settings.tenant_id)
        or claims.get("ver") != "2.0"
    ):
        raise InvalidAccessTokenError
    oid = claims.get("oid")
    if not isinstance(oid, str):
        raise InvalidAccessTokenError
    try:
        user_id = uuid.UUID(oid)
    except ValueError as exc:
        raise InvalidAccessTokenError from exc

    scopes = claims.get("scp")
    scope_values = scopes.split(" ") if isinstance(scopes, str) else []
    if settings.required_scope not in scope_values:
        raise InsufficientScopeError
    return user_id
