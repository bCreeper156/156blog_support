import { execSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";

const REPO = process.env.GITHUB_REPOSITORY;
const DATA = "dist/blogs.json";
const STATE = "dist/.fail-count.json";

// 与仓库实际标签一致（已核对 labels API：已收录 / 过期，无 approved / stale）
const LABELS = {
  approved: "已收录",
  stale: "过期",
};

// gh 走 shell：含 & 的 URL 必须加引号，否则被当成后台命令而截断
function gh(args) {
  return execSync(`gh ${args}`, {
    env: { ...process.env, GH_TOKEN: process.env.GH_TOKEN },
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 16,
  });
}

mkdirSync("dist", { recursive: true });

// 数据文件缺失时直接退出，绝不写空数组覆盖
if (!existsSync(DATA)) {
  console.error(`❌ ${DATA} 不存在，请先运行 node scripts/build.mjs`);
  process.exit(1);
}

const data = JSON.parse(readFileSync(DATA, "utf8"));
const fails = existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {};

async function alive(url) {
  if (!url) return false;
  const opts = { redirect: "follow", signal: AbortSignal.timeout(10000) };
  try {
    let r = await fetch(url, { method: "HEAD", ...opts });
    // 不少站点不支持 HEAD（405/403/501），用 GET 兜底避免误判死链
    if (!r.ok && [405, 403, 501].includes(r.status)) {
      r = await fetch(url, { method: "GET", ...opts });
    }
    return r.ok;
  } catch {
    return false;
  }
}

function findIssue(url) {
  const q = `repos/${REPO}/issues?labels=${encodeURIComponent(LABELS.approved)}&state=open&per_page=100`;
  const found = JSON.parse(gh(`api '${q}'`));
  return found.find((i) => !i.pull_request && (i.body || "").includes(url));
}

function notify(hit) {
  const n = hit.number;
  gh(`issue comment ${n} --body "站点或图标连续 3 次检查不可访问，条目已从 blogs.json 移除（先删除后通知）。修复后请回复此 issue，我们复核后恢复。"`);
  try {
    gh(`api -X POST repos/${REPO}/issues/${n}/labels -f 'labels[]=${LABELS.stale}'`);
    console.log(`✅ #${n} 已打「${LABELS.stale}」`);
  } catch (e) {
    console.warn(`⚠️ 打标签失败: ${e.message}`);
  }
  // 移除「已收录」，让 build.mjs 下一轮不会把它重新生成回来
  try {
    gh(`api -X DELETE repos/${REPO}/issues/${n}/labels/${encodeURIComponent(LABELS.approved)}`);
    console.log(`✅ #${n} 已移除「${LABELS.approved}」`);
  } catch (e) {
    console.warn(`⚠️ 移除标签失败: ${e.message}`);
  }
}

const kept = [];
for (const b of data) {
  const ok = (await alive(b.url)) && (await alive(b.icon));
  const key = b.url;
  fails[key] = ok ? 0 : (fails[key] || 0) + 1;
  if (ok) {
    kept.push(b);
    continue;
  }
  console.log(`fail #${fails[key]}: ${b.name} ${b.url}`);

  if (fails[key] >= 3) {
    try {
      const hit = findIssue(key);
      if (hit) {
        const already = (hit.labels || []).some((l) => l.name === LABELS.stale);
        if (already) console.log(`Issue #${hit.number} 已标记过期，跳过重复通知`);
        else notify(hit);
      } else {
        console.warn(`⚠️ 未找到带「${LABELS.approved}」的 Issue: ${key}`);
      }
    } catch (e) {
      console.log(`notify failed: ${e.message}`);
    }
    delete fails[key];
  }
}

writeFileSync(DATA, JSON.stringify(kept, null, 2) + "\n");
writeFileSync(STATE, JSON.stringify(fails, null, 2) + "\n");
console.log(`kept ${kept.length} blogs`);
