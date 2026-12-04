import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const REPO = process.env.GITHUB_REPOSITORY;
const STATE = "dist/.fail-count.json";

function gh(args) {
  return execSync(`gh ${args}`, {
    env: { ...process.env, GH_TOKEN: process.env.GH_TOKEN },
    encoding: "utf8",
  });
}

const data = existsSync("dist/blogs.json")
  ? JSON.parse(readFileSync("dist/blogs.json", "utf8"))
  : [];
const fails = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {};

async function alive(url) {
  try {
    const r = await fetch(url, { method: "HEAD", redirect: "follow" });
    return r.ok;
  } catch {
    return false;
  }
}

const kept = [];
for (const b of data) {
  const ok = (await alive(b.url)) && (await alive(b.icon));
  const key = b.url;
  fails[key] = ok ? 0 : (fails[key] || 0) + 1;
  if (ok) kept.push(b);
  else console.log(`fail #${fails[key]}: ${b.name} ${b.url}`);

  if (fails[key] >= 3) {
    // 先删除后通知：从数据中剔除，并在对应 issue 留言
    const q = encodeURIComponent(`"${b.url}" in:body label:approved`);
    try {
      const found = JSON.parse(
        gh(`api repos/${REPO}/issues?labels=approved&state=open&per_page=100`)
      );
      const hit = found.find((i) => (i.body || "").includes(b.url));
      if (hit) {
        gh(`issue comment ${hit.number} --body "站点或图标连续 3 次检查不可访问，条目已从 blogs.json 移除（先删除后通知）。修复后请回复此 issue，我们复核后恢复。"`);
        gh(`api -X POST repos/${REPO}/issues/${hit.number}/labels -f 'labels[]=stale'`);
      }
    } catch (e) {
      console.log(`comment failed: ${e.message}`);
    }
    fails[key] = 0;
  }
}

writeFileSync("dist/blogs.json", JSON.stringify(kept, null, 2) + "\n");
mkdirSync("dist", { recursive: true });
writeFileSync(STATE, JSON.stringify(fails, null, 2) + "\n");
console.log(`kept ${kept.length} blogs`);
