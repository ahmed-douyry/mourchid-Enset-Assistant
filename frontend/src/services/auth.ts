import Keycloak from "keycloak-js";

const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL || "http://localhost:8080",
  realm: import.meta.env.VITE_KEYCLOAK_REALM || "mourchid",
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID || "mourchid-web",
});

let initialization: Promise<boolean> | undefined;

export function initializeAuth(): Promise<boolean> {
  sessionStorage.removeItem("mourchid_token"); // ancien jeton partagé
  initialization ??= keycloak.init({ onLoad: "login-required", pkceMethod: "S256", checkLoginIframe: false });
  return initialization;
}

export function getCurrentRole(): "admin" | "student" | null {
  if (!keycloak.authenticated) return null;
  if (keycloak.hasResourceRole("admin", "mourchid-api")) return "admin";
  if (keycloak.hasResourceRole("student", "mourchid-api")) return "student";
  return null;
}

export async function getAccessToken(): Promise<string> {
  if (!keycloak.authenticated) throw new Error("Authentification requise");
  await keycloak.updateToken(30);
  if (!keycloak.token) throw new Error("Jeton d'accès absent");
  return keycloak.token;
}

export async function logout(): Promise<void> {
  await keycloak.logout({ redirectUri: window.location.origin });
}

export async function login(): Promise<void> {
  await keycloak.login();
}
