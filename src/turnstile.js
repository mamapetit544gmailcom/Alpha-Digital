// Demande à Cloudflare Turnstile si le visiteur est humain. En cas de doute, la réponse est non.
import { visitorIp } from "./request.js";

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TEST_SECRET = "1x0000000000000000000000000000000AA";

// Vrai seulement sur ton ordinateur, avec la clé de test.
export const isLocalTest = (request, env) =>
  env.TURNSTILE_SECRET === TEST_SECRET && isLocalHost(new URL(request.url).hostname);

// "action" est le nom du formulaire : un jeton obtenu sur un formulaire ne sert pas sur un autre.
export async function isHuman(token, action, request, env) {
  if (!env.TURNSTILE_SECRET) throw new Error("Secret manquant : TURNSTILE_SECRET");
  if (typeof token !== "string" || !token || token.length > 2048) return false;

  // La clé de test accepte tout le monde : elle est refusée ailleurs que sur un réseau local.
  const testing = isLocalTest(request, env);
  if (env.TURNSTILE_SECRET === TEST_SECRET && !testing) {
    console.error("Clé Turnstile de test utilisée en ligne : demande refusée");
    return false;
  }

  let result;
  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: visitorIp(request) }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Turnstile a répondu ${response.status}`);
    result = await response.json();
  } catch (error) {
    console.error("Turnstile injoignable", error);
    return false;
  }

  if (result.success !== true) return false;
  if (testing) return true; // les clés de test renvoient un faux nom de site

  const allowed = (env.TURNSTILE_HOSTNAMES ?? "").split(",").map((host) => host.trim());
  return result.action === action && Boolean(result.hostname) && allowed.includes(result.hostname);
}

function isLocalHost(hostname) {
  return (
    hostname === "localhost" ||
    /^127\.\d+\.\d+\.\d+$/.test(hostname) ||
    /^10\.\d+\.\d+\.\d+$/.test(hostname) ||
    /^192\.168\.\d+\.\d+$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/.test(hostname)
  );
}
