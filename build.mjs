import { build } from "esbuild";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
const titles = {
  gifts: "Good Gifts",
  cars: "Car finder",
  rooms: "Escape Room Bookings",
};
const examples = {
  gifts: "Find a birthday gift for a gardener under £50 that arrives tomorrow.",
  cars: "Show me cars under £20,000 with room for seven.",
  rooms: "There are eight of us. What can we play in Manchester?",
};
await mkdir("dist/assets", { recursive: true });
for (const sheet of ["cars", "gifts", "cars-extra", "gifts-extra", "hero"]) {
  await sharp("examples/assets/" + sheet + ".png")
    .webp({ quality: 88 })
    .toFile("dist/assets/" + sheet + ".webp");
}
await copyFile("examples/common.css", "dist/assets/common.css");
const notices = [
  "Lucide",
  await readFile("node_modules/lucide/LICENSE", "utf8"),
];
for (const face of [
  "dm-sans",
  "fraunces",
  "space-grotesk",
  "big-shoulders-stencil",
  "big-shoulders",
]) {
  const path = "node_modules/@fontsource-variable/" + face;
  notices.push(face, await readFile(path + "/LICENSE", "utf8"));
  await copyFile(
    path + "/files/" + face + "-latin-wght-normal.woff2",
    "dist/assets/" + face + ".woff2",
  );
}
for (const [site, title] of Object.entries(titles)) {
  await copyFile(
    "examples/" + site + "/style.css",
    "dist/assets/" + site + ".css",
  );
  await writeFile(
    "dist/" + site + ".html",
    `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${title}</title>
<link rel="stylesheet" href="/assets/common.css">
<link rel="stylesheet" href="/assets/${site}.css">
<link rel="icon" href="data:,">
<script defer src="/assets/${site}.js"></script>
<script defer src="/widget.js" data-site="${site}" data-example="${examples[site]}"></script>
</head><body class="${site}"><div id="demos"></div><div id="app" data-voice-root></div>
<noscript>Enable JavaScript to try this demo.</noscript></body></html>`,
  );
}
await writeFile("dist/notices.txt", notices.join("\n\n"));
const settings = {
  bundle: true,
  minify: true,
  target: "es2022",
  legalComments: "inline",
  format: "iife",
};
await build({
  ...settings,
  entryPoints: ["widget/index.ts"],
  loader: { ".css": "text" },
  outfile: "dist/widget.js",
});
await build({
  ...settings,
  entryPoints: Object.keys(titles).map((site) => ({
    in: "examples/" + site + "/app.ts",
    out: site,
  })),
  outdir: "dist/assets",
});
console.log("Built widget.js and three demos.");
