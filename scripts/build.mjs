// Assemble le site : pages/ + parts/ + site.json -> fichiers HTML de public/.
// Lancé tout seul par "npm run dev" et "npm test".
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { icons } from "./icons.mjs";

const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const escape = (text) =>
  String(text).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const icon = (name) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="${icons[name]}"></path></svg>`;

export function build() {
  const site = JSON.parse(read("site.json"));
  if (!/^https:\/\/[^/]+$/.test(site.url)) throw new Error('site.json : "url" doit ressembler à https://exemple.com');
  const phone = site.whatsapp.replace(/\D/g, "");

  const links = {
    youtube: ["YouTube", site.youtube],
    facebook: ["Facebook", site.facebook],
    x: ["X", site.x],
    whatsapp: ["WhatsApp", phone && `https://wa.me/${phone}`],
  };
  for (const [label, link] of Object.values(links)) {
    if (link && !link.startsWith("https://")) throw new Error(`site.json : le lien ${label} doit commencer par https://`);
  }
  // Sans adresse, le logo reste visible mais ne mène nulle part.
  const social = Object.entries(links).map(([name, [label, link]]) =>
    link
      ? `<li><a href="${escape(link)}" aria-label="${label}">${icon(name)}</a></li>`
      : `<li><span class="social-missing" title="${label}: link coming soon">${icon(name)}</span></li>`,
  );

  const common = {
    url: site.url,
    year: escape(site.year),
    social: social.join("\n          "),
    whatsappIcon: icon("whatsapp"),
    whatsappLink: phone ? `https://wa.me/${phone}` : "/contact",
    whatsappLabel: phone ? `+${phone}` : "[YOUR WHATSAPP NUMBER]",
    contactEmail: escape(site.email || "[CONTACT EMAIL]"),
  };

  const indexed = [];
  for (const file of readdirSync("pages").filter((name) => name.endsWith(".html"))) {
    const source = read(`pages/${file}`);
    const settings = source.match(/^<!--([\s\S]*?)-->\n/);
    if (!settings) throw new Error(`pages/${file} : le bloc de réglages au début manque`);
    const { title, description, scripts = [], index = true } = JSON.parse(settings[1]);
    const path = file === "index.html" ? "/" : `/${file.replace(".html", "")}`;
    if (index) indexed.push(path);

    const values = {
      ...common,
      title: escape(title),
      description: escape(description),
      scripts: scripts.map((name) => `<script src="/js/${name}.js" type="module"></script>`).join("\n    "),
      indexing: index ? sharing(site.url + path, escape(title), escape(description), site.url) : '<meta name="robots" content="noindex">',
    };
    const body = source.slice(settings[0].length);
    const html = fill(`{{> head}}\n{{> header}}\n${body}\n{{> footer}}`, values, file).replaceAll(
      // Indique la page actuelle dans le menu.
      `<a href="${path}">`,
      `<a href="${path}" aria-current="page">`,
    );
    writeFileSync(`public/${file}`, html);
  }

  const urls = indexed.map((path) => `  <url><loc>${site.url}${path}</loc></url>\n`).join("");
  writeFileSync(
    "public/sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}</urlset>\n`,
  );
  writeFileSync("public/robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${site.url}/sitemap.xml\n`);
  return indexed.length;
}

// Remplace {{> nom}} par parts/nom.html, puis {{valeur}} par sa valeur.
function fill(text, values, file) {
  const include = /^([ \t]*)\{\{> ([\w-]+)\}\}/gm;
  while (text.search(include) !== -1) {
    text = text.replace(include, (_, indent, name) =>
      read(`parts/${name}.html`).trimEnd().split("\n").map((line) => line && indent + line).join("\n"),
    );
  }
  return text.replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!(name in values)) throw new Error(`pages/${file} : {{${name}}} est inconnu`);
    return values[name];
  });
}

function sharing(url, title, description, site) {
  return `<link rel="canonical" href="${url}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="Alpha Digital">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    <meta property="og:url" content="${url}">
    <meta property="og:image" content="${site}/img/share.png">
    <meta property="og:image:alt" content="Alpha Digital. Build your digital future.">
    <meta name="twitter:card" content="summary_large_image">`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  build();
  console.log("Pages assemblées dans public/.");
}
