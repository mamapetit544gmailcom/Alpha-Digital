import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { notifyTeam } from "../src/email.js";
import { networkOf } from "../src/rate-limit.js";
import { NEEDS } from "../src/validation.js";
import { startServer, valid } from "./helpers.js";

test("la clé Turnstile de test est refusée en ligne", async () => {
  const server = await startServer({ TURNSTILE_SECRET: "1x0000000000000000000000000000000AA" });
  try {
    assert.equal((await server.send(valid)).status, 403);
    assert.equal((await server.send(valid, { url: "http://localhost:8787" })).status, 201);
  } finally {
    await server.mf.dispose();
  }
});

test("sans secret, le serveur refuse au lieu de continuer sans protection", async () => {
  const server = await startServer({ IP_HASH_SECRET: "" });
  try {
    const response = await server.send(valid);
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: "server" });
    assert.equal((await server.saved()).length, 0);
  } finally {
    await server.mf.dispose();
  }
});

test("email : envoyé si configuré, et une panne ne provoque pas d'erreur", async () => {
  const updates = [];
  const DB = { prepare: () => ({ bind: (id) => ({ run: async () => updates.push(id) }) }) };
  const settings = { DB, NOTIFY_FROM: "website@site.test", NOTIFY_TO: "team@site.test" };
  const sent = [];

  await notifyTeam({ DB }, 1, valid); // domaine pas encore configuré : rien ne part
  await notifyTeam({ ...settings, EMAIL: { send: async (mail) => sent.push(mail) } }, 2, valid);
  await notifyTeam({ ...settings, EMAIL: { send: async () => { throw new Error("panne simulée"); } } }, 3, valid);

  assert.equal(sent.length, 1);
  assert.equal(sent[0].to, "team@site.test");
  assert.equal(sent[0].replyTo, valid.email);
  assert.deepEqual(updates, [2]);
});

test("deux adresses IPv6 du même réseau comptent ensemble", () => {
  assert.equal(networkOf("2001:db8:0:1::5"), networkOf("2001:db8:0:1:aaaa:bbbb:cccc:dddd"));
  assert.notEqual(networkOf("2001:db8:0:1::5"), networkOf("2001:db8:0:2::5"));
  assert.equal(networkOf("203.0.113.1"), "203.0.113.1");
});

test("les choix du formulaire sont identiques à ceux du serveur", () => {
  const html = readFileSync("public/contact.html", "utf8");
  assert.deepEqual([...html.matchAll(/<option>(.*?)<\/option>/g)].map((match) => match[1]), NEEDS);
});
