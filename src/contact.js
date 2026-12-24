// Reçoit une demande du formulaire. Ordre : format, données, robot, limite, enregistrement, email.
import { notifyTeam } from "./email.js";
import { json } from "./json.js";
import { allow, networkOf } from "./rate-limit.js";
import { readJson, visitorIp } from "./request.js";
import { isHuman } from "./turnstile.js";
import { validateContact } from "./validation.js";

const MAX_PER_HOUR = 5;

export async function handleContact(request, env, ctx) {
  const { body, problem } = await readJson(request);
  if (problem) return problem;

  const { data, errors } = validateContact(body);
  if (errors) return json({ error: "invalid", fields: errors }, 400);

  if (!(await isHuman(body.turnstileToken, "contact", request, env))) return json({ error: "robot" }, 403);

  if (!(await allow(env, `contact:${networkOf(visitorIp(request))}`, MAX_PER_HOUR))) {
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
