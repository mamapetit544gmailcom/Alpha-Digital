// Point d'entrée du serveur : dirige chaque adresse /api/... vers la bonne fonction.
import { logout, myAccount, requestCode, verifyCode } from "./auth.js";
import { handleContact } from "./contact.js";
import { json } from "./json.js";

const routes = {
  // La clé de site Turnstile est publique : le navigateur en a besoin.
  "GET /api/config": (request, env) => json({ turnstileSiteKey: env.TURNSTILE_SITE_KEY }),
  "POST /api/contact": handleContact,
  "POST /api/auth/code": requestCode,
  "POST /api/auth/verify": verifyCode,
  "POST /api/auth/logout": logout,
  "GET /api/me": myAccount,
};

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    try {
      const handler = routes[`${request.method} ${pathname}`];
      if (handler) return await handler(request, env, ctx);

      const allowed = ["GET", "POST"].find((method) => routes[`${method} ${pathname}`]);
      return allowed ? json({ error: "method" }, 405, { Allow: allowed }) : json({ error: "not_found" }, 404);
    } catch (error) {
      // Le détail va dans les journaux Cloudflare, jamais au visiteur.
      console.error("Erreur serveur", error);
      return json({ error: "server" }, 500);
    }
  },
};
