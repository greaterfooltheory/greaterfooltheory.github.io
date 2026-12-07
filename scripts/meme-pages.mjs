// Builds one small page per approved meme at /m/<id>/ so a link to it shows the
// meme as a big picture card on X. Runs on GitHub every few minutes.
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, existsSync } from "node:fs";

const cfg = readFileSync("config.js", "utf8");
const pick = k => (cfg.match(new RegExp(k + ':\\s*"([^"]*)"')) || [])[1];
const SB = pick("SUPABASE_URL"), KEY = pick("SUPABASE_KEY"), BUCKET = pick("MEME_BUCKET") || "gft-memes";
const SITE = "https://" + (pick("SITE") || "greaterfooltheory.fun");
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const res = await fetch(`${SB}/rest/v1/gft_memes?select=id,path,handle&approved=eq.true&order=id.asc`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
if (!res.ok) { console.error("fetch failed", res.status); process.exit(1); }
const memes = await res.json();
const keep = new Set();
for (const m of memes) {
  const id = String(m.id); keep.add(id);
  const img = `${SB}/storage/v1/object/public/${BUCKET}/${m.path.split("/").map(encodeURIComponent).join("/")}`;
  const isVideo = /\.mp4$/i.test(m.path);
  const by = m.handle ? `@${m.handle}` : "an anonymous fool";
  const title = `A meme by ${by} | Hall of Fools`;
  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="From the Hall of Fools. You're not the fool. The guy after you is.">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}/m/${id}/">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="You're not the fool. The guy after you is. $GFT">
<meta property="og:image" content="${isVideo ? SITE + "/assets/og-fool.jpg" : esc(img)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:image" content="${isVideo ? SITE + "/assets/og-fool.jpg" : esc(img)}">
<link rel="icon" href="/assets/favicon.png">
<meta http-equiv="refresh" content="0; url=/?meme=${id}#memes">
<style>body{margin:0;background:#3a2618;display:grid;place-items:center;min-height:100vh;font-family:Georgia,serif;color:#f2e4c4}a{color:#e8c06a}</style>
</head><body><p><a href="/?meme=${id}#memes">Open the Hall of Fools</a></p></body></html>
`;
  mkdirSync(`m/${id}`, { recursive: true });
  writeFileSync(`m/${id}/index.html`, html);
}
// remove pages for memes that are no longer approved
if (existsSync("m")) for (const d of readdirSync("m")) if (!keep.has(d)) rmSync(`m/${d}`, { recursive: true, force: true });
console.log(`meme pages: ${keep.size}`);
