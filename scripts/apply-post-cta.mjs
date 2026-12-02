// Post CTA destinations for blog.theborggroup.com
// Runs on every Netlify deploy (see netlify.toml), before the footer step.
//
// WHY: every post ends with a .post-cta block whose heading and copy are written
// per post (good), but the button on most posts pointed at /pages/about — a bio
// page, which is a dead end for someone who just finished reading. This step
// repoints that button to a real next step chosen by the post's category, and
// adds a secondary "talk to Mark & Dawn" link so the human path is still there.
//
// SAFE BY DESIGN: it only touches a CTA whose link is exactly the old About URL.
// Set any other href in a post and this step leaves that post alone. Running it
// twice changes nothing the second time.

import { readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const ABOUT = "https://www.theborggroup.com/pages/about";
const CONTACT = "https://www.theborggroup.com/pages/contact-us";

// Category (the post's eyebrow text) -> where that reader should go next.
const NEXT_STEP = {
  "seller tips": {
    href: "https://communities.theborggroup.com/widgets/sell-with-us/",
    label: "Get My Home&rsquo;s Value",
  },
  "buyer tips": {
    href: "https://blog.theborggroup.com/buy-with-us/",
    label: "Start My Home Search",
  },
  "community guides": {
    href: "https://communities.theborggroup.com/",
    label: "Explore the Community Guides",
  },
  relocation: {
    href: "https://communities.theborggroup.com/southwest-florida-relocation-guide/",
    label: "Open the Relocation Guide",
  },
  "market updates": {
    href: "https://blog.theborggroup.com/resources/southwest-florida-housing-market/",
    label: "See Today&rsquo;s Market Numbers",
  },
};

const postsDir = join(ROOT, "posts");
if (!existsSync(postsDir)) {
  console.log("Post CTA build: no posts folder, nothing to do.");
  process.exit(0);
}

const files = readdirSync(postsDir).filter((n) => n.endsWith(".html"));
let updated = 0;
let skipped = 0;
const unknown = [];

for (const name of files) {
  const file = join(postsDir, name);
  const original = readFileSync(file, "utf8");

  const start = original.indexOf('<div class="post-cta">');
  if (start === -1) continue;
  const end = original.indexOf("</div>", start);
  if (end === -1) continue;

  const block = original.slice(start, end);

  // Only replace the known old default. Anything hand-picked stays as it is.
  const link = block.match(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
  if (!link || link[1] !== ABOUT) {
    skipped++;
    continue;
  }

  const eyebrow = original.match(/class="eyebrow"[^>]*>([\s\S]*?)</i);
  const key = eyebrow ? eyebrow[1].replace(/<[^>]+>/g, "").trim().toLowerCase() : "";
  const step = NEXT_STEP[key];
  if (!step) {
    unknown.push(`${name} (category: ${key || "none found"})`);
    continue;
  }

  const replacement =
    `<a class="btn" href="${step.href}">${step.label}</a>` +
    `\n  <a class="cta-alt" href="${CONTACT}">Or talk to Mark &amp; Dawn &rarr;</a>`;

  const newBlock = block.replace(link[0], replacement);
  writeFileSync(file, original.slice(0, start) + newBlock + original.slice(end));
  updated++;
}

if (unknown.length) {
  console.warn(`WARNING: ${unknown.length} post(s) still point at the About page but have no known category:`);
  for (const u of unknown) console.warn(`  ${u}`);
}
console.log(
  `Post CTA build: ${files.length} posts checked, ${updated} repointed, ${skipped} left as written.`
);
