// Outils de protection : empreintes, jetons et codes au hasard.
const toHex = (bytes) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

// Transforme un texte en empreinte. Sans le secret, on ne peut ni la recalculer ni revenir en arrière.
export async function fingerprint(text, env) {
  if (!env.IP_HASH_SECRET) throw new Error("Secret manquant : IP_HASH_SECRET");
  const encoder = new TextEncoder();
  const algorithm = { name: "HMAC", hash: "SHA-256" };
  const key = await crypto.subtle.importKey("raw", encoder.encode(env.IP_HASH_SECRET), algorithm, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(text)));
}

export const randomToken = () => toHex(crypto.getRandomValues(new Uint8Array(32)));

// Six chiffres au hasard. On rejette les valeurs du bord pour que chaque code ait la même chance.
export function randomCode() {
  const limit = 4_294_000_000;
  let value;
  do [value] = crypto.getRandomValues(new Uint32Array(1));
  while (value >= limit);
  return String(value % 1_000_000).padStart(6, "0");
}
