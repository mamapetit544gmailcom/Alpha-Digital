// Limite les répétitions sur une heure (formulaire, codes de connexion).
import { fingerprint } from "./crypto.js";

const WINDOW_SECONDS = 3600;

// "who" décrit l'action et son auteur, par exemple "contact:203.0.113.1". Seule son empreinte est gardée.
export async function allow(env, who, maxPerHour) {
  const now = Math.floor(Date.now() / 1000);
  const sender = await fingerprint(who, env);

  // Efface les traces de plus d'une heure, puis ajoute celle-ci seulement si la limite n'est pas atteinte.
  const [, insert] = await env.DB.batch([
    env.DB.prepare("DELETE FROM recent_attempts WHERE created_at <= ?").bind(now - WINDOW_SECONDS),
    env.DB.prepare(
      `INSERT INTO recent_attempts (sender_hash, created_at)
       SELECT ?1, ?2
       WHERE (SELECT COUNT(*) FROM recent_attempts WHERE sender_hash = ?1) < ?3`,
    ).bind(sender, now, maxPerHour),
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
