import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { test } from "node:test";
import { icons } from "../scripts/icons.mjs";

const pages = Object.fromEntries(
  readdirSync("public")
    .filter((name) => name.endsWith(".html"))
    .map((name) => [name, readFileSync(`public/${name}`, "utf8")]),
);

test("chaque page a un titre, une description et un seul h1", () => {
  for (const [name, html] of Object.entries(pages)) {
    assert.match(html, /<html lang="en">/, name);
    assert.match(html, /<title>.{10,65}<\/title>/, name);
    assert.match(html, /<meta name="description" content="[^"]{20,160}">/, name);
    assert.equal(html.match(/<h1/g).length, 1, name);
  }
  const titles = Object.values(pages).map((html) => html.match(/<title>(.*?)</)[1]);
  assert.equal(new Set(titles).size, titles.length);
});

test("tous les liens et fichiers internes existent", () => {
  for (const [name, html] of Object.entries(pages)) {
    for (const [, link] of html.matchAll(/(?:href|src)="([/#][^"]*)"/g)) {
      const [path, anchor] = link.replace(/\?.*/, "").split("#");
      const page = path === "" ? name : path === "/" ? "index.html" : `${path.slice(1)}.html`;
      if (pages[page] === undefined) assert.ok(existsSync(`public${path}`), `${name}: ${link}`);
      else if (anchor) assert.ok(pages[page].includes(`id="${anchor}"`), `${name}: ${link}`);
    }
  }
});

test("le sitemap contient exactement les pages à indexer, avec la même adresse partout", () => {
  const listed = [...readFileSync("public/sitemap.xml", "utf8").matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
  const canonical = Object.values(pages).flatMap((html) => html.match(/rel="canonical" href="(.*?)"/)?.[1] ?? []);
  assert.deepEqual(listed.sort(), canonical.sort());
  const origin = new URL(listed[0]).origin;
  assert.ok(readFileSync("public/robots.txt", "utf8").includes(`${origin}/sitemap.xml`));
});

test("les données structurées sont lisibles et leurs prix sont ceux de la page", () => {
  const html = pages["index.html"];
  const data = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  const service = data["@graph"].find((item) => item["@type"] === "Service");
  const prices = service.hasOfferCatalog.itemListElement.map((offer) => `$${offer.priceSpecification.minPrice}`);
  assert.deepEqual(prices, [...html.matchAll(/From <strong>(.*?)<\/strong>/g)].map((match) => match[1]));
});

test("chaque page a le menu, les quatre réseaux et le copyright, sans variable oubliée", () => {
  for (const [name, html] of Object.entries(pages)) {
    assert.ok(html.includes("© 2026 Alpha Digital. All rights reserved."), name);
    assert.ok(html.includes('href="/register"') && html.includes('href="/login"'), name);
    for (const path of Object.values(icons)) assert.ok(html.includes(path), name);
    assert.ok(!html.includes("{{"), name);
  }
});

test("les pages de compte ne sont pas proposées aux moteurs de recherche", () => {
  for (const name of ["login.html", "register.html", "account.html", "404.html"]) {
    assert.ok(pages[name].includes('content="noindex"'), name);
  }
});
