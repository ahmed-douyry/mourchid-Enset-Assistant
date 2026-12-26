"""Authentification Keycloak et autorisations applicatives."""

from __future__ import annotations

import asyncio
from collections import defaultdict, deque
from dataclasses import dataclass
from time import monotonic

import httpx
import jwt
from fastapi import Depends, Header, HTTPException
from jwt import PyJWK

from app.config import get_settings


@dataclass(frozen=True)
class Principal:
    role: str
    subject: str = ""


_jwks: dict | None = None
_jwks_fetched_at = 0.0
_jwks_lock = asyncio.Lock()
_JWKS_TTL_SECONDS = 300


def _unauthorized() -> HTTPException:
    return HTTPException(status_code=401, detail="Jeton invalide ou expiré", headers={"WWW-Authenticate": "Bearer"})


async def _get_jwks(url: str) -> dict:
    global _jwks, _jwks_fetched_at
    now = monotonic()
    if _jwks is not None and now - _jwks_fetched_at < _JWKS_TTL_SECONDS:
        return _jwks
    async with _jwks_lock:
        now = monotonic()
        if _jwks is not None and now - _jwks_fetched_at < _JWKS_TTL_SECONDS:
            return _jwks
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.get(url)
                response.raise_for_status()
                data = response.json()
            if not isinstance(data, dict) or not isinstance(data.get("keys"), list):
                raise ValueError("JWKS incorrect")
        except (httpx.HTTPError, ValueError) as exc:
            raise HTTPException(status_code=503, detail="Service d'authentification indisponible") from exc
        _jwks = data
        _jwks_fetched_at = now
        return data


async def current_principal(authorization: str | None = Header(default=None)) -> Principal:
    settings = get_settings()
    issuer = settings.keycloak_issuer.rstrip("/")
    if not issuer.startswith(("https://", "http://localhost:", "http://127.0.0.1:")):
        raise HTTPException(status_code=503, detail="Émetteur Keycloak non configuré")
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() != "bearer" or not token or len(token) > 8192:
        raise HTTPException(status_code=401, detail="Authentification requise", headers={"WWW-Authenticate": "Bearer"})
    try:
        header = jwt.get_unverified_header(token)
        if header.get("alg") != "RS256" or not isinstance(header.get("kid"), str):
            raise ValueError("Algorithme ou identifiant de clé incorrect")
    except (jwt.PyJWTError, ValueError) as exc:
        raise _unauthorized() from exc

    jwks_url = settings.keycloak_jwks_url or f"{issuer}/protocol/openid-connect/certs"
    keys = (await _get_jwks(jwks_url))["keys"]
    match = next((key for key in keys if isinstance(key, dict) and key.get("kid") == header["kid"]
                  and key.get("kty") == "RSA" and key.get("use", "sig") == "sig"), None)
    if match is None:
        raise _unauthorized()
    try:
        public_key = PyJWK.from_dict(match, algorithm="RS256").key
        claims = jwt.decode(
            token,
            key=public_key,
            algorithms=["RS256"],
            audience=settings.keycloak_audience,
            issuer=issuer,
            options={"require": ["exp", "iat", "iss", "aud", "sub"]},
            leeway=5,
        )
        subject = claims["sub"]
        roles = (claims.get("resource_access") or {}).get(settings.keycloak_audience, {}).get("roles", [])
        if not isinstance(subject, str) or not subject or not isinstance(roles, list):
            raise ValueError("Profil incomplet")
    except (jwt.PyJWTError, ValueError, TypeError, AttributeError) as exc:
        raise _unauthorized() from exc
    role = "admin" if "admin" in roles else "student" if "student" in roles else None
    if role is None:
        raise HTTPException(status_code=403, detail="Profil Mourchid absent")
    return Principal(role=role, subject=subject)


def require_admin(principal: Principal = Depends(current_principal)) -> Principal:
    if principal.role != "admin":
        raise HTTPException(status_code=403, detail="Accès réservé à l'administrateur")
    return principal


def can_read(metadata: dict, principal: Principal) -> bool:
    return principal.role == "admin" or metadata.get("access_level") == "public"


_requests: dict[str, deque[float]] = defaultdict(deque)
_lock = asyncio.Lock()


async def llm_budget(principal: Principal = Depends(current_principal)) -> Principal:
    """Quota local par compte ; un magasin partagé reste nécessaire pour plusieurs instances."""
    now = monotonic()
    async with _lock:
        recent = _requests[principal.subject]
        while recent and recent[0] <= now - 60:
            recent.popleft()
        if len(recent) >= 10:
            raise HTTPException(status_code=429, detail="Limite de requêtes atteinte", headers={"Retry-After": "60"})
        recent.append(now)
    return principal
