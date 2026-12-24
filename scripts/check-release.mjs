// "npm run check-release" : liste ce qui manque encore avant la mise en ligne.
import { readFileSync, readdirSync } from "node:fs";

const problems = [];
const site = JSON.parse(readFileSync("site.json", "utf8"));
if (site.url.endsWith(".example")) problems.push('site.json  "url" est provisoire');
for (const name of ["email", "whatsapp", "youtube", "facebook", "x"]) {
  if (!site[name]) problems.push(`site.json  "${name}" est vide`);
}
for (const file of readdirSync("pages")) {
  readFileSync(`pages/${file}`, "utf8")
    .split("\n")
    .forEach((line, i) => {
      const found = line.match(/\[[A-Z][A-Z :,'-]{3,}\]|DRAFT/);
      if (found) problems.push(`pages/${file}:${i + 1}  ${found[0]}`);
    });
}
const config = readFileSync("cloudflare.config.ts", "utf8");
for (const found of config.matchAll(/REPLACE_WITH_\w+/g)) problems.push(`cloudflare.config.ts  ${found[0]}`);
if (/\/\/ EMAIL_FROM/.test(config)) problems.push("cloudflare.config.ts  emails non configurés : inscription et connexion impossibles en ligne");
if (readFileSync("package.json", "utf8").includes("3f0c1b52-6d0e-4c57-9a41-7b1d2e8c5a90")) {
  problems.push("package.json  database_id est l'identifiant local provisoire");
}

if (problems.length) {
  console.log(`À compléter avant la mise en ligne (${problems.length}) :\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("Aucun texte provisoire trouvé.");
