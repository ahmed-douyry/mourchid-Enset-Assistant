"""Crée deux comptes de démonstration locaux sans publier leurs mots de passe.

Exécution depuis backend : uv run python -m app.scripts.bootstrap_keycloak
"""

from __future__ import annotations

import os
import secrets
from pathlib import Path

import httpx
from dotenv import dotenv_values


ROOT = Path(__file__).resolve().parents[3]
CREDENTIALS = ROOT / ".keycloak-demo-users"
BASE_URL = "http://127.0.0.1:8080"


def _credentials() -> dict[str, str]:
    if CREDENTIALS.exists():
        return {k: str(v) for k, v in dotenv_values(CREDENTIALS).items() if v is not None}
    values = {
        "STUDENT_USERNAME": "student-demo",
        "STUDENT_PASSWORD": secrets.token_urlsafe(24),
        "ADMIN_USERNAME": "admin-demo",
        "ADMIN_PASSWORD": secrets.token_urlsafe(24),
    }
    fd = os.open(CREDENTIALS, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as file:
        for key, value in values.items():
            file.write(f"{key}={value}\n")
    return values


def main() -> None:
    admin = dotenv_values(ROOT / ".env")
    admin_user = admin.get("KEYCLOAK_ADMIN_USER") or "kc-admin"
    admin_password = admin.get("KEYCLOAK_ADMIN_PASSWORD")
    if not admin_password:
        raise SystemExit("KEYCLOAK_ADMIN_PASSWORD manquant dans le .env racine")

    with httpx.Client(base_url=BASE_URL, timeout=10.0) as client:
        response = client.post(
            "/realms/master/protocol/openid-connect/token",
            data={
                "grant_type": "password",
                "client_id": "admin-cli",
                "username": admin_user,
                "password": admin_password,
            },
        )
        response.raise_for_status()
        client.headers["Authorization"] = f"Bearer {response.json()['access_token']}"

        realm_response = client.get("/admin/realms/mourchid")
        realm_response.raise_for_status()
        realm = realm_response.json()
        realm.update({
            "loginTheme": "mourchid",
            "internationalizationEnabled": True,
            "defaultLocale": "fr",
            "supportedLocales": ["fr", "en"],
        })
        theme_response = client.put("/admin/realms/mourchid", json=realm)
        theme_response.raise_for_status()

        clients = client.get("/admin/realms/mourchid/clients", params={"clientId": "mourchid-api"})
        clients.raise_for_status()
        api_client = next((item for item in clients.json() if item.get("clientId") == "mourchid-api"), None)
        if api_client is None:
            raise RuntimeError("Client mourchid-api absent : vérifier l'import du realm")
        client_id = api_client["id"]

        credentials = _credentials()
        for profile in ("STUDENT", "ADMIN"):
            username = credentials[f"{profile}_USERNAME"]
            password = credentials[f"{profile}_PASSWORD"]
            profile_data = {
                "username": username,
                "enabled": True,
                "email": f"{username}@example.invalid",
                "emailVerified": True,
                "firstName": "Etudiant" if profile == "STUDENT" else "Admin",
                "lastName": "Demo",
            }
            users = client.get("/admin/realms/mourchid/users", params={"username": username, "exact": "true"})
            users.raise_for_status()
            found = next((item for item in users.json() if item.get("username") == username), None)
            if found is None:
                created = client.post(
                    "/admin/realms/mourchid/users",
                    json={**profile_data, "credentials": [{"type": "password", "value": password, "temporary": False}]},
                )
                created.raise_for_status()
                user_id = created.headers["Location"].rstrip("/").rsplit("/", 1)[-1]
            else:
                user_id = found["id"]
                updated = client.put(f"/admin/realms/mourchid/users/{user_id}", json=profile_data)
                updated.raise_for_status()

            role_name = "student" if profile == "STUDENT" else "admin"
            role = client.get(f"/admin/realms/mourchid/clients/{client_id}/roles/{role_name}")
            role.raise_for_status()
            assigned = client.post(
                f"/admin/realms/mourchid/users/{user_id}/role-mappings/clients/{client_id}",
                json=[role.json()],
            )
            assigned.raise_for_status()

    print(f"Comptes de démonstration prêts. Identifiants enregistrés dans {CREDENTIALS} (mode 600).")


if __name__ == "__main__":
    main()
