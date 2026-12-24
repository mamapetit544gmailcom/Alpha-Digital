// Lance l'outil Cloudflare "cf" de la même façon sous Windows, Linux et macOS.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const folder = new URL("../node_modules/cf/", import.meta.url);
const { bin } = JSON.parse(readFileSync(new URL("package.json", folder), "utf8"));
export const cfProgram = fileURLToPath(new URL(bin.cf, folder));

export const cf = (args, options) => execFileSync(process.execPath, [cfProgram, ...args], options);
