import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function read(rel) {
  return readFileSync(new URL('../' + rel, import.meta.url), 'utf8');
}

const bannerFiles = [
  'readme-banner/SKILL.md',
  'readme-banner/references/design-spec.md',
  'readme-banner/references/prompt-svg.md',
  'readme-banner/references/prompt-image.md',
  'readme-banner/references/motion.md',
];

test('readme-banner 排版口径统一为居中，不再出现左对齐', () => {
  for (const f of bannerFiles) {
    assert.equal(/左对齐/.test(read(f)), false, f + ' 仍写左对齐');
  }
});

test('readme-banner 不再明确写圆圈可用或禁用', () => {
  // 形状不设限：既不写「允许圆 / 椭圆」，也不写「禁止圆圈 / 同心环」。
  // 元素白名单里的 <circle> 与 logo 占位示例不是规则，不在检查范围内。
  const rule = /禁止[^\n]*圆圈|不要[^\n]*圆圈|不用[^\n]*圆圈|禁圆|同心环|同心圆|圆\s*\/\s*椭圆/;
  for (const f of bannerFiles) {
    assert.equal(rule.test(read(f)), false, f + ' 仍写圆圈规则');
  }
});

test('changelog-craft 不再使用规范外的 Internal Changes 分类', () => {
  for (const f of ['changelog-craft/SKILL.md', 'changelog-craft/references/format.md']) {
    assert.equal(/Internal Changes/.test(read(f)), false, f + ' 仍出现 Internal Changes');
  }
});

test('readme-craft banner.md 对 design-spec 的指向是条件句', () => {
  const line = read('readme-craft/references/banner.md').split('\n').find((l) => l.includes('design-spec.md'));
  assert.ok(line, '应保留对 design-spec 的指向');
  assert.ok(/若|如果/.test(line), '指向 design-spec 的那句应是条件句：' + line);
});

test('readme-craft banner.md 不再写圆圈禁用规则（形状不设限）', () => {
  const rule = /禁止[^\n]*圆圈|不要[^\n]*圆圈|不用[^\n]*圆圈|禁圆|同心环|同心圆/;
  assert.equal(rule.test(read('readme-craft/references/banner.md')), false, 'banner.md 仍写圆圈规则');
});

test('homepage-craft Step 6 有防覆盖守卫：检出数据流水线托管主页时停止整页覆盖并询问', () => {
  const skill = read('homepage-craft/SKILL.md');
  assert.ok(skill.includes('防覆盖守卫'), 'Step 6 缺少防覆盖守卫');
  assert.ok(skill.includes('auto:data:begin') && skill.includes('skill-data'), '守卫未写明识别锚点/内联数据的特征');
  assert.ok(/停止整页重写覆盖/.test(skill), '守卫未明确停止整页覆盖');
  assert.ok(/增量修改/.test(skill), '守卫未提供增量修改选项');
});

test('三个瘦身 SKILL.md 引用的 references 文件真实存在，且长脚本/模板已拆出（防体积回弹）', () => {
  const limits = { 'review-brief': 14_000, 'homepage-craft': 23_000, 'readme-craft': 21_000 };
  for (const [name, maxBytes] of Object.entries(limits)) {
    const text = read(name + '/SKILL.md');
    assert.ok(Buffer.byteLength(text) <= maxBytes, name + ' SKILL.md 体积回弹超过上限');
    for (const m of text.matchAll(/references\/([A-Za-z0-9._-]+\.md)/g)) {
      assert.doesNotThrow(() => read(name + '/references/' + m[1]), name + ' 引用了不存在的 reference: ' + m[1]);
    }
  }
  assert.ok(read('homepage-craft/references/deploy.md').includes('git ls-remote --exit-code'));
  assert.ok(read('homepage-craft/references/deploy.md').includes('git worktree'));
  assert.ok(read('homepage-craft/references/backfill.md').includes('homepage-craft:homepage'));
  assert.ok(read('review-brief/references/brief-template.md').includes('## 简报局限性'));
});
