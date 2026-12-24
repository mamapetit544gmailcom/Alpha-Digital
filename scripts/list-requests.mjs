// "npm run requests" : affiche les 20 dernières demandes de la base LOCALE.
import { execFileSync } from "node:child_process";
import pkg from "../package.json" with { type: "json" };

const sql =
  "SELECT id, created_at, name, email, need, message FROM contact_requests ORDER BY id DESC LIMIT 20";
const output = execFileSync(
  "npx",
  ["cf", "d1", "raw", pkg.config.database_id, "--sql", sql, "--local"],
  { encoding: "utf8" },
);
const { columns, rows } = JSON.parse(output)[0].results;
if (!rows.length) console.log("Aucune demande pour le moment.");
for (const row of rows) {
  console.log("-".repeat(40));
  // JSON.stringify neutralise les caractères spéciaux qu'un visiteur pourrait envoyer au terminal.
  columns.forEach((column, i) => console.log(`${column}: ${JSON.stringify(row[i])}`));
}
