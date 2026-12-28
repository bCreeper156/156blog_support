import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const REPO = process.env.GITHUB_REPOSITORY;
const STATE = "dist/.fail-count.json";

// ✅ 集中管理标签名，适配你仓库的中文标签（改这里即可）
const LABELS = {
  approved: "已收录",   // 原脚本误用 approved
  stale: "过期",        // 原脚本误用 stale
};

function gh(args) {
  return execSync(`gh ${args}`, {
    env: { ...process.env, GH_TOKEN: process.env.GH_TOKEN },
    encoding: "utf8",
  });
}

// ✅ 安全打标签：标签不存在只警告，不让整个任务挂掉
function safeAddLabel(issueNumber, label) {
  try {
    gh(`api -X POST repos/${REPO}/issues/${issueNumber}/labels -f 'labels[]=${label}'`);
    console.log(`✅ 已给 Issue #${issueNumber} 打上标签: ${label}`);
  } catch (e) {
    console.warn(`⚠️ 打标签失败(检查标签「${label}」是否存在): ${e.message}`);
  }
}

// ✅ 先确保 dist 目录存在（修复原脚本 mkdir 顺序 bug）
mkdirSync("dist", { recursive: true });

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
    try {
      // ✅ 用中文标签「已收录」查询，原脚本的 approved 查不到
      const found = JSON.parse(
        gh(`api repos/${REPO}/issues?labels=${encodeURIComponent(LABELS.approved)}&state=open&per_page=100`)
      );
      const hit = found.find((i) => (i.body || "").includes(b.url));
      if (hit) {
        // ✅ 已经标记过「过期」就不再重复评论，避免每周刷屏
        const alreadyStale = (hit.labels || []).some((l) => l.name === LABELS.stale);
        if (!alreadyStale) {
          gh(`issue comment ${hit.number} --body "站点或图标连续 3 次检查不可访问，条目已从 blogs.json 移除（先删除后通知）。修复后请回复此 issue，我们复核后恢复。"`);
          safeAddLabel(hit.number, LABELS.stale);
        } else {
          console.log(`Issue #${hit.number} 已标记过期，跳过重复评论`);
        }
      }
    } catch (e) {
      console.log(`comment failed: ${e.message}`);
    }
    fails[key] = 0;
  }
}

writeFileSync("dist/blogs.json", JSON.stringify(kept, null, 2) + "\n");
writeFileSync(STATE, JSON.stringify(fails, null, 2) + "\n");
console.log(`kept ${kept.length} blogs`);
