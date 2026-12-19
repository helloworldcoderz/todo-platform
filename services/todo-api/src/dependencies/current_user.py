import logging
import uuid
from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from src.auth.signing_key_provider import (
    SigningKeyProvider,
    SigningKeyServiceError,
    get_signing_key_provider,
)
from src.auth.token_validator import (
    InsufficientScopeError,
    InvalidAccessTokenError,
    validate_access_token,
)


@dataclass(frozen=True)
class CurrentUser:
    id: uuid.UUID


logger = logging.getLogger(__name__)
bearer_scheme = HTTPBearer(auto_error=False, scheme_name="BearerAuth")


def get_current_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None,
        Depends(bearer_scheme),
    ],
    key_provider: Annotated[SigningKeyProvider, Depends(get_signing_key_provider)],
) -> CurrentUser:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized",
            headers={"WWW-Authenticate": "Bearer"},
        )

    try:
        user_id = validate_access_token(credentials.credentials, key_provider)
    except InvalidAccessTokenError as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Unauthorized",
            headers={"WWW-Authenticate": "Bearer"},
        ) from exc
    except InsufficientScopeError as exc:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden",
        ) from exc
    except SigningKeyServiceError as exc:
        logger.error("Microsoft Entra signing-key service is unavailable")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Authentication service unavailable",
        ) from exc
    return CurrentUser(id=user_id)
