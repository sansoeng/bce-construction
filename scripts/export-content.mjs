// Export the site's TypeScript content into seed/content.json (the Netcup API's
// seed snapshot) and public/content-seed.json (offline fallback), plus sitemap.xml.
// The heavy lifting (bundling, JSON parsing) happens locally, never on the server.
import { build } from "esbuild";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import path from "node:path";

const root = process.cwd();
const tmp = path.join(root, "scripts", ".content-entry.mjs");

await build({
  entryPoints: [path.join(root, "scripts", "content-entry.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node20",
  outfile: tmp,
  logLevel: "silent",
});

const mod = await import(`${pathToFileURL(tmp).href}?v=${Date.now()}`);
const { documents, settings } = mod.getContent();

await mkdir(path.join(root, "seed"), { recursive: true });
await writeFile(path.join(root, "seed", "content.json"), JSON.stringify({ documents, settings }, null, 2));
await mkdir(path.join(root, "public"), { recursive: true });
await writeFile(path.join(root, "public", "content-seed.json"), JSON.stringify({ documents, settings }));

const base = "https://bce-construction.com";
const escapeXml = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Clean paths, matching src/routes.ts. Old `/?flag` addresses still resolve on the client.
const staticPages = [
  ["", "1.0"],
  ["/about", "0.8"],
  ["/businesses", "0.9"],
  ["/projects", "0.9"],
  ["/quality", "0.7"],
  ["/coverage", "0.7"],
  ["/fleet", "0.7"],
  ["/careers", "0.6"],
  ["/resources", "0.6"],
  ["/partners", "0.6"],
  ["/contact", "0.7"],
  ["/blog", "0.7"],
  ["/privacy", "0.3"],
  ["/terms", "0.3"],
];
const sitemapUrls = [
  ...staticPages.map(([path, priority]) => ({ loc: `${base}${path}`, priority })),
  ...documents.filter((doc) => doc.type === "businesses").map((doc) => ({ loc: `${base}/business/${encodeURIComponent(doc.slug)}`, priority: "0.7" })),
  // Sample portfolio and journal records stay out of the sitemap until BCE approves them.
  ...documents.filter((doc) => doc.type === "projects" && !doc.data?.sample).map((doc) => ({ loc: `${base}/project/${encodeURIComponent(doc.slug)}`, priority: "0.6" })),
  ...documents.filter((doc) => doc.type === "posts" && !doc.data?.sample).map((doc) => ({ loc: `${base}/blog?post=${encodeURIComponent(doc.slug)}`, priority: "0.5" })),
];
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...sitemapUrls.map(
    ({ loc, priority }) =>
      `  <url><loc>${escapeXml(loc)}</loc><changefreq>monthly</changefreq><priority>${priority}</priority></url>`,
  ),
  "</urlset>",
  "",
].join("\n");
await writeFile(path.join(root, "public", "sitemap.xml"), sitemap);

await rm(tmp, { force: true });

const byType = documents.reduce((acc, doc) => {
  acc[doc.type] = (acc[doc.type] ?? 0) + 1;
  return acc;
}, {});
console.log("Exported", documents.length, "documents:", byType);
console.log("Wrote seed/content.json and public/content-seed.json");
