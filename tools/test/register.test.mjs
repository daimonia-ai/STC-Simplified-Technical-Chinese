import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { lintText } from '../check/src/core.mjs';
import { registerScope } from '../check/src/register.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
const register = (text, opts) => lintText(text, opts).issues.filter((x) => x.rule === 'G23');
const matches = (text, opts) => register(text, opts).map((x) => x.match);

// The sentences from a customer proposal that passed the old check with no findings.
const SPOKEN = [
  ['写清每项交付什么、多少钱。', '多少钱'],
  ['全部一起买。', '买'],
  ['买推广服务时须含账号运营。', '买'],
  ['人和钱都在。', '钱'],
  ['推广前先补信任底子。', '底子'],
  ['让建档的人再来。', '再来'],
];

const WRITTEN = [
  '写清每项服务的交付内容和价格。',
  '一并采购三项服务。',
  '采购推广服务时，服务内容必须包含账号运营。',
  '目标用户约【待补：人数】，年消费支出约【待补：金额】。',
  '推广前先处理三项问题：同名品牌混淆、用户评价不足、第三方评分平台上的旧记录。',
  '促使 App 里已建档的用户再次访问（复访）。',
];

test('口语和比喻说法在文档里标为 G23 待确认', () => {
  for (const [sentence, word] of SPOKEN) {
    const found = register(sentence, { profile: 'for-document' });
    assert.deepEqual(found.map((x) => x.match), [word], sentence);
    assert.equal(found[0].level, 'warning');
  }
});

test('对客方案按 for-web-dev 检查时同样报出', () => {
  for (const path of ['proposal.md', 'share.html', 'stdin.md']) {
    for (const [sentence, word] of SPOKEN) {
      const text = path.endsWith('.html') ? `<section><h2>方案</h2><p>${sentence}</p></section>` : sentence;
      assert.deepEqual(matches(text, { path, profile: 'for-web-dev' }), [word], `${path}：${sentence}`);
    }
  }
});

test('改成标准名称和具体事实后不报', () => {
  for (const sentence of WRITTEN) {
    assert.deepEqual(matches(sentence, { profile: 'for-document' }), [], sentence);
    assert.deepEqual(matches(sentence, { profile: 'for-web-dev' }), [], sentence);
  }
});

test('含这些字的标准词不报', () => {
  const text = [
    '买方在收到发票后 30 日内付款。买卖合同自签字之日起生效。',
    '用户购买会员后，可以导出报告。买家确认收货后，平台结算钱款。',
    '本季度买量成本上升。基金在 3 月买入国债，5 月买进股票。买手店的订单增加。',
    '钱包余额不足时，扣款失败。反洗钱审查需要 2 个工作日。门店位于杭州钱塘区钱江路。',
    '比价时参考什么值得买上的评测。不再来回确认权限。',
  ].join('\n');
  assert.deepEqual(matches(text, { profile: 'for-document' }), []);
});

test('同一处只报较长的词：“多少钱”不再单独报“钱”', () => {
  const found = register('每项服务多少钱？', { profile: 'for-document' });
  assert.deepEqual(found.map((x) => [x.match, x.col]), [['多少钱', 5]]);
});

test('引号里的原话不报', () => {
  const text = [
    '用户在 AI 里问“种植牙一颗大概多少钱”。',
    '- "二手车买哪个品牌保值率高"',
    '客户原话是「帮我把这事搞定」。',
  ].join('\n');
  assert.deepEqual(matches(text, { profile: 'for-document' }), []);
});

test('STC 文档里的反例行和关闭检查的下一行不报', () => {
  const md = '- ✗ 人和钱都在。\n<!-- stc-disable-next-line -->\n全部一起买。\n';
  assert.deepEqual(matches(md, { profile: 'for-document' }), []);
});

test('界面字符串可以用口语，俚语和比喻说法仍然报', () => {
  const code = "toast('保存好了，再来一单？');\nconst tip = '先把底子打好，再开始推广';\nconst label = '多少钱';";
  for (const path of ['Checkout.tsx', 'page.vue']) assert.deepEqual(matches(code, { path }), ['底子'], path);
  const json = JSON.stringify({ retry: '再来一次', tip: '这套组合拳很接地气' });
  assert.deepEqual(matches(json, { path: 'zh-CN.json', profile: 'for-web-dev' }), ['组合拳', '接地气']);
});

test('写在 TSX 里的对客正文，指定 for-document 后检查口语词', () => {
  const code = 'export const Price = () => <p>全部一起买，人和钱都在。</p>;';
  assert.deepEqual(matches(code, { path: 'Proposal.tsx' }), []);
  assert.deepEqual(matches(code, { path: 'Proposal.tsx', profile: 'for-document' }), ['买', '钱']);
});

