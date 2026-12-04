import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const REPO = process.env.GITHUB_REPOSITORY;
const TOKEN = process.env.GH_TOKEN;

function gh(api) {
  return JSON.parse(
    execSync(`gh api ${api}`, {
      env: { ...process.env, GH_TOKEN: TOKEN },
      encoding: "utf8",
      maxBuffer: 1024 * 1024 * 16,
    })
  );
}

function field(body, label) {
  const m = body?.match(
    new RegExp(`###\\s*${label}[^\\n]*\\n+([\\s\\S]*?)(?=\\n###|\\n---|$)`)
  );
  return m ? m[1].trim().replace(/\s*\n\s*/g, " ").slice(0, 200) : "";
}

async function headOk(url) {
  try {
    const r = await fetch(url, { method: "HEAD", redirect: "follow" });
    const ct = r.headers.get("content-type") || "";
    return r.ok && /^image\/(png|svg\+xml|webp|gif|jpeg|avif)/.test(ct);
  } catch {
    return false;
  }
}

const issues = gh(
  `repos/${REPO}/issues?labels=approved&state=open&per_page=100`
);

const items = [];
for (const it of issues) {
  if (it.pull_request) continue;
  const rec = {
    name: field(it.body, "博客名称"),
    url: field(it.body, "链接"),
    intro: field(it.body, "简介"),
    icon: field(it.body, "透明图标"),
  };
  if (!rec.name || !rec.url || !rec.icon) continue;
  if (!/^https:\/\//.test(rec.url) || !/^https:\/\//.test(rec.icon)) {
    console.log(`skip (not https): ${rec.name}`);
    continue;
  }
  if (!(await headOk(rec.icon))) {
    console.log(`skip (bad icon): ${rec.name} ${rec.icon}`);
    continue;
  }
  items.push(rec);
}

const seen = new Set();
const uniq = items.filter((x) => {
  let h;
  try { h = new URL(x.url).hostname.replace(/^www\./, ""); }
  catch { return false; }
  if (seen.has(h)) return false;
  seen.add(h);
  return true;
});

mkdirSync("dist", { recursive: true });
writeFileSync("dist/blogs.json", JSON.stringify(uniq, null, 2) + "\n");
console.log(`written ${uniq.length} blogs`);
