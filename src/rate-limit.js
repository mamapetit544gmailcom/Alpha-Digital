// Limite les envois répétés : 5 demandes par heure et par connexion.
export const MAX_PER_WINDOW = 5;
const WINDOW_SECONDS = 3600;

export async function allowSubmission(env, ip) {
  const now = Math.floor(Date.now() / 1000);
  const since = now - WINDOW_SECONDS;
  const sender = await fingerprint(networkOf(ip), env.IP_HASH_SECRET);

  // Efface les traces de plus d'une heure, puis ajoute celle-ci seulement si la limite n'est pas atteinte.
  const [, insert] = await env.DB.batch([
    env.DB.prepare("DELETE FROM contact_attempts WHERE created_at <= ?").bind(since),
    env.DB.prepare(
      `INSERT INTO contact_attempts (sender_hash, created_at)
       SELECT ?1, ?2
       WHERE (SELECT COUNT(*) FROM contact_attempts WHERE sender_hash = ?1) < ?3`,
    ).bind(sender, now, MAX_PER_WINDOW),
  ]);
  return insert.meta.changes > 0;
}

// Une connexion IPv6 possède énormément d'adresses : on ne garde que la partie du réseau (/64).
export function networkOf(ip) {
  if (!ip.includes(":") || ip.includes(".")) return ip;
  const [start, end] = ip.toLowerCase().split("::");
  const left = start ? start.split(":") : [];
  const right = end ? end.split(":") : [];
  const zeros = end === undefined ? [] : Array(Math.max(0, 8 - left.length - right.length)).fill("0");
  return [...left, ...zeros, ...right]
    .slice(0, 4)
    .map((part) => part.replace(/^0+(?=.)/, ""))
    .join(":");
}

// Transforme l'adresse en empreinte. Sans le secret, on ne peut pas retrouver l'adresse.
async function fingerprint(text, secret) {
  const encoder = new TextEncoder();
  const algorithm = { name: "HMAC", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), algorithm, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(text));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
