// "npm run setup" : prépare les clés de test et la base sur ton ordinateur.
import { copyFileSync, existsSync } from "node:fs";
import pkg from "../package.json" with { type: "json" };
import { cf } from "./cf.mjs";

if (!existsSync(".dev.vars")) copyFileSync(".dev.vars.example", ".dev.vars");
cf(["d1", "migrations", "apply", pkg.config.database_id, "--local"], { stdio: "inherit" });
console.log("\nPrêt. Lance maintenant : npm run dev");
