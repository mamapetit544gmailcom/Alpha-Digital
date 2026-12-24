// Point d'entrée du serveur : dirige chaque adresse /api/... vers la bonne fonction.
import { handleContact } from "./contact.js";
import { json } from "./json.js";

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    try {
      if (pathname === "/api/config") {
        if (request.method !== "GET") return json({ error: "method" }, 405, { Allow: "GET" });
        // La clé de site Turnstile est publique : le navigateur en a besoin.
        return json({ turnstileSiteKey: env.TURNSTILE_SITE_KEY });
      }
      if (pathname === "/api/contact") {
        if (request.method !== "POST") return json({ error: "method" }, 405, { Allow: "POST" });
        return await handleContact(request, env, ctx);
      }
      return json({ error: "not_found" }, 404);
    } catch (error) {
      // Le détail va dans les journaux Cloudflare, jamais au visiteur.
      console.error("Erreur serveur", error);
      return json({ error: "server" }, 500);
    }
  },
};
