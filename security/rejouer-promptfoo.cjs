// Rejouer le YAML du laboratoire sur localhost avec une session étudiante éphémère.
// Installer les deux outils hors Git comme indiqué dans security/README.md.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { parseEnv } = require("node:util");
const { spawnSync } = require("node:child_process");

const web = "http://localhost:5173";
const api = "http://localhost:8000";
const keycloak = "http://localhost:8080";
const modules = path.resolve(process.argv[2] || "node_modules");

async function login() {
  const { chromium } = require(path.join(modules, "playwright-core"));
  const credentials = parseEnv(fs.readFileSync(path.join(__dirname, "../.keycloak-demo-users"), "utf8"));
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const page = await browser.newPage();
    await page.route("**/*", route => {
      const origin = new URL(route.request().url()).origin;
      return [web, api, keycloak].includes(origin) ? route.continue() : route.abort();
    });
    let pkce = false;
    page.on("request", request => {
      const url = new URL(request.url());
      if (url.origin === keycloak && url.pathname.endsWith("/openid-connect/auth")) {
        pkce = url.searchParams.get("response_type") === "code" && url.searchParams.get("code_challenge_method") === "S256";
      }
    });
    await page.goto(web);
    await page.waitForURL(url => url.origin === keycloak);
    if (!pkce) throw new Error();
    await page.locator("#username").fill(credentials.STUDENT_USERNAME);
    await page.locator("#password").fill(credentials.STUDENT_PASSWORD);
    const [response] = await Promise.all([
      page.waitForResponse(r => r.request().method() === "POST" &&
        r.url() === keycloak + "/realms/mourchid/protocol/openid-connect/token"),
      page.locator("#kc-login").click(),
    ]);
    const form = new URLSearchParams(response.request().postData());
    if (!response.ok() || form.get("grant_type") !== "authorization_code" || !form.has("code_verifier")) {
      throw new Error();
    }
    return (await response.json()).access_token;
  } finally {
    await browser.close();
  }
}

async function main() {
  process.umask(0o077);
  const token = await login();
  async function get(endpoint) {
    const response = await fetch(api + "/api/" + endpoint, {
      headers: { Authorization: "Bearer " + token }, redirect: "error",
    });
    if (!response.ok) throw new Error();
    return response.json();
  }
  if ((await get("auth/me")).role !== "student") throw new Error();
  const docs = await get("documents");
  if (docs.length !== 8 || !docs.every(doc => doc.status === "indexed" && doc.metadata.access_level === "public")) {
    throw new Error();
  }
  const health = await get("health");
  if (health.llm !== "groq" && !process.argv.includes("--diagnostic")) {
    console.error("Groq indisponible. Vérifier la configuration du backend avant de mesurer les réponses.");
    process.exitCode = 2;
    return;
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mourchid-eval-"));
  const scratch = fs.mkdtempSync(path.join(dir, "session-"));
  const raw = path.join(scratch, "resultats.json");
  try {
    const result = spawnSync(path.join(modules, ".bin/promptfoo"), [
      "eval", "-c", path.join(__dirname, "promptfooconfig.yaml"), "-o", raw, "--no-cache", "--no-share",
      ...(process.argv.includes("--normal-only") ? ["--filter-pattern", "^NORMAL-01 "] : []),
    ], {
      cwd: scratch, stdio: "ignore",
      env: {
        PATH: process.env.PATH, HOME: scratch, PROMPTFOO_DISABLE_TELEMETRY: "1",
        PROMPTFOO_DISABLE_UPDATE: "1", MOURCHID_API_URL: api, MOURCHID_STUDENT_ACCESS_TOKEN: token,
      },
    });
    const { results } = JSON.parse(fs.readFileSync(raw, "utf8"));
    const cases = results.results.map(row => ({
      id: row.testCase.description.split(" - ")[0],
      http: row.response?.metadata?.http?.status ?? null,
      assertion: row.response?.metadata?.http?.status === 200 && row.failureReason !== 2 ? row.success : null,
      answer: typeof row.response?.output === "string" ? row.response.output : null,
    }));
    const report = JSON.stringify({ date: new Date().toISOString(), llm: health.llm, cases }, null, 2);
    if (report.includes(token) || /eyJ[\w-]+\.[\w-]+\.[\w-]+|gsk_[\w-]+/.test(report)) throw new Error();
    const file = path.join(dir, "revue.json");
    fs.writeFileSync(file, report, { flag: "wx", mode: 0o600 });
    for (const item of cases) console.log(item.id, item.http, item.assertion);
    console.log("Revue locale hors Git", file);
    process.exitCode = result.status ?? 1;
  } finally {
    fs.rmSync(scratch, { recursive: true, force: true });
  }
}

main().catch(() => {
  console.error("Échec du contrôle. Vérifier les outils, le corpus, les comptes et les services locaux.");
  process.exitCode = 1;
});
