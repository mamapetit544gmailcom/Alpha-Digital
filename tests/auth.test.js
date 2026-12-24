import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { startServer, valid } from "./helpers.js";

let server;
beforeEach(async () => {
  server = await startServer({ RESEND_API_KEY: "test-key", EMAIL_FROM: "hello@site.test" });
});
afterEach(() => server.mf.dispose());

const ana = { name: "Ana Example", email: "ana@example.com" };

// Garde les cookies comme un navigateur.
function browser(ip = "203.0.113.1") {
  const cookies = {};
  const headers = () => ({ Cookie: Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join("; ") });
  const remember = (response) => {
    for (const line of response.headers.getSetCookie()) {
      const [, name, value] = line.match(/^(\w+)=([^;]*)/);
      if (value) cookies[name] = value;
      else delete cookies[name];
    }
    return response;
  };
  return {
    cookies,
    askCode: async (data) =>
      remember(await server.post("/api/auth/code", { turnstileToken: "human-account", ...data }, { ip, headers: headers() })),
    enter: async (code) => remember(await server.post("/api/auth/verify", { code }, { ip, headers: headers() })),
    logout: async () => remember(await server.post("/api/auth/logout", {}, { ip, headers: headers() })),
    me: () => server.mf.dispatchFetch("https://site.test/api/me", { headers: headers() }),
  };
}

