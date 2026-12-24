// Demande à Cloudflare Turnstile si le visiteur est humain. En cas de doute, la réponse est non.
const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const TEST_SECRET = "1x0000000000000000000000000000000AA";

export async function isHuman(token, ip, request, env) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;

  // La clé de test accepte tout le monde : elle est refusée ailleurs que sur un réseau local.
  const testing = env.TURNSTILE_SECRET === TEST_SECRET;
  if (testing && !isLocalHost(new URL(request.url).hostname)) {
    console.error("Clé Turnstile de test utilisée en ligne : demande refusée");
    return false;
  }

  let result;
  try {
    const response = await fetch(VERIFY_URL, {
      method: "POST",
      body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: token, remoteip: ip }),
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
  return result.action === "contact" && Boolean(result.hostname) && allowed.includes(result.hostname);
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
