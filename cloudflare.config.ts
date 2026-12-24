import { bindings, defineConfig } from "cf/config";
import pkg from "./package.json" with { type: "json" };

// Décrit le site à Cloudflare : son nom, son code, sa base et ses réglages.
export default defineConfig({
	worker: {
		name: "alpha-digital",
		compatibilityDate: "2026-12-01",
		entrypoint: "src/index.js",
		observability: { enabled: true },
		assets: {
			// Les fichiers de public/ sont servis directement. Seul /api/ passe par notre code.
			runWorkerFirst: ["/api/*"],
			notFoundHandling: "404-page",
		},
		env: {
			// L'identifiant est écrit une seule fois, dans package.json.
			DB: bindings.d1({ name: "alpha-digital", id: pkg.config.database_id }),

			// Clé publique Turnstile, et adresses du site autorisées (séparées par des virgules).
			TURNSTILE_SITE_KEY: bindings.text("REPLACE_WITH_SITE_KEY"),
			TURNSTILE_HOSTNAMES: bindings.text("REPLACE_WITH_HOSTNAME"),

			// Secrets : seuls leurs noms sont ici, jamais leurs valeurs.
			TURNSTILE_SECRET: bindings.secret(),
			IP_HASH_SECRET: bindings.secret(),

			// À ajouter quand le domaine sera configuré, pour activer les emails :
			// EMAIL: bindings.sendEmail(),
			// NOTIFY_FROM: bindings.text("website@ton-domaine"),
			// NOTIFY_TO: bindings.text("adresse-verifiee"),
		},
	},
});
