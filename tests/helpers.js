// Démarre le vrai serveur dans le moteur de Cloudflare, avec une base vide.
// Seuls Resend et Turnstile sont imités : "human" est accepté, tout le reste est refusé.
import { readFileSync, readdirSync } from "node:fs";
import { Miniflare, Response, convertV4MiniflareOptions } from "miniflare";

export const SITE = "https://site.test";

export async function startServer(vars = {}) {
  const verifications = [];
  const emails = [];
  const mf = new Miniflare(convertV4MiniflareOptions({
    scriptPath: "src/index.js",
    modules: ["index.js", ...readdirSync("src").filter((name) => name !== "index.js")].map((name) => ({
      type: "ESModule",
      path: `src/${name}`,
    })),
    modulesRoot: "src",
    compatibilityDate: "2026-12-01",
    d1Databases: ["DB"],
    bindings: {
      TURNSTILE_SITE_KEY: "public-key",
      TURNSTILE_HOSTNAMES: "site.test",
      TURNSTILE_SECRET: "secret-for-tests",
      IP_HASH_SECRET: "hash-secret-for-tests",
      ...vars,
    },
    async outboundService(request) {
      if (request.url === "https://api.resend.com/emails") {
        emails.push(await request.json());
        return Response.json({ id: "test" });
      }
      if (request.url !== "https://challenges.cloudflare.com/turnstile/v0/siteverify") {
        return new Response("Appel inattendu", { status: 500 });
      }
      const sent = Object.fromEntries(new URLSearchParams(await request.text()));
      verifications.push(sent);
      const answers = {
        human: { success: true, action: "contact", hostname: "site.test" },
        "other-site": { success: true, action: "contact", hostname: "evil.test" },
        "human-account": { success: true, action: "account", hostname: "site.test" },
        "other-action": { success: true, action: "account", hostname: "site.test" },
      };
      if (sent.response === "outage") return new Response("panne", { status: 503 });
      return Response.json(answers[sent.response] ?? { success: false });
    },
  }));

  const db = await mf.getD1Database("DB");
  for (const file of readdirSync("migrations").sort()) {
    const sql = readFileSync(`migrations/${file}`, "utf8").replace(/--.*$/gm, "");
    for (const statement of sql.split(";")) if (statement.trim()) await db.prepare(statement).run();
  }

  const post = (path, body, { ip = "203.0.113.1", url = SITE, headers = {} } = {}) =>
    mf.dispatchFetch(`${url}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "CF-Connecting-IP": ip, ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  const send = (body, options) => post("/api/contact", body, options);
  const saved = async () => (await db.prepare("SELECT * FROM contact_requests ORDER BY id").all()).results;

  return { mf, db, post, send, saved, verifications, emails };
}

export const valid = {
  name: "Ana Example",
  email: "ana@example.com",
  need: "Alpha Business",
  message: "I need a site for my small hotel.",
  turnstileToken: "human",
};
