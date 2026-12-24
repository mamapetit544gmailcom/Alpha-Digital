// "npm run dev" : assemble les pages, démarre le site, puis réassemble à chaque modification.
import { spawn } from "node:child_process";
import { watch } from "node:fs";
import { build } from "./build.mjs";
import { cfProgram } from "./cf.mjs";

build();

let timer;
const rebuild = () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    try {
      build();
      console.log("Pages mises à jour.");
    } catch (error) {
      console.error(`Page non mise à jour. ${error.message}`);
    }
  }, 150);
};
watch("pages", rebuild);
watch("parts", rebuild);
watch(".", (_, name) => name === "site.json" && rebuild());

const phone = process.argv.includes("--phone") ? ["--", "--ip", "0.0.0.0"] : [];
const server = spawn(process.execPath, [cfProgram, "dev", ...phone], { stdio: "inherit" });
process.on("SIGINT", () => {}); // Ctrl + C : on laisse le serveur s'arrêter proprement
process.on("SIGTERM", () => server.kill());
server.on("exit", (code) => process.exit(code ?? 0));
