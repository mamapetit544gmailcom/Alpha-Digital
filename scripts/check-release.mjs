// "npm run check-release" : liste ce qui manque encore avant la mise en ligne.
import { readFileSync } from "node:fs";
import { publicFiles } from "./public-files.mjs";

const problems = [];
for (const file of publicFiles) {
  readFileSync(file, "utf8")
    .split("\n")
    .forEach((line, i) => {
      const found = line.match(/\[[A-Z][A-Z :,'-]{3,}\]|https:\/\/[a-z-]+\.example|DRAFT|data-whatsapp href="#/);
      if (!found) return;
      // L'adresse provisoire apparaît partout : une seule ligne par fichier suffit.
      const isUrl = found[0].startsWith("https:");
      const problem = isUrl ? `${file}  ${found[0]}` : `${file}:${i + 1}  ${found[0]}`;
      if (!problems.includes(problem)) problems.push(problem);
    });
}
for (const found of readFileSync("cloudflare.config.ts", "utf8").matchAll(/REPLACE_WITH_\w+/g)) {
  problems.push(`cloudflare.config.ts  ${found[0]}`);
}
if (readFileSync("package.json", "utf8").includes("3f0c1b52-6d0e-4c57-9a41-7b1d2e8c5a90")) {
  problems.push("package.json  database_id est l'identifiant local provisoire");
}

if (problems.length) {
  console.log(`À compléter avant la mise en ligne (${problems.length}) :\n${problems.join("\n")}`);
  process.exit(1);
}
console.log("Aucun texte provisoire trouvé.");
