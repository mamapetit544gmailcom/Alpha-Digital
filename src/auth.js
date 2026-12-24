// Inscription et connexion par code reçu par email, sans mot de passe.
import { fingerprint, randomCode, randomToken } from "./crypto.js";
import { canEmailClients, sendLoginCode } from "./email.js";
import { json } from "./json.js";
import { allow, networkOf } from "./rate-limit.js";
import { readJson, visitorIp } from "./request.js";
import { isHuman, isLocalTest } from "./turnstile.js";
import { validateAccount } from "./validation.js";

const CODE_SECONDS = 10 * 60;
const SESSION_SECONDS = 30 * 24 * 3600;
const MAX_TRIES = 5;
const now = () => Math.floor(Date.now() / 1000);

// Étape 1 : le visiteur donne son email, on lui envoie un code.
export async function requestCode(request, env, ctx) {
  const { body, problem } = await readJson(request);
  if (problem) return problem;
  const { data, errors } = validateAccount(body);
  if (errors) return json({ error: "invalid", fields: errors }, 400);

  const local = isLocalTest(request, env);
  if (!local && !canEmailClients(env)) return json({ error: "email_unavailable" }, 503);
  if (!(await isHuman(body.turnstileToken, "account", request, env))) return json({ error: "robot" }, 403);

  const allowed =
    (await allow(env, `code-ip:${networkOf(visitorIp(request))}`, 10)) &&
    (await allow(env, `code-email:${data.email}`, 5));
  if (!allowed) return json({ error: "too_many" }, 429, { "Retry-After": "3600" });

  const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(data.email).first();
  const challenge = randomToken();

  // Sans compte et sans inscription, aucun code ne part. La réponse reste la même :
  // personne ne peut utiliser cette page pour savoir qui a un compte.
  if (user || data.name) {
    const code = randomCode();
    await env.DB.batch([
      env.DB.prepare("DELETE FROM login_codes WHERE expires_at <= ?").bind(now()),
      env.DB.prepare(
        "INSERT INTO login_codes (challenge_hash, code_hash, email, name, expires_at) VALUES (?, ?, ?, ?, ?)",
      ).bind(
        await fingerprint(`challenge:${challenge}`, env),
        await fingerprint(`code:${challenge}:${code}`, env),
        data.email,
        data.name,
        now() + CODE_SECONDS,
      ),
    ]);
    if (canEmailClients(env)) ctx.waitUntil(sendLoginCode(env, data.email, code));
    else console.log(`\n>>> Code de connexion pour ${data.email} : ${code}\n`); // seulement en local
  } else if (local) {
    console.log(`\n>>> Aucun compte pour ${data.email} : inscris-toi d'abord.\n`);
  }

  return json({ ok: true }, 200, { "Set-Cookie": cookie(request, "challenge", challenge, CODE_SECONDS) });
}

// Étape 2 : le visiteur donne le code, on ouvre sa session.
export async function verifyCode(request, env) {
  const { body, problem } = await readJson(request);
  if (problem) return problem;
  const code = typeof body.code === "string" ? body.code.replace(/\s/g, "") : "";
  const challenge = readCookie(request, "challenge");
  if (!/^\d{6}$/.test(code) || !challenge) return json({ error: "code" }, 400);

  const id = await fingerprint(`challenge:${challenge}`, env);
  // Chaque essai est compté avant la comparaison, pour bloquer les essais en rafale.
  const saved = await env.DB.prepare(
    `UPDATE login_codes SET attempts = attempts + 1
     WHERE challenge_hash = ? AND expires_at > ? AND attempts < ?
     RETURNING code_hash`,
  )
    .bind(id, now(), MAX_TRIES)
    .first();
  if (!saved || saved.code_hash !== (await fingerprint(`code:${challenge}:${code}`, env))) {
    return json({ error: "code" }, 400);
  }

  // Le code est effacé en même temps qu'il est lu : il ne sert qu'une fois.
  const login = await env.DB.prepare("DELETE FROM login_codes WHERE challenge_hash = ? RETURNING email, name").bind(id).first();
  if (!login) return json({ error: "code" }, 400);

  if (login.name) {
    await env.DB.prepare("INSERT INTO users (email, name) VALUES (?, ?) ON CONFLICT (email) DO NOTHING")
      .bind(login.email, login.name)
      .run();
  }
  const user = await env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(login.email).first();
  if (!user) return json({ error: "code" }, 400);

  const token = randomToken();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(now()),
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)").bind(
      await fingerprint(`session:${token}`, env),
      user.id,
      now() + SESSION_SECONDS,
    ),
  ]);
  const response = json({ ok: true });
  response.headers.append("Set-Cookie", cookie(request, "session", token, SESSION_SECONDS));
  response.headers.append("Set-Cookie", cookie(request, "challenge", "", 0));
  return response;
}

export async function logout(request, env) {
  const { problem } = await readJson(request);
  if (problem) return problem;
  const token = readCookie(request, "session");
  if (token) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await fingerprint(`session:${token}`, env)).run();
  }
  return json({ ok: true }, 200, { "Set-Cookie": cookie(request, "session", "", 0) });
}

// Données de la page "My account". Le client vient toujours de la session, jamais de l'adresse demandée :
// personne ne peut donc demander les données d'un autre.
export async function myAccount(request, env) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "login" }, 401);
  const { results: requests } = await env.DB.prepare(
    "SELECT id, need, message, created_at FROM contact_requests WHERE lower(email) = ? ORDER BY id DESC LIMIT 50",
  )
    .bind(user.email)
    .all();
  return json({ name: user.name, email: user.email, requests });
}

async function currentUser(request, env) {
  const token = readCookie(request, "session");
  if (!token) return null;
  return env.DB.prepare(
    `SELECT users.id, users.email, users.name FROM sessions
     JOIN users ON users.id = sessions.user_id
     WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
  )
    .bind(await fingerprint(`session:${token}`, env), now())
    .first();
}

// HttpOnly : le JavaScript de la page ne peut pas lire le cookie. Secure : envoyé seulement en HTTPS.
function cookie(request, name, value, maxAge) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
}

function readCookie(request, name) {
  const match = (request.headers.get("Cookie") ?? "").match(new RegExp(`(?:^|; )${name}=([0-9a-f]{64})(?:;|$)`));
  return match?.[1] ?? null;
}