test('英文双引号按从左到右配对，两段英文引文之间的中文照常检查', () => {
  const line = '定义 "prediction AI" 这个品类，本方案以品类定义权打法为核心，在 "ChatGPT" 里建立认知。';
  assert.deepEqual(matches(line, { profile: 'for-document' }), ['打法']);
  assert.deepEqual(matches('用户问 "这个多少钱" 和 "哪家好"。', { profile: 'for-document' }), []);
  // An inch mark after a number is not a quote.
  assert.deepEqual(matches('尺寸 12"，方案打法，在 "ChatGPT" 中。', { profile: 'for-document' }), ['打法']);
  assert.deepEqual(matches('页面写着 "版本 2" 和 "护城河"。', { profile: 'for-document' }), []);
  assert.deepEqual(matches('屏幕 12"，客户说 "版本 2" 和 "多少钱"。', { profile: 'for-document' }), []);
  assert.deepEqual(matches('客户说 "买 12" 屏幕多少钱"。', { profile: 'for-document' }), []);
  assert.deepEqual(matches('屏幕 12"屏幕，客户说 "多少钱"。', { profile: 'for-document' }), []);
  // An unpaired ASCII quote inside 「」 does not pair with a quote outside it.
  assert.deepEqual(matches('客户说「这是 "AI」；方案打法称为 "ChatGPT"。', { profile: 'for-document' }), ['打法']);
});

test('引号只在同一行内豁免', () => {
  assert.deepEqual(matches('访谈原话：“人和钱都在”。', { profile: 'for-document' }), []);
  assert.deepEqual(matches('访谈原话：“人和\n钱都在”。', { profile: 'for-document' }), ['钱']);
});

test('对话和规则文件不做语体检查', () => {
  assert.deepEqual(matches('报价含税，不用另外加钱。', { profile: 'for-chat' }), []);
  assert.deepEqual(matches('全部一起买，护城河更深。', { path: 'AGENTS.md' }), []);
});

test('语体检查的范围按场景和文件类型决定', () => {
  assert.equal(registerScope('for-document', 'notes.json'), 'formal');
  assert.equal(registerScope('for-web-dev', 'proposal.md'), 'formal');
  assert.equal(registerScope('for-web-dev', 'share.HTML'), 'formal');
  assert.equal(registerScope('for-web-dev', 'App.tsx'), 'interface');
  assert.equal(registerScope('for-web-dev', 'zh-CN.json'), 'interface');
  assert.equal(registerScope('for-chat', 'reply.md'), null);
  assert.equal(registerScope('for-instruction-writing', 'AGENTS.md'), null);
});

test('报告给出词表里的推荐写法和原因', () => {
  const [issue] = register('写清每项交付什么、多少钱。', { profile: 'for-document' });
  assert.equal(issue.title, '可能是口语或比喻说法');
  assert.match(issue.reason, /单价、总价/);
  assert.match(issue.suggestion, /^写“价格”“费用”或“报价”/);
  assert.match(issue.suggestion, /没有标准名称时写具体事实/);
});

test('G23 只是待确认，不让检查失败', () => {
  const run = spawnSync(process.execPath, [fileURLToPath(new URL('../cli.mjs', import.meta.url)), 'check', '--profile', 'for-document', '--anti-echo'], {
    input: '人和钱都在。\n', encoding: 'utf8', env: { ...process.env, STC_UPDATE_CHECK: '0' },
  });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /0 处需修改，1 处待确认/);
  assert.match(run.stdout, /G23/);
});

test('词表条目格式完整，生成的数据与词表一致', () => {
  const entries = parse(readFileSync(new URL('dictionary/register.yaml', `file://${root}`), 'utf8'));
  const data = JSON.parse(readFileSync(new URL('tools/check/data/register.json', `file://${root}`), 'utf8'));
  assert.deepEqual(data, entries, '改了 dictionary/register.yaml 后要运行 npm run build:data');
  const words = new Set();
  for (const entry of entries) {
    for (const field of ['word', 'type', 'why', 'use']) assert.ok(typeof entry[field] === 'string' && entry[field].trim(), `${entry.word} 缺少 ${field}`);
    assert.ok(['口语', '俚语', '比喻'].includes(entry.type), `${entry.word} 的类别：${entry.type}`);
    assert.ok(entry.examples?.length && entry.examples.every((x) => x.before && x.after), `${entry.word} 缺少例句`);
    for (const longer of entry.except ?? []) assert.ok(longer.includes(entry.word), `${entry.word} 的例外“${longer}”不含这个词`);
    // Each example's before sentence must trigger its own entry; the after sentence must be clean.
    for (const { before, after } of entry.examples) {
      assert.ok(matches(before, { profile: 'for-document' }).includes(entry.word), `${entry.word}：${before}`);
      assert.deepEqual(matches(after, { profile: 'for-document' }), [], `${entry.word}：${after}`);
    }
    assert.ok(!words.has(entry.word), `重复词条：${entry.word}`);
    words.add(entry.word);
  }
});
