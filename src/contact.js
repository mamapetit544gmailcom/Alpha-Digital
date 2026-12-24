// Reçoit une demande du formulaire. Ordre : format, données, robot, limite, enregistrement, email.
import { notifyTeam } from "./email.js";
import { json } from "./json.js";
import { allowSubmission } from "./rate-limit.js";
import { isHuman } from "./turnstile.js";
import { validateContact } from "./validation.js";

const MAX_BODY_BYTES = 32_000;

export async function handleContact(request, env, ctx) {
  if (!env.IP_HASH_SECRET || !env.TURNSTILE_SECRET) throw new Error("Secret manquant");

  // Un autre site ne doit pas pouvoir envoyer notre formulaire.
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "origin" }, 403);

  const type = request.headers.get("Content-Type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) return json({ error: "format" }, 415);

  const raw = await readLimited(request, MAX_BODY_BYTES);
  if (raw === null) return json({ error: "too_large" }, 413);

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ error: "format" }, 400);
  }

  const { data, errors } = validateContact(body);
  if (errors) return json({ error: "invalid", fields: errors }, 400);

  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  if (!(await isHuman(body.turnstileToken, ip, request, env))) return json({ error: "robot" }, 403);

  if (!(await allowSubmission(env, ip))) {
    return json({ error: "too_many" }, 429, { "Retry-After": "3600" });
  }

  // Les "?" protègent des injections SQL : les valeurs ne se mélangent jamais au code SQL.
  const { id } = await env.DB.prepare(
    "INSERT INTO contact_requests (name, email, need, message) VALUES (?, ?, ?, ?) RETURNING id",
  )
    .bind(data.name, data.email, data.need, data.message)
    .first();

  // L'email part après la réponse. S'il échoue, la demande est déjà enregistrée.
  ctx.waitUntil(notifyTeam(env, id, data));
  return json({ ok: true }, 201);
}

// Lit le texte reçu, mais s'arrête dès qu'il dépasse la limite.
async function readLimited(request, limit) {
  if (!request.body) return "";
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for await (const chunk of request.body) {
    size += chunk.byteLength;
    if (size > limit) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}
