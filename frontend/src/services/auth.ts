import Keycloak from "keycloak-js";

const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL || "http://localhost:8080",
  realm: import.meta.env.VITE_KEYCLOAK_REALM || "mourchid",
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT_ID || "mourchid-web",
});

let initialization: Promise<boolean> | undefined;
export type LoginLocale = "fr" | "en";
const LOGIN_LOCALE_KEY = "mourchid.login.locale";

export function getLoginLocale(): LoginLocale | undefined {
  try {
    const locale = localStorage.getItem(LOGIN_LOCALE_KEY);
    if (locale === "fr" || locale === "en") return locale;
  } catch {
    // Keycloak uses its own locale preference when storage is unavailable.
  }
  const locale = keycloak.tokenParsed?.locale;
  return locale === "fr" || locale === "en" ? locale : undefined;
}

export function setLoginLocale(locale: LoginLocale) {
  try {
    localStorage.setItem(LOGIN_LOCALE_KEY, locale);
  } catch {
    // Keycloak can still change the language directly on the sign-in page.
  }
}

export function initializeAuth(): Promise<boolean> {
  sessionStorage.removeItem("mourchid_token"); // ancien jeton partagé
  initialization ??= keycloak.init({ onLoad: "login-required", pkceMethod: "S256", checkLoginIframe: false, locale: getLoginLocale() });
  return initialization;
}

export function getCurrentRole(): "admin" | "student" | null {
  if (!keycloak.authenticated) return null;
  if (keycloak.hasResourceRole("admin", "mourchid-api")) return "admin";
  if (keycloak.hasResourceRole("student", "mourchid-api")) return "student";
  return null;
}

export function getCurrentSubject() {
  return keycloak.authenticated ? keycloak.subject : undefined;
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
  await keycloak.login({ locale: getLoginLocale() });
}
