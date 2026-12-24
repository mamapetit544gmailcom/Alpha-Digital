import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { startServer, valid } from "./helpers.js";

let server;
beforeEach(async () => (server = await startServer()));
afterEach(() => server.mf.dispose());

test("une demande valide est enregistrée", async () => {
  const response = await server.send(valid);
  assert.equal(response.status, 201);
  const [row] = await server.saved();
  assert.equal(row.name, "Ana Example");
  assert.equal(row.email, "ana@example.com");
  assert.equal(row.need, "Alpha Business");
  assert.equal(row.message, valid.message);
  assert.match(row.created_at, /^\d{4}-\d\d-\d\dT/);
  assert.equal(row.notified_at, null);
});

test("chaque champ invalide est refusé et rien n'est enregistré", async () => {
  const cases = [
    ["name", "   "],
    ["name", "a".repeat(101)],
    ["name", { nested: true }],
    ["email", "ana"],
    ["email", "ana@example"],
    ["email", "ana@example.com\nBcc: x@y.com"],
    ["need", "Free website"],
    ["message", "short"],
    ["message", "a".repeat(5001)],
    ["message", null],
  ];
  for (const [field, value] of cases) {
    const response = await server.send({ ...valid, [field]: value });
    assert.equal(response.status, 400, `${field}: ${JSON.stringify(value)}`);
    assert.deepEqual(Object.keys((await response.json()).fields), [field]);
  }
  assert.equal((await server.saved()).length, 0);
});

test("un contenu mal formé est refusé", async () => {
  assert.equal((await server.send("{oops")).status, 400);
  assert.equal((await server.send("null")).status, 400);
  assert.equal((await server.send(valid, { headers: { "Content-Type": "text/plain" } })).status, 415);
  assert.equal((await server.send({ ...valid, message: "a".repeat(40_000) })).status, 413);
  assert.equal((await server.saved()).length, 0);
});

test("les robots sont refusés", async () => {
  for (const turnstileToken of [undefined, "", "robot", "other-site", "other-action", "outage", 42]) {
    const response = await server.send({ ...valid, turnstileToken });
    assert.equal(response.status, 403, String(turnstileToken));
  }
  assert.equal((await server.saved()).length, 0);
});

test("un formulaire envoyé depuis un autre site est refusé", async () => {
  const response = await server.send(valid, { headers: { Origin: "https://evil.test" } });
  assert.equal(response.status, 403);
  assert.equal((await server.send(valid, { headers: { Origin: "https://site.test" } })).status, 201);
});

test("la sixième demande en une heure est refusée, sans bloquer les autres visiteurs", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await server.send(valid)).status, 201);
  const blocked = await server.send(valid);
  assert.equal(blocked.status, 429);
  assert.equal(blocked.headers.get("Retry-After"), "3600");
  assert.equal((await server.send(valid, { ip: "203.0.113.2" })).status, 201);

  // Une heure plus tard, le premier visiteur peut écrire de nouveau.
  await server.db.prepare("UPDATE contact_attempts SET created_at = created_at - 3601").run();
  assert.equal((await server.send(valid)).status, 201);
});

test("dix envois simultanés ne dépassent pas la limite", async () => {
  const statuses = (await Promise.all(Array.from({ length: 10 }, () => server.send(valid)))).map((r) => r.status);
  assert.equal(statuses.filter((status) => status === 201).length, 5);
  assert.equal((await server.saved()).length, 5);
});

test("l'adresse IP n'est jamais enregistrée en clair", async () => {
  await server.send(valid);
  assert.equal(server.verifications[0].remoteip, "203.0.113.1", "l'adresse du test arrive bien au serveur");
  const attempts = (await server.db.prepare("SELECT * FROM contact_attempts").all()).results;
  assert.match(attempts[0].sender_hash, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify([attempts, await server.saved()]).includes("203.0.113.1"));
});

test("un texte qui ressemble à du SQL est enregistré comme un simple texte", async () => {
  const message = "'); DROP TABLE contact_requests; -- <script>alert(1)</script>";
  assert.equal((await server.send({ ...valid, message })).status, 201);
  assert.equal((await server.saved())[0].message, message);
});

test("les mauvaises adresses et méthodes ont une réponse claire", async () => {
  const get = (path) => server.mf.dispatchFetch(`https://site.test${path}`);
  assert.equal((await get("/api/contact")).status, 405);
  assert.equal((await get("/api/unknown")).status, 404);
  assert.deepEqual(await (await get("/api/config")).json(), { turnstileSiteKey: "public-key" });
});
