// "npm run set-url -- https://exemple.com" : change l'adresse du site partout (SEO, sitemap, partage).
import { readFileSync, writeFileSync } from "node:fs";
import { publicFiles } from "./public-files.mjs";

const next = URL.parse(process.argv[2] ?? "");
if (next?.protocol !== "https:") {
  console.error("Donne une adresse complète, par exemple : npm run set-url -- https://exemple.com");
  process.exit(1);
}
const current = readFileSync("public/robots.txt", "utf8").match(/Sitemap: (https:\/\/[^/]+)/)[1];
for (const file of publicFiles) {
  const text = readFileSync(file, "utf8");
  if (text.includes(current)) writeFileSync(file, text.replaceAll(current, next.origin));
}
console.log(`Adresse changée : ${current} -> ${next.origin}`);
