import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lintText } from '../check/src/core.mjs';
import { isRecordFile } from '../check/src/anti-echo.mjs';

const hits = (text, opts = {}) => lintText(text, { path: 'AGENTS.md', ...opts }).issues.filter((i) => i.rule === 'G20');

test('Where a rule came from is a G20 candidate in rule files and documents', () => {
  for (const text of [
    '周报周五发（负责人 2026-03-02 定）。',
    '（来源：李明 2026-03-02，评审会上拍板）',
    '（来源：Alex 2026-03-02。起因：周一没人看周报。）',
    '周报周五发（Alex 2026-03-02）。',
    '起因：周一没人看周报。',
    '**起因**：周一没人看周报。',
    '2026-03-02 起改为周五发。',
    '图片用 4:3 横图（11-30 起新增）。',
    '3 月 2 日负责人要求周五发。',
    '抽签规则（v51 起，优先于下文）。',
    '原先周一发，现在改成周五发。',
    '以前由人工汇总，改为脚本生成。',
    '李明 2026-03-02 定内部统一用表格。',
  ]) {
    for (const path of ['AGENTS.md', 'guide.md']) assert.ok(hits(text, { path }).length, `${path}: ${text}`);
  }
});

test('Dates and versions that tell the reader what to do now stay out of the report', () => {
  for (const text of [
    '周报周五发。',
    '新价格 2026-04-01 起生效。',
    '报名 2026-04-30 截止。',
    '数据截至 2026-03-02。',
    '（截至 2026-03-02）',
    '（更新于 2026-03-02）',
    '（数据统计时间 2026-03-02）',
    '需要 Node.js v18 以上。',
    '命令报错是版本低于 v0.1.31，先升级。',
    '来源：国家统计局《人口普查公报》，2021-05-11。',
    '2026-03-02 的会议有 12 人参加。',
    '日期写 YYYY-MM-DD。',
    '改完以后，现在就能运行。',
    '以前的文档放在 archive/。',
    '原因：直接推送会漏传大文件。',
    '端口写 10-20 之间的数。',
    '（建站后 12-24 个月积累）',
    '第 3 周（Day 15-28）：扩展内容。',
    '（示例日期 2013-2014）',
    '（整理于 2026-03-02）',
    '从 2026-03-02 定期检查一次。',
  ]) {
    for (const path of ['AGENTS.md', 'guide.md']) assert.deepEqual(hits(text, { path }).map((i) => i.match), [], `${path}: ${text}`);
  }
});

test('Records keep their history: by file name, by folder and by section', () => {
  const text = '周报改为周五发（负责人 2026-03-02 定）。起因：周一没人看。';
  for (const path of ['decisions.md', 'docs/CHANGELOG.md', 'm01_changelog.md', 'backlog.md', '变更记录.md', '2026 复盘.md', 'ops/daily_log/2026-03-02/note.md', 'logs/a.md']) {
    assert.ok(isRecordFile(path), path);
    assert.equal(hits(text, { path }).length, 0, path);
  }
  for (const path of ['AGENTS.md', 'login.md', 'catalog.md', 'docs/technology.md', 'blog/post.md']) assert.ok(!isRecordFile(path), path);

  const doc = `# 指南\n\n## 变更记录\n\n### 3 月\n\n${text}\n\n## 用法\n\n${text}\n`;
  assert.deepEqual([...new Set(hits(doc, { path: 'guide.md' }).map((i) => i.line))], [11]);
});

test('The finding says where the history goes, and other profiles are not affected', () => {
  const [issue] = hits('周报周五发（负责人 2026-03-02 定）。');
  assert.match(issue.suggestion, /决策记录、变更记录或提交说明/);
  assert.equal(issue.kind, 'history');
  assert.equal(hits('西红柿炒鸡蛋（没有东坡肉）。')[0].kind, undefined);
  for (const profile of ['for-chat', 'for-web-dev']) assert.equal(hits('周报周五发（负责人 2026-03-02 定）。', { profile }).length, 0, profile);
});
