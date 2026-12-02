// Feed build step for blog.theborggroup.com
// Runs on every Netlify deploy. Writes /latest-posts.json with a small set of posts
// (title, url, date, category) so theborggroup.com can show a "Latest from the blog"
// block that updates itself whenever the daily post is published.
// Reads the same fields as build-listings.mjs (h1, p.eyebrow, div.meta date).
//
// WHY THIS PICKS A BALANCED SET INSTEAD OF THE NEWEST THREE
// We publish in runs. On Dec 2 2026 the six most recent posts were all Seller Tips,
// so a buyer landing on the theborggroup.com homepage saw three articles in a row
// about why a condo will not sell — nothing addressed to them at all. Taking the
// newest three makes the homepage feed a mirror of whatever we happen to be writing
// that week, which is not what a visitor needs.
// So: one seller post, one buyer post, one of everything else, each the newest of
// its kind, then topped up with the newest remaining if a group is empty and sorted
// newest-first for display. The shape of latest-posts.json does not change.

import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const SITE = "https://blog.theborggroup.com";
const ROOT = process.cwd();
const COUNT = 3;
const MONTHS = ["january","february","march","april","may","june","july","august","september","october","november","december"];

const decode = (s) =>
  s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&middot;/g, "·")
    .replace(/&rsquo;/g, "’")
    .replace(/&lsquo;/g, "‘")
    .replace(/&rdquo;/g, "”")
    .replace(/&ldquo;/g, "“")
    .replace(/&ndash;/g, "–")
    .replace(/&mdash;/g, "—")
    .replace(/&hellip;/g, "…")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
const text = (s) => decode(s.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();

const posts = [];
for (const file of readdirSync(join(ROOT, "posts")).filter((f) => f.endsWith(".html"))) {
  const html = readFileSync(join(ROOT, "posts", file), "utf8");
  const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const eb = html.match(/<p[^>]*class=["']eyebrow["'][^>]*>([\s\S]*?)<\/p>/i);
  const meta = html.match(/<div[^>]*class=["']meta["'][^>]*>([\s\S]*?)<\/div>/i);
  if (!h1 || !meta) continue;
  const m = text(meta[1]).match(/([A-Za-z]+)\.?\s+(\d{1,2}),\s*(\d{4})/);
  if (!m) continue;
  const mi = MONTHS.findIndex((n) => n.startsWith(m[1].toLowerCase().slice(0, 3)));
  if (mi < 0) continue;
  const iso = `${m[3]}-${String(mi + 1).padStart(2, "0")}-${String(m[2]).padStart(2, "0")}`;
  posts.push({
    title: text(h1[1]),
    url: `${SITE}/posts/${file}`,
    date: iso,
    category: eb ? text(eb[1]) : "",
  });
}

posts.sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url));

const isSeller = (p) => /seller/i.test(p.category);
const isBuyer = (p) => /buyer/i.test(p.category);
const isOther = (p) => !isSeller(p) && !isBuyer(p);

// posts is newest-first, so the first match of each test is the newest of its kind.
function pickBalanced(all, count) {
  const chosen = [];
  const takeNewest = (test) => {
    const hit = all.find((p) => !chosen.includes(p) && test(p));
    if (hit) chosen.push(hit);
  };
  takeNewest(isSeller);
  takeNewest(isBuyer);
  takeNewest(isOther);
  // If a group had nothing, fill the gap with the newest posts left over.
  for (const p of all) {
    if (chosen.length >= count) break;
    if (!chosen.includes(p)) chosen.push(p);
  }
  return chosen
    .slice(0, count)
    .sort((a, b) => b.date.localeCompare(a.date) || a.url.localeCompare(b.url));
}

const selected = pickBalanced(posts, COUNT);
writeFileSync(join(ROOT, "latest-posts.json"), JSON.stringify({ posts: selected }, null, 2) + "\n");
console.log(
  `build-feed: wrote latest-posts.json with ${selected.length} of ${posts.length} posts ` +
  `(${selected.map((p) => p.category || "uncategorized").join(", ")}).`
);
