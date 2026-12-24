// Lit une demande JSON en sécurité. Renvoie { body } ou { problem } (une réponse d'erreur).
import { json } from "./json.js";

const MAX_BODY_BYTES = 32_000;

export async function readJson(request) {
  // Un autre site ne doit pas pouvoir utiliser nos formulaires.
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return { problem: json({ error: "origin" }, 403) };

  const type = request.headers.get("Content-Type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) return { problem: json({ error: "format" }, 415) };

  const raw = await readLimited(request, MAX_BODY_BYTES);
  if (raw === null) return { problem: json({ error: "too_large" }, 413) };
  try {
    const body = JSON.parse(raw);
    if (body && typeof body === "object") return { body };
  } catch {
    // Même réponse que pour un contenu qui n'est pas un objet.
  }
  return { problem: json({ error: "format" }, 400) };
}

export const visitorIp = (request) => request.headers.get("CF-Connecting-IP") ?? "unknown";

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
