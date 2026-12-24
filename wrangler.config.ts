import { defineWranglerConfig } from "wrangler/experimental-config";

// Indique le dossier des fichiers publics à l'outil qui assemble le site.
export default defineWranglerConfig({
	assetsDirectory: "./public",
});
