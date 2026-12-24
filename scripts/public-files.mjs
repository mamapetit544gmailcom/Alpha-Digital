// Liste les fichiers texte publics qui contiennent l'adresse du site ou des textes provisoires.
import { readdirSync } from "node:fs";

export const publicFiles = readdirSync("public")
  .filter((name) => /\.(html|xml|txt)$/.test(name))
  .map((name) => `public/${name}`);
