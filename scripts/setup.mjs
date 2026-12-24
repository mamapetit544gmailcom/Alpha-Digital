// "npm run setup" : prépare les clés de test et la base sur ton ordinateur.
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync } from "node:fs";
import pkg from "../package.json" with { type: "json" };

if (!existsSync(".dev.vars")) copyFileSync(".dev.vars.example", ".dev.vars");
execFileSync("npx", ["cf", "d1", "migrations", "apply", pkg.config.database_id, "--local"], { stdio: "inherit" });
console.log("\nPrêt. Lance maintenant : npm run dev");
