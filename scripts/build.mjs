import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const OWNER_REPO = "${{ github.repository }}" === "\${{ github.repository }}"
  ? process.env.GITHUB_REPOSITORY
  : "${{ github.repository }}";

function gh(api) {
  return JSON.parse(execSync(`gh api ${api}`, {
    env: { ...process.env, GH_TOKEN: process.env.GH_TOKEN },
    encoding: "utf8",
  }));
}

function field(body, label) {
  const m = body.match(new RegExp(`###\\s*${label}[^\\n]*\\n+([\\s\\S]*?)(?=\\n###|\\n---|\\*\\*|$)`));
  return m ? m[1].trim().replace(/\s*\n\s*/g, " ") : "";
}

// 拉所有带 approved 标签的 issue
const issues = gh(`repos/${OWNER_REPO}/issues?labels=approved&state=open&per_page=100`);

const items = [];
for (const it of issues) {
  if (it.pull_request) continue;
  const body = it.body || "";
  const rec = {
    name:   field(body, "博客名称"),
    url:    field(body, "链接"),
    intro:  field(body, "简介"),
    icon:   field(body, "透明图标"),
  };
  if (!rec.name || !rec.url) continue;

  // 校验：https + 图标可访问且是图片
  let ok = /^https:\/\//.test(rec.url) && /^https:\/\//.test(rec.icon);
  if (ok) {
    try {
      const r = await fetch(rec.icon, { method: "HEAD", redirect: "follow" });
      const ct = r.headers.get("content-type") || "";
      ok = r.ok && /^image\/(png|svg\+xml|webp|gif|jpeg)/.test(ct);
    } catch { ok = false; }
  }
  if (!ok) {
    console.log(`skip (invalid): ${rec.name} ${rec.url}`);
    continue;
  }
  items.push(rec);
}

// 按域名去重
const seen = new Set();
const uniq = items.filter((x) => {
  try {
    const h = new URL(x.url).hostname.replace(/^www\./, "");
    if (seen.has(h)) return false;
    seen.add(h); return true;
  } catch { return false; }
});

mkdirSync("dist", { recursive: true });
writeFileSync("dist/blogs.json", JSON.stringify(uniq, null, 2) + "\n");
console.log(`written ${uniq.length} blogs`);
