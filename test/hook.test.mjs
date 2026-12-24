import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, cpSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repoRoot = join(fileURLToPath(new URL('..', import.meta.url)));

function git(cwd, args) {
  const r = spawnSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_CONFIG_GLOBAL: join(cwd, '.missing-global-gitconfig'),
    },
  });
  assert.equal(r.status, 0, `git ${args.join(' ')} 失败：\n${r.stdout}\n${r.stderr}`);
  return r.stdout.trim();
}

/** 造一个带 alpha skill、完整 plugin.json 与干净生成物的临时 git 仓库。 */
function makeCleanRepo(t) {
  const root = mkdtempSync(join(tmpdir(), 'wake-skills-hook-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const dir of ['docs', '.claude-plugin', 'alpha/.claude-plugin']) {
    mkdirSync(join(root, dir), { recursive: true });
  }
  cpSync(join(repoRoot, 'scripts'), join(root, 'scripts'), { recursive: true });
  cpSync(join(repoRoot, '.githooks'), join(root, '.githooks'), { recursive: true });

  writeFileSync(join(root, '.gitattributes'), '* text=auto eol=lf\n');
  writeFileSync(join(root, '.claude-plugin', 'marketplace.json'), JSON.stringify({
    version: '1.0.0',
    plugins: [{
      name: 'alpha', source: './alpha', version: '1.0.0', category: 'design',
      description: 'Alpha', description_i18n: { 'zh-CN': 'Alpha' }, keywords: [],
    }],
  }, null, 2));
  writeFileSync(join(root, 'alpha', '.claude-plugin', 'plugin.json'), JSON.stringify({
    name: 'alpha', version: '1.0.0', description: 'Alpha',
  }, null, 2));
  writeFileSync(join(root, 'alpha', 'SKILL.md'),
    '---\nname: alpha\ndescription: |\n  触发："测试"。\n---\n# alpha\n');
  writeFileSync(join(root, 'README.md'),
    '## 当前 skill\n\n### [alpha](./alpha) `v1.0.0`\n\n暂存手写描述。\n\n## 安装\n');
  writeFileSync(join(root, 'docs', 'skills.json'), '{}\n');
  writeFileSync(join(root, 'docs', 'index.html'), [
    '<html><body>',
    '<!-- auto:meta:count:begin -->',
    '0 个技能',
    '<!-- auto:meta:count:end -->',
    '<span id="hero-skill-count">0 skills</span><span id="hero-version">v0.0.0</span>',
    '<span id="fm-skill-count">0</span><span id="fm-version">0.0.0</span>',
    '<div id="skill-list"></div>',
    '<script type="application/json" id="skill-data"></script>',
    '</body></html>',
    '',
  ].join('\n'));

  git(root, ['init', '-q', '-b', 'main']);
  git(root, ['config', 'user.name', 'Hook Test']);
  git(root, ['config', 'user.email', 'hook@example.invalid']);
  const build = spawnSync(process.execPath, ['scripts/build-site-data.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(build.status, 0, build.stderr);
  git(root, ['add', '.']);
  git(root, ['commit', '-q', '--no-verify', '-m', 'chore: initial baseline']);
  return root;
}

function commitWithHook(root, message) {
  return spawnSync('git', ['-c', 'core.hooksPath=.githooks', 'commit', '-m', message], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_CONFIG_NOSYSTEM: '1',
      GIT_CONFIG_GLOBAL: join(root, '.missing-global-gitconfig'),
    },
  });
}

test('pre-commit 从暂存快照构建，不把未暂存手写内容带进提交', (t) => {
  const root = makeCleanRepo(t);
  writeFileSync(join(root, 'README.md'),
    readFileSync(join(root, 'README.md'), 'utf8') + '\nUNSTAGED-SECRET\n');
  writeFileSync(join(root, 'alpha', 'SKILL.md'),
    readFileSync(join(root, 'alpha', 'SKILL.md'), 'utf8').replace('触发："测试"', '触发："暂存触发"'));

  git(root, ['add', 'alpha/SKILL.md']);
  writeFileSync(join(root, 'alpha', 'SKILL.md'),
    readFileSync(join(root, 'alpha', 'SKILL.md'), 'utf8').replace('暂存触发', '未暂存触发'));

  const r = commitWithHook(root, 'test: staged snapshot');
  assert.equal(r.status, 0, r.stderr + r.stdout);

  const committedReadme = git(root, ['show', 'HEAD:README.md']);
  const committedSkill = git(root, ['show', 'HEAD:alpha/SKILL.md']);
  assert.ok(committedReadme.includes('暂存手写描述'));
  assert.ok(committedReadme.includes('触发词：`暂存触发`。'), '生成物应来自暂存区 SKILL.md');
  assert.ok(!committedReadme.includes('UNSTAGED-SECRET'), '未暂存 README 内容不得进入提交');
  assert.ok(committedSkill.includes('暂存触发') && !committedSkill.includes('未暂存触发'));
  assert.ok(readFileSync(join(root, 'README.md'), 'utf8').includes('UNSTAGED-SECRET'),
    '钩子不得改写有未暂存改动的工作区文件');
  assert.equal(git(root, ['diff', '--name-only', '--', 'docs/index.html', 'docs/skills.json']), '',
    '原本干净的生成物应与新提交同步，不能反转为未提交修改');
  assert.ok(!readdirSync(root).some((name) => name.startsWith('.pre-commit.')),
    '临时快照目录必须清理');
});

test('pre-commit 只暂存 references/*.md 也触发重建，提交后 check 无漂移', (t) => {
  const root = makeCleanRepo(t);
  mkdirSync(join(root, 'alpha', 'references'));
  writeFileSync(join(root, 'alpha', 'references', 'guide.md'), '# Guide\n');
  git(root, ['add', 'alpha/references/guide.md']);

  const r = commitWithHook(root, 'docs(alpha): add reference');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const files = git(root, ['show', '--name-only', '--format=', 'HEAD']);
  assert.ok(files.includes('alpha/references/guide.md'));
  assert.ok(files.includes('docs/skills.json'), 'references 变化必须同步 skills.json');
  assert.ok(files.includes('docs/index.html'), 'references 变化必须同步主页内联数据');
  assert.ok(git(root, ['show', 'HEAD:docs/skills.json']).includes('guide.md'));

  const check = spawnSync(process.execPath, ['scripts/build-site-data.mjs', '--check'], {
    cwd: root, encoding: 'utf8',
  });
  assert.equal(check.status, 0, `提交后不应有生成物漂移：\n${check.stdout}\n${check.stderr}`);
});

test('pre-commit 在暂存快照内跑 lint，拦截 marketplace 与 plugin.json 版本脱节', (t) => {
  const root = makeCleanRepo(t);
  const beforeHead = git(root, ['rev-parse', 'HEAD']);
  const mpPath = join(root, '.claude-plugin', 'marketplace.json');
  const mp = JSON.parse(readFileSync(mpPath, 'utf8'));
  mp.plugins[0].version = '1.0.1';
  writeFileSync(mpPath, JSON.stringify(mp, null, 2) + '\n');
  git(root, ['add', '.claude-plugin/marketplace.json']);

  const r = commitWithHook(root, 'chore: bump marketplace only');
  assert.notEqual(r.status, 0, 'plugin.json 未同步版本时提交必须被钩子拦下');
  assert.match(r.stdout + r.stderr, /lint|1\.0\.0/i);
  assert.equal(git(root, ['rev-parse', 'HEAD']), beforeHead, '被拦下时 HEAD 不应移动');
});

test('pre-commit 触发面不误伤 test/ 或无关改动', (t) => {
  const root = makeCleanRepo(t);
  mkdirSync(join(root, 'test'));
  writeFileSync(join(root, 'test', 'a.test.mjs'), '// test\n');
  git(root, ['add', 'test/a.test.mjs']);
  const r = commitWithHook(root, 'test: add test only');
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const files = git(root, ['show', '--name-only', '--format=', 'HEAD']).split('\n').filter(Boolean);
  assert.deepEqual(files, ['test/a.test.mjs']);
});
