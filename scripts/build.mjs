import { execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";

const REPO = process.env.GITHUB_REPOSITORY;
const TOKEN = process.env.GH_TOKEN;

const LABEL_APPROVED = "已收录";
const LABEL_STALE = "过期";

// 统一给 API 路径加引号，避免 & 被 shell 当成后台操作符
function gh(api) {
  return JSON.parse(
    execSync(`gh api '${api}'`, {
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
    const r = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: AbortSignal.timeout(10000),
    });
    const ct = r.headers.get("content-type") || "";
    return r.ok && /^image\/(png|svg\+xml|webp|gif|jpeg|avif)/.test(ct);
  } catch {
    return false;
  }
}

const issues = gh(
  `repos/${REPO}/issues?labels=${encodeURIComponent(LABEL_APPROVED)}&state=open&per_page=100`
);

const items = [];
for (const it of issues) {
  if (it.pull_request) continue;
  // 已被判定过期的站点不再生成回博客列表
  if ((it.labels || []).some((l) => l.name === LABEL_STALE)) continue;
  const rec = {
    name: field(it.body, "博客名称"),
    url: field(it.body, "博客链接"),
    intro: field(it.body, "博客简介"),
    icon: field(it.body, "博客图标在线链接"),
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