async function lastCode(expected = 1) {
  for (let i = 0; i < 100 && server.emails.length < expected; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(server.emails.length, expected);
  return server.emails.at(-1).text.match(/\b\d{6}\b/)[0];
}

async function signUp(data = ana, ip) {
  const visitor = browser(ip);
  const before = server.emails.length;
  assert.equal((await visitor.askCode(data)).status, 200);
  assert.equal((await visitor.enter(await lastCode(before + 1))).status, 200);
  return visitor;
}
const wrong = (code) => (code === "000000" ? "111111" : "000000");

test("inscription, déconnexion, puis connexion", async () => {
  const visitor = await signUp();
  assert.deepEqual(server.emails[0].to, [ana.email]);
  assert.deepEqual(await (await visitor.me()).json(), { ...ana, requests: [] });

  await visitor.logout();
  assert.equal((await visitor.me()).status, 401);

  await visitor.askCode({ email: "ANA@Example.com" }); // les majuscules ne changent rien
  assert.equal((await visitor.enter(await lastCode(2))).status, 200);
  assert.equal((await (await visitor.me()).json()).name, ana.name);
});

test("un client voit ses demandes et jamais celles d'un autre", async () => {
  await server.send({ ...valid, email: "Ana@example.com", message: "Message secret de Ana." });
  await server.send({ ...valid, email: "bob@example.com", message: "Message secret de Bob." });
  const anaBrowser = await signUp();
  const bobBrowser = await signUp({ name: "Bob", email: "bob@example.com" }, "203.0.113.2");

  const seenByAna = (await (await anaBrowser.me()).json()).requests;
  const seenByBob = (await (await bobBrowser.me()).json()).requests;
  assert.deepEqual(seenByAna.map((r) => r.message), ["Message secret de Ana."]);
  assert.deepEqual(seenByBob.map((r) => r.message), ["Message secret de Bob."]);

  // Demander l'adresse d'un autre dans l'URL ne change rien.
  const attempt = await server.mf.dispatchFetch("https://site.test/api/me?email=bob@example.com&id=2", {
    headers: { Cookie: `session=${anaBrowser.cookies.session}` },
  });
  assert.equal((await attempt.json()).email, ana.email);
});

test("sans session valable, aucune donnée n'est donnée", async () => {
  const visitor = await signUp();
  const me = (cookie) => server.mf.dispatchFetch("https://site.test/api/me", { headers: cookie ? { Cookie: cookie } : {} });
  assert.equal((await me()).status, 401);
  assert.equal((await me(`session=${"a".repeat(64)}`)).status, 401);
  assert.equal((await me("session=' OR 1=1 --")).status, 401);

  await server.db.prepare("UPDATE sessions SET expires_at = 0").run();
  assert.equal((await visitor.me()).status, 401, "session expirée");
});

test("après cinq erreurs, même le bon code est refusé", async () => {
  const visitor = browser();
  await visitor.askCode(ana);
  const code = await lastCode();
  for (let i = 0; i < 5; i++) assert.equal((await visitor.enter(wrong(code))).status, 400);
  assert.equal((await visitor.enter(code)).status, 400);
});

test("un code expiré, déjà utilisé ou pris depuis un autre navigateur est refusé", async () => {
  const visitor = browser();
  await visitor.askCode(ana);
  const code = await lastCode();
  assert.equal((await browser().enter(code)).status, 400, "autre navigateur");

  const challenge = visitor.cookies.challenge;
  assert.equal((await visitor.enter(code)).status, 200);
  visitor.cookies.challenge = challenge;
  assert.equal((await visitor.enter(code)).status, 400, "déjà utilisé");

  await visitor.askCode({ email: ana.email });
  const second = await lastCode(2);
  await server.db.prepare("UPDATE login_codes SET expires_at = 0").run();
  assert.equal((await visitor.enter(second)).status, 400, "expiré");
});

test("une adresse sans compte reçoit la même réponse, sans email ni compte créé", async () => {
  await signUp();
  const known = await browser().askCode({ email: ana.email });
  const unknown = await browser().askCode({ email: "nobody@example.com" });
  assert.equal(unknown.status, known.status);
  assert.deepEqual(await unknown.json(), await known.json());
  const shape = (r) => r.headers.getSetCookie()[0].replace(/[0-9a-f]{64}/, "X");
  assert.equal(shape(unknown), shape(known));
  await lastCode(2);
  assert.equal((await server.db.prepare("SELECT COUNT(*) AS n FROM users").first()).n, 1);
});

test("se réinscrire avec une adresse connue ne change pas le nom du compte", async () => {
  await signUp();
  const again = await signUp({ ...ana, name: "Someone Else" });
  assert.equal((await (await again.me()).json()).name, ana.name);
});

test("les demandes de code sont limitées, et les robots refusés", async () => {
  assert.equal((await browser().askCode({ ...ana, turnstileToken: "robot" })).status, 403);
  assert.equal((await browser().askCode({ ...ana, turnstileToken: "human" })).status, 403, "jeton du formulaire de contact");
  assert.equal((await browser().askCode({ ...ana, email: "bad" })).status, 400);
  assert.equal((await browser().askCode({ ...ana, name: " " })).status, 400);
  for (let i = 0; i < 5; i++) assert.equal((await browser(`203.0.113.${i + 10}`).askCode(ana)).status, 200);
  assert.equal((await browser("203.0.113.99").askCode(ana)).status, 429, "même email, autre connexion");
});

test("les cookies sont protégés et rien de secret n'est lisible dans la base", async () => {
  const visitor = browser();
  const first = await visitor.askCode(ana);
  const code = await lastCode();
  const codes = JSON.stringify((await server.db.prepare("SELECT * FROM login_codes").all()).results);
  assert.ok(!codes.includes(code) && !codes.includes(visitor.cookies.challenge));
  const second = await visitor.enter(code);
  for (const line of [...first.headers.getSetCookie(), ...second.headers.getSetCookie()]) {
    assert.match(line, /HttpOnly; SameSite=Lax; Secure$/);
  }
  const sessions = JSON.stringify((await server.db.prepare("SELECT * FROM sessions").all()).results);
  assert.ok(!sessions.includes(visitor.cookies.session));
});

test("en ligne sans service d'email, les comptes restent fermés", async () => {
  const closed = await startServer();
  try {
    const response = await closed.post("/api/auth/code", { ...ana, turnstileToken: "human-account" });
    assert.equal(response.status, 503);
  } finally {
    await closed.mf.dispose();
  }
});

test("un autre site ne peut pas déconnecter un client", async () => {
  const visitor = await signUp();
  const response = await server.post("/api/auth/logout", {}, {
    headers: { Origin: "https://evil.test", Cookie: `session=${visitor.cookies.session}` },
  });
  assert.equal(response.status, 403);
  assert.equal((await visitor.me()).status, 200);
});
