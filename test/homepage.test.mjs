import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
const data = JSON.parse(readFileSync(new URL('../docs/skills.json', import.meta.url), 'utf8'));

const OPEN = '<!-- auto:meta:count:begin -->';
const CLOSE = '<!-- auto:meta:count:end -->';
/** 渲染段在 index.html 里的稳定接缝，测试据此把脚本抠出来单独跑。 */
const MARK = '/* ---- skill list render (data-driven) ---- */';

function segmentBetween(open, close) {
  const a = html.indexOf(open);
  const b = html.indexOf(close);
  assert.ok(a > -1, `缺少锚点 ${open}`);
  assert.ok(b > a, `锚点顺序不对：${close} 应在 ${open} 之后`);
  return html.slice(a, b);
}

// ---- 静态结构 ----

test('meta 锚点注释存在且包裹 4 行数字', () => {
  assert.ok(html.includes(OPEN));
  assert.ok(html.includes(CLOSE));
  const seg = html.split(OPEN)[1].split(CLOSE)[0];
  assert.ok(seg.includes('name="description"'));
  assert.ok(seg.includes('og:description'));
});

test('硬编码的 skill-row 已清空，改为运行时容器', () => {
  assert.ok(html.includes('id="skill-list"'));
  assert.ok(html.includes('id="skill-filters"'));
  assert.equal((html.match(/class="skill-row"/g) || []).length, 0,
    '不应再有硬编码 skill-row');
});

test('不再有 homepage-craft v0.1.0 这类漂移数字', () => {
  assert.ok(!html.includes('homepage-craft</span>\n'), '不应硬编码 skill 名称');
});

test('详情面板样式与渲染函数存在', () => {
  assert.ok(html.includes('.skill-detail'));
  assert.ok(html.includes('.skill-detail[hidden] { display: none !important; }'));
  assert.ok(html.includes('.skill-detail dl { display: grid; gap: 16px; min-width: 0; margin: 0; }'));
  assert.ok(html.includes('.ref-list a {'), 'references 胶囊样式应定义且被渲染使用');
  assert.ok(html.includes('renderDetail'));
  assert.ok(html.includes('__renderSkills'));
});

test('内联技能数据优先于 fetch，双击打开也能看到列表', () => {
  assert.ok(
    html.includes('<script type="application/json" id="skill-data">'),
    '主页应含内联数据 script 块',
  );
  assert.ok(html.includes('inline && inline.textContent.trim()'), '渲染逻辑应优先读内联数据');
  assert.ok(!html.includes("protocol === 'file:'"), '不应再有 file:// 提前 return 的分支');
});

test('解析阶段晚于渲染脚本的内联数据，在 DOMContentLoaded 后才读取', () => {
  let fetched = 0;
  const { nodes, fireDomReady } = loadRenderer({
    protocol: 'file:', readyState: 'loading', exposeInline: false,
    fetchImpl: () => { fetched++; return Promise.reject(new Error('不该 fetch')); },
  });
  assert.equal(nodes['skill-list'].children.length, 0, 'DOM 未解析完时不应提前渲染');
  const inline = createNode('script');
  inline._text = /<script type="application\/json" id="skill-data">([\s\S]*?)<\/script>/.exec(html)[1].trim();
  nodes['skill-data'] = inline;
  fireDomReady();
  assert.equal(fetched, 0, 'file:// 不应依赖 fetch');
  assert.equal(nodes['skill-list'].children.length, JSON.parse(inline._text).count);
});

// ---- 数量表述：锚点区内 / 汉字数词 / 运行时注入 ----

test('「N 个技能」只出现在 meta 锚点区间内，其余位置交给脚本或改写', () => {
  // fm-card 的 aria-label、hero 的 eyebrow 都在锚点区外，脚本够不着，
  // 留着就会是下一个漂移源。
  const outside = html.slice(0, html.indexOf(OPEN)) + html.slice(html.indexOf(CLOSE) + CLOSE.length);
  assert.equal(outside.match(/\d+\s*个技能/g), null,
    `锚点区外不该有「N 个技能」：${JSON.stringify(outside.match(/\d+\s*个技能/g))}`);
});

test('标题不再用汉字数词复述技能数量', () => {
  assert.equal(html.match(/[一二三四五六七八九十两]\s*个\s*技能/g), null,
    '「五个技能」这类写法脚本正则认不出，只能靠改文案根除');
  assert.ok(html.includes('<h2 id="skills-h2">全部技能</h2>'));
  assert.ok(html.includes('<span class="h1-zh">一套技能，一条命令，'), 'hero 中文主标题应不含技能数量');
  assert.ok(html.includes('<span class="h1-en">Wake-Skills</span>'), 'hero 应有衬线英文品牌名与 banner 呼应');
});

test('OG 分享大图与 summary_large_image 齐全，使用线上 https 绝对地址', () => {
  assert.ok(html.includes('<meta property="og:image" content="https://www.uwakeme.top/wake-skills/assets/og-cover.png">'));
  assert.ok(html.includes('<meta property="og:image:width" content="1200">'));
  assert.ok(html.includes('<meta property="og:image:height" content="630">'));
  assert.ok(html.includes('<meta name="twitter:card" content="summary_large_image">'));
  assert.ok(html.includes('<meta name="twitter:image" content="https://www.uwakeme.top/wake-skills/assets/og-cover.png">'));
});

test('首屏两处技能数量由 skills.json 注入，不写死在标记里', () => {
  assert.ok(html.includes('id="hero-skill-count"'), 'eyebrow 的数量需要留注入点');
  assert.ok(html.includes('id="fm-skill-count"'), 'fm-card 的 skills: 数量需要留注入点');
  assert.equal(html.match(/<span class="sep">·<\/span>\d+\s*skills/g), null,
    'eyebrow 里的数字必须被注入点取代');
  // 注入点在 __renderSkills 里按 payload.count 覆写
  assert.ok(html.includes("getElementById('hero-skill-count')"), '注入代码应命中 eyebrow 节点');
  assert.ok(html.includes("getElementById('fm-skill-count')"), '注入代码应命中 fm-card 节点');
});

test('shelf-note 不再手写「与 marketplace.json 实时一致」的维护承诺', () => {
  assert.ok(!html.includes('实时一致'));
});

test('零依赖：没有外链脚本或 CDN 框架', () => {
  const scripts = html.match(/<script\b[^>]*>/g) || [];
  for (const s of scripts) {
    assert.ok(!/\bsrc=/.test(s), `不应有外链脚本：${s}`);
  }
});

test('字体内联：无外链 stylesheet，只保留被主视觉真正使用的两个字重，走 data: URI', () => {
  assert.ok(!/fonts\.(googleapis|gstatic)\.com/.test(html), '不应再引 Google Fonts');
  const links = html.match(/<link\b[^>]*>/g) || [];
  for (const l of links) {
    assert.ok(!/stylesheet/i.test(l), `不应有外链 stylesheet：${l}`);
  }
  assert.equal((html.match(/@font-face/g) || []).length, 2, '只内联 Zilla Slab 700 与 JetBrains Mono 400');
  assert.ok(html.includes("font-family:'JetBrains Mono';font-style:normal;font-weight:400"), '保留 Mono 400');
  assert.ok(!html.includes("font-family:'JetBrains Mono';font-style:normal;font-weight:600"), '去掉只用于小标签加粗的 Mono 600（省约 24KB）');
  assert.ok(html.includes('src:url(data:font/woff2;base64,'), '字体应以 base64 data URI 内联');
  // Zilla Slab 不再只服务左上角 logo，必须用在大号首屏英文品牌标题上
  assert.match(html, /\.h1-en\s*\{[^}]*font-family:\s*var\(--font-display\)/, '首屏英文品牌名应用衬线 display 字体');
});

test('noscript 下静态章节仍可见，且提示技能列表需要 JS', () => {
  assert.ok(html.includes('<noscript><style>.reveal{opacity:1'), 'noscript 应解锁 .reveal 的 opacity:0');
  assert.ok(html.includes('技能列表需要启用 JavaScript'), 'noscript 应给出列表降级提示');
});

// ---- 渲染逻辑：用最小 DOM 桩真跑一遍 ----

function createNode(tag) {
  const node = {
    tagName: String(tag).toUpperCase(),
    className: '',
    hidden: false,
    style: {},
    attrs: {},
    children: [],
    handlers: {},
    scrollCalls: [],
    _text: '',
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return this.attrs[k]; },
    addEventListener(type, fn) { (this.handlers[type] = this.handlers[type] || []).push(fn); },
    appendChild(child) { this.children.push(child); return child; },
    scrollIntoView(opts) { this.scrollCalls.push(opts || null); },
    remove() {},
    select() {},
  };
  // 真实 DOM 里写 textContent 会清空子节点；桩要复刻这个语义，
  // 否则重渲染（切分类）会越堆越多，测不出问题。
  Object.defineProperty(node, 'textContent', {
    get() { return this._text + this.children.map((c) => c.textContent).join(''); },
    set(v) { this._text = v == null ? '' : String(v); this.children.length = 0; },
  });
  node.querySelector = (sel) => findByTag(node, sel);
  return node;
}

/** 手风琴行：item.children[0] 是包 button 的 h3，item.children[1] 是 detail。 */
function toggleOf(item) { return findByTag(item, 'button'); }
function detailOf(item) { return item.children[1]; }

function findByTag(node, sel) {
  const want = sel.toUpperCase();
  for (const c of node.children) {
    if (c.tagName === want) return c;
    const hit = findByTag(c, sel);
    if (hit) return hit;
  }
  return null;
}

function allText(node) {
  return node._text + node.children.map(allText).join('');
}

/** 抠出 index.html 里的渲染段，在 Node 里用桩件执行（含模拟 history 栈与 popstate/hashchange 顺序）。 */
function loadRenderer({
  protocol = 'http:', hash = '', fetchImpl, inlineData = null,
  readyState = 'complete', exposeInline = true, copyTextImpl = null,
} = {}) {
  const start = html.indexOf(MARK);
  assert.ok(start > -1, `index.html 缺少渲染段标记 ${MARK}`);
  // 渲染段结束于它自己的 </script>；页面末尾还有内联数据块，
  // 不能用 lastIndexOf('</script>')，那会把数据块也吃进来。
  const source = html.slice(start + MARK.length, html.indexOf('</script>', start));
  const errorBox = createNode('div');
  errorBox.appendChild(createNode('p')); // 真实 DOM 里是 <p class="shelf-note">
  const nodes = {
    'skill-list': createNode('div'),
    'skill-filters': createNode('div'),
    'skill-empty': createNode('p'),
    'action-status': createNode('p'),
    'skill-load-error': errorBox,
  };
  const inlineNode = createNode('script');
  if (inlineData === null) {
    const real = /<script type="application\/json" id="skill-data">([\s\S]*?)<\/script>/.exec(html);
    assert.ok(real, 'index.html 应含内联技能数据 script 块');
    inlineNode._text = real[1].trim();
  } else {
    inlineNode._text = inlineData;
  }
  if (exposeInline) nodes['skill-data'] = inlineNode;
  nodes['skill-empty'].hidden = true;
  errorBox.hidden = true;
  const doc = {
    body: createNode('body'),
    readyState,
    _handlers: {},
    addEventListener(type, fn) { (doc._handlers[type] = doc._handlers[type] || []).push(fn); },
    getElementById: (id) => nodes[id] ?? null,
    createElement: createNode,
    createTextNode: (t) => { const n = createNode('#text'); n._text = String(t); return n; },
  };
  let currentHash = hash || '';
  const stack = [currentHash];
  let stackIndex = 0;
  const urlToHash = (url) => {
    const u = String(url);
    if (u.startsWith('#')) return u;
    const idx = u.indexOf('#');
    return idx === -1 ? '' : u.slice(idx);
  };
  const fireWin = (type) => { for (const fn of win._handlers[type] || []) fn({ type }); };
  const win = {
    isSecureContext: true,
    history: {
      get length() { return stack.length; },
      pushState(_s, _t, url) {
        stack.splice(stackIndex + 1);
        stack.push(String(url));
        stackIndex = stack.length - 1;
        currentHash = urlToHash(url);
      },
      replaceState(_s, _t, url) {
        stack[stackIndex] = String(url);
        currentHash = urlToHash(url);
      },
      back() {
        if (stackIndex <= 0) return;
        const prevHash = currentHash;
        stackIndex -= 1;
        currentHash = urlToHash(stack[stackIndex]);
        fireWin('popstate');
        if (currentHash !== prevHash) fireWin('hashchange');
      },
      forward() {
        if (stackIndex >= stack.length - 1) return;
        const prevHash = currentHash;
        stackIndex += 1;
        currentHash = urlToHash(stack[stackIndex]);
        fireWin('popstate');
        if (currentHash !== prevHash) fireWin('hashchange');
      },
    },
    _handlers: {},
    addEventListener(type, fn) { (win._handlers[type] = win._handlers[type] || []).push(fn); },
  };
  const loc = {
    protocol, pathname: '/index.html', search: '', href: protocol + '//example.test/index.html' + (hash || ''),
  };
  Object.defineProperty(loc, 'hash', {
    get: () => currentHash,
    set: (v) => { currentHash = v && !String(v).startsWith('#') ? '#' + v : (v || ''); },
  });
  const copyCalls = [];
  const copyStub = copyTextImpl || ((text, btn) => { copyCalls.push({ text, btn }); });
  const fetchStub = fetchImpl || (() => Promise.reject(new Error('fetch 未注入')));
  const render = new Function(
    'document', 'window', 'location', 'navigator', 'fetch', 'setTimeout', 'console', 'copyText',
    `${source}\nreturn window.__renderSkills;`,
  )(doc, win, loc, { clipboard: null }, fetchStub, () => {}, { error: () => {} }, copyStub);
  function fireDomReady() {
    for (const fn of doc._handlers.DOMContentLoaded || []) fn();
  }
  return { render, nodes, doc, win, loc, fireDomReady, copyCalls, fireWin, stack: () => stack.slice(), stackIndex: () => stackIndex };
}

test('file:// 下靠内联数据渲染，不发请求、不显示错误提示', () => {
  let called = 0;
  const { nodes } = loadRenderer({
    protocol: 'file:',
    fetchImpl: () => { called++; return Promise.resolve({ ok: true, json: async () => ({ count: 0, skills: [] }) }); },
  });
  assert.equal(called, 0, 'file:// 下有内联数据就不该走 fetch');
  assert.equal(nodes['skill-load-error'].hidden, true, '有内联数据时不该显示错误提示');
  assert.equal(nodes['skill-list'].hidden, false, '列表应可见');
  // 渲染条数对照内联数据自身的 count，不硬编码：新增 skill 不该弄红这条。
  const inlineCount = JSON.parse(nodes['skill-data']._text).count;
  assert.equal(nodes['skill-list'].children.length, inlineCount, '渲染条数应等于内联数据的 count');
});

test('内联数据为空时回落 fetch', async () => {
  let called = 0;
  const { nodes } = loadRenderer({
    protocol: 'http:',
    inlineData: '   ',
    fetchImpl: () => {
      called++;
      return Promise.resolve({ ok: true, json: async () => ({ count: 1, categories: [], skills: [{ name: 'x', version: '1.0.0', category: 'design', description: 'd', triggers: [], triggerSource: 'none', antiTriggers: [], references: [], url: 'u', installCmd: 'c' }] }) });
    },
  });
  await new Promise((r) => setImmediate(r));
  assert.equal(called, 1, '内联为空应回落到 fetch');
  assert.equal(nodes['skill-list'].children.length, 1);
});

test('内联 JSON 损坏时不崩、也不白屏，回落到 fetch', async () => {
  let called = 0;
  const { nodes } = loadRenderer({
    protocol: 'http:',
    inlineData: '{ 这不是 JSON',
    fetchImpl: () => {
      called++;
      return Promise.resolve({ ok: true, json: async () => ({ count: 0, categories: [], skills: [] }) });
    },
  });
  await new Promise((r) => setImmediate(r));
  assert.equal(called, 1, '损坏的内联数据应回落到 fetch');
  assert.equal(nodes['skill-load-error'].hidden, true, 'fetch 成功后不该报错');
});

test('真实 skills.json 全量渲染：条数、名称、链接都对得上', () => {
  const { render, nodes } = loadRenderer();
  render(data);
  assert.equal(nodes['skill-list'].children.length, data.skills.length);
  const text = allText(nodes['skill-list']);
  for (const s of data.skills) {
    assert.ok(text.includes(s.name), `列表缺 ${s.name}`);
    assert.ok(text.includes(s.installCmd), `缺 ${s.name} 的安装命令`);
  }
});

test('triggerSource=none（空触发词）不渲染触发词那一行', () => {
  const payload = {
    count: 1,
    categories: ['design'],
    skills: [{
      name: 'x', version: '1.0.0', category: 'design', keywords: [],
      description: '一句描述', triggers: [], triggerSource: 'none', antiTriggers: [],
      references: [], url: 'https://example.com/x', installCmd: 'mavis skill install https://example.com/x',
    }],
  };
  const { render, nodes } = loadRenderer();
  render(payload);
  const text = allText(nodes['skill-list']);
  assert.ok(text.includes('一句描述'));
  assert.equal(/触发词/.test(text), false, '空触发词不该留一个空标签');
  assert.equal(/不适用场景/.test(text), false, '空反触发不该留一个空标签');
  assert.equal(/refs/.test(text), false, '零 references 不该显示 0 refs');
});

test('triggerSource=readme 回落来的触发词照常渲染', () => {
  const payload = {
    count: 1,
    categories: ['design'],
    skills: [{
      name: 'x', version: '1.0.0', category: 'design', keywords: [],
      description: '描述', triggers: ['来自 README 的词'], triggerSource: 'readme',
      antiTriggers: [], references: [], url: 'https://example.com/x', installCmd: 'cmd',
    }],
  };
  const { render, nodes } = loadRenderer();
  render(payload);
  assert.ok(allText(nodes['skill-list']).includes('来自 README 的词'));
});

test('详情里相邻 references / 触发词之间有空格分隔，且不输出裸 Markdown 反引号', () => {
  const payload = {
    count: 1,
    categories: ['design'],
    skills: [{
      name: 'x', version: '1.0.0', category: 'design', keywords: [],
      description: 'd', triggers: ['甲', '乙'], triggerSource: 'skill-md',
      antiTriggers: [], references: ['a.md', 'b.md'],
      url: 'https://example.com/x', installCmd: 'cmd',
    }],
  };
  const { render, nodes } = loadRenderer();
  render(payload);
  const item = nodes['skill-list'].children[0];
  const text = allText(detailOf(item));
  assert.ok(text.includes('a.md b.md'), 'references 之间应有空格分隔');
  assert.ok(text.includes('甲 乙'), '触发词之间应有空格分隔');
  assert.equal(text.includes('`'), false, '网页正文不应出现字面 Markdown 反引号');
  // references 链接所在 dd 必须挂 ref-list class，胶囊样式才生效
  const ddList = [];
  (function walk(n) { if (n.tagName === 'DD') ddList.push(n); n.children.forEach(walk); })(detailOf(item));
  assert.ok(ddList.some((dd) => dd.className === 'ref-list'), 'references 的 dd 应带 ref-list class');
});

test('带残缺引号的 antiTriggers 按纯文本渲染，不会打断 DOM', () => {
  // 合成 fixture：解析器已修复（按最后一个箭头切），正常不再产出这种残句；
  // 这里保留是为了验证渲染层对任意畸形字符串的兜底，不是期望的解析输出。
  const payload = {
    count: 1,
    categories: ['design'],
    skills: [{
      name: 'x', version: '1.0.0', category: 'design', keywords: [],
      description: '描述', triggers: [], triggerSource: 'none',
      antiTriggers: ['通用前端开发或任意 UI 设计（不是"仓库'],
      references: [], url: 'https://example.com/x', installCmd: 'cmd',
    }],
  };
  const { render, nodes } = loadRenderer();
  render(payload);
  assert.ok(allText(nodes['skill-list']).includes('通用前端开发或任意 UI 设计（不是"仓库'),
    '残缺引号的条目应原样显示');
});

test('描述里的 HTML 片段只当文本，不生成元素', () => {
  const payload = {
    count: 1,
    categories: ['design'],
    skills: [{
      name: 'x', version: '1.0.0', category: 'design', keywords: [],
      description: '<img src=x onerror=alert(1)>', triggers: [], triggerSource: 'none',
      antiTriggers: [], references: [], url: 'https://example.com/x', installCmd: 'cmd',
    }],
  };
  const { render, nodes } = loadRenderer();
  render(payload);
  assert.ok(allText(nodes['skill-list']).includes('<img src=x onerror=alert(1)>'));
  assert.equal(findByTag(nodes['skill-list'], 'img'), null, '不该凭空长出 img 元素');
});

test('分类筛选：中文标签带计数，条数、aria-pressed 与过滤结果联动', () => {
  const { render, nodes } = loadRenderer();
  render(data);
  const chips = nodes['skill-filters'].children;
  assert.equal(chips.length, data.categories.length + 1, '应有「全部」+ 每个分类');
  assert.equal(chips[0].textContent, '全部 ' + data.skills.length);
  assert.equal(chips[0].getAttribute('aria-pressed'), 'true');
  const designCount = data.skills.filter((s) => s.category === 'design').length;
  const design = chips.find((c) => c.getAttribute('data-category') === 'design');
  assert.equal(design.textContent, '设计 ' + designCount, '已知分类显示中文名与计数');
  const docChip = chips.find((c) => c.getAttribute('data-category') === 'documentation');
  assert.equal(docChip.textContent, '文档 ' + data.skills.filter((s) => s.category === 'documentation').length);
  const prodChip = chips.find((c) => c.getAttribute('data-category') === 'productivity');
  assert.equal(prodChip.textContent, '效率 ' + data.skills.filter((s) => s.category === 'productivity').length);
  design.handlers.click[0]();
  assert.equal(nodes['skill-list'].children.length, designCount, '筛选后应只留该分类');
  // chips 原地更新 aria-pressed，不重建：被聚焦的节点必须保留，否则键盘焦点掉回 body
  const designAgain = nodes['skill-filters'].children.find((c) => c.getAttribute('data-category') === 'design');
  assert.equal(designAgain, design, '筛选不应重建 chip 节点（会丢键盘焦点）');
  assert.equal(designAgain.getAttribute('aria-pressed'), 'true');
  assert.equal(nodes['skill-filters'].children[0].getAttribute('aria-pressed'), 'false');
  nodes['skill-filters'].children[0].handlers.click[0]();
  assert.equal(nodes['skill-list'].children.length, data.skills.length, '切回「全部」应复原');
});

test('分类筛选：未知分类 slug 回退显示原名；原生 button 保留键盘语义', () => {
  const custom = {
    count: 1, categories: ['devops'],
    skills: [{ ...data.skills[0], category: 'devops' }],
  };
  const { render, nodes } = loadRenderer();
  render(custom);
  const chip = nodes['skill-filters'].children.find((c) => c.getAttribute('data-category') === 'devops');
  assert.equal(chip.textContent, 'devops 1', '未知分类回退显示原始 category');
  assert.equal(chip.tagName, 'BUTTON');
  assert.equal(chip.type, 'button');
  assert.equal(chip.getAttribute('role'), undefined, '原生按钮不需要再模拟 role');
  assert.equal(chip.getAttribute('tabindex'), undefined, '原生按钮默认可聚焦');
  chip.handlers.click[0]();
  assert.equal(nodes['skill-list'].children.length, 1, '筛选 devops 应只留这 1 条');
  assert.equal(nodes['skill-filters'].children[0].textContent, '全部 1');
});

test('深链：location.hash 命中 skill 时自动展开详情并标记 aria-expanded', () => {
  const { render, nodes } = loadRenderer({ hash: '#readme-craft' });
  render(data);
  const items = nodes['skill-list'].children;
  const target = items.find((it) => toggleOf(it).getAttribute('data-name') === 'readme-craft');
  assert.ok(target, '应找到 readme-craft 行');
  assert.equal(detailOf(target).hidden, false, '深链命中的详情应展开');
  assert.equal(toggleOf(target).getAttribute('aria-expanded'), 'true');
  const other = items.find((it) => toggleOf(it).getAttribute('data-name') !== 'readme-craft');
  assert.equal(detailOf(other).hidden, true, '未命中的详情保持收起');
});

test('畸形 hash 不抛 URIError，列表仍正常渲染', () => {
  const { render, nodes } = loadRenderer({ hash: '#%' });
  assert.doesNotThrow(() => render(data));
  assert.equal(nodes['skill-list'].children.length, data.skills.length);
  assert.ok(nodes['skill-list'].children.every((item) => detailOf(item).hidden));
});

test('skill 名与 Object 原型键重名时仍能正常渲染和展开', () => {
  const custom = {
    ...data,
    count: 1,
    categories: ['design'],
    skills: [{ ...data.skills[0], name: 'constructor' }],
  };
  const { render, nodes } = loadRenderer();
  assert.doesNotThrow(() => render(custom));
  const toggle = toggleOf(nodes['skill-list'].children[0]);
  assert.doesNotThrow(() => toggle.handlers.click[0]());
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
});

test('深链 hash 命中 Object 原型键名（#constructor 等）时不抛异常、不显示加载失败', () => {
  for (const hash of ['#constructor', '#toString', '#valueOf', '#hasOwnProperty']) {
    const { render, nodes } = loadRenderer({ hash });
    assert.doesNotThrow(() => render(data), 'hash ' + hash + ' 不应抛异常');
    assert.equal(nodes['skill-list'].hidden, false, 'hash ' + hash + ' 下列表不应被隐藏');
    assert.equal(nodes['skill-load-error'].hidden, true, 'hash ' + hash + ' 下不该显示加载失败');
    assert.equal(nodes['skill-list'].children.length, data.skills.length);
  }
});

test('外部技能数据缺 skills 数组时明确报错', () => {
  const { render } = loadRenderer();
  assert.throws(() => render({ count: 0, categories: [] }), /skills/);
});

test('手风琴无障碍：h3 包 button、aria-labelledby 指向技能名、不用 aria-label 覆盖描述', () => {
  const { render, nodes } = loadRenderer();
  render(data);
  const item = nodes['skill-list'].children[0];
  assert.equal(item.children[0].tagName, 'H3', 'button 外层应由 h3 包裹');
  const toggle = toggleOf(item);
  const detail = detailOf(item);
  assert.equal(toggle.getAttribute('aria-label'), undefined, '不要用 aria-label 覆盖按钮内容');
  const labelledBy = toggle.getAttribute('aria-labelledby');
  assert.ok(labelledBy, '应有 aria-labelledby');
  const nameNodes = [];
  (function walk(n) { if (n.id === labelledBy) nameNodes.push(n); n.children.forEach(walk); })(toggle);
  assert.equal(nameNodes.length, 1, 'aria-labelledby 应指向按钮内唯一的技能名节点');
  assert.equal(nameNodes[0].textContent, data.skills[0].name);
  assert.equal(toggle.getAttribute('aria-controls'), detail.id);

  const stateLabel = () => {
    const found = [];
    (function walk(n) { if (n.className === 'toggle-label') found.push(n.textContent); n.children.forEach(walk); })(toggle);
    return found[0];
  };
  assert.equal(detail.hidden, true);
  assert.equal(stateLabel(), '详情');
  toggle.handlers.click[0]();
  assert.equal(detail.hidden, false);
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(stateLabel(), '收起');
  toggle.handlers.click[0]();
  assert.equal(detail.hidden, true);
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(stateLabel(), '详情');
});

test('深链：展开用 pushState 写 hash（产生历史记录），收起用 replaceState 清 hash', () => {
  const { render, nodes, loc, win } = loadRenderer();
  render(data);
  const target = nodes['skill-list'].children.find(
    (it) => toggleOf(it).getAttribute('data-name') === 'readme-craft');
  const t = toggleOf(target);
  const lenBefore = win.history.length;
  t.handlers.click[0](); // 展开
  assert.equal(loc.hash, '#readme-craft', '展开应写入 hash');
  assert.equal(win.history.length, lenBefore + 1, '展开应 push 新历史项');
  t.handlers.click[0](); // 收起
  assert.equal(loc.hash, '', '收起应清除 hash');
  assert.equal(win.history.length, lenBefore + 1, '收起不应再额外压栈');
});

test('渲染段不使用 innerHTML / document.write', () => {
  // 先剥注释：段内注释会解释「为什么不用 innerHTML」，不该把自己判成违规
  const source = html.slice(html.indexOf(MARK), html.lastIndexOf('</script>'))
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');
  assert.equal(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/.test(source), false,
    '一律走 textContent，顺带防 XSS 与引号问题');
});

test('skills.json 缺字段时页面不崩（数组类字段兜底）', () => {
  const payload = { count: 1, skills: [{ name: 'y', version: '0.1.0', description: 'd', url: 'u', installCmd: 'c' }] };
  const { render, nodes } = loadRenderer();
  render(payload);
  assert.ok(allText(nodes['skill-list']).includes('y'));
});

test('skill-toggle 按钮里不嵌套块级元素（button 只允许短语内容）', () => {
  const BLOCK = new Set(['DIV', 'P', 'UL', 'OL', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
    'SECTION', 'ARTICLE', 'TABLE', 'DL', 'DT', 'DD', 'PRE', 'BLOCKQUOTE', 'FIGURE']);
  const collect = (node, out = []) => { out.push(node.tagName); node.children.forEach((c) => collect(c, out)); return out; };
  const { render, nodes } = loadRenderer();
  render(data);
  assert.ok(nodes['skill-list'].children.length > 0, '列表应有内容');
  for (const item of nodes['skill-list'].children) {
    assert.equal(item.children[0].tagName, 'H3', '按钮应由 h3 包裹');
    const toggle = toggleOf(item);
    assert.equal(toggle.tagName, 'BUTTON');
    const bad = collect(toggle).filter((t) => BLOCK.has(t));
    assert.deepEqual(bad, [], '按钮里出现块级元素：' + bad.join(','));
  }
});

test('根元素声明 color-scheme: dark，原生滚动条与控件跟随深色', () => {
  assert.ok(/:root\s*\{[^}]*color-scheme:\s*dark/.test(html), ':root 应声明 color-scheme: dark');
});

test('主脚本在 reveal 初始化前失败时，.reveal 有定时兜底，不会整页空白', () => {
  assert.ok(/window\.__revealFailsafe\s*=\s*setTimeout/.test(html), 'head 应有 reveal 兜底定时器');
  assert.ok(/clearTimeout\(window\.__revealFailsafe\)/.test(html), 'reveal 初始化后应清掉兜底定时器');
});

test('高容器货架 .shelf 不带 reveal（避免 threshold 超视口比例后永不触发的隐形陷阱）', () => {
  assert.ok(!html.includes('class="shelf reveal"'), '.shelf 不应挂 reveal');
});

// ---- 本轮审查发现的交互回归：滚动目标、前进后退、筛选 hash、内容去重、复制竞态 ----

test('深链滚动目标为整行 item（block:start + instant），不再把详情正文滚到中央露出无标题内容', () => {
  const { render, nodes } = loadRenderer({ hash: '#readme-banner' });
  render(data);
  const target = nodes['skill-list'].children.find((it) => it.getAttribute('data-skill') === 'readme-banner');
  assert.equal(target.scrollCalls.length, 1, '深链命中后整行应滚动一次');
  assert.equal(target.scrollCalls[0].block, 'start');
  assert.equal(target.scrollCalls[0].behavior, 'instant');
  assert.equal(detailOf(target).scrollCalls.length, 0, '不应滚动 detail 节点');
});

test('浏览器后退/前进在展开详情间正确切换并收起上一项（hashchange + popstate 去重不重复滚动）', () => {
  const { render, nodes, win, loc } = loadRenderer();
  render(data);
  const a = nodes['skill-list'].children.find((it) => it.getAttribute('data-skill') === 'readme-craft');
  const b = nodes['skill-list'].children.find((it) => it.getAttribute('data-skill') === 'changelog-craft');

  toggleOf(a).handlers.click[0]();
  toggleOf(b).handlers.click[0]();
  assert.equal(loc.hash, '#changelog-craft');
  assert.equal(detailOf(b).hidden, false);

  win.history.back();
  assert.equal(loc.hash, '#readme-craft', '后退应回到上一个展开项 hash');
  assert.equal(detailOf(a).hidden, false, '后退后 readme-craft 应展开');
  assert.equal(detailOf(b).hidden, true, '后退后 changelog-craft 应收起');

  win.history.back();
  assert.equal(loc.hash, '', '再后退一次应回到空 hash');
  assert.equal(detailOf(a).hidden, true, '空 hash 时由 hash 展开项应收起');

  win.history.forward();
  assert.equal(loc.hash, '#readme-craft');
  assert.equal(detailOf(a).hidden, false, '前进应重新展开对应项');
  // 两次跨 hash 的穿梭各只滚一次（popstate 与 hashchange 若没去重会变成 4 次）；滚到空 hash 不强制跳动
  assert.equal(a.scrollCalls.length, 2, '两次跨 hash 后退/前进各滚一次（去重生效）');
  assert.equal(b.scrollCalls.length, 0, '手动点击展开不触发页面跳动');
});

test('切分类滤掉深链项时清 hash、不复活展开；保留仍可见项的展开状态', () => {
  const { render, nodes, loc } = loadRenderer({ hash: '#readme-banner' });
  render(data); // readme-banner 属 design
  const banner = nodes['skill-list'].children.find((it) => it.getAttribute('data-skill') === 'readme-banner');
  assert.equal(detailOf(banner).hidden, false);

  // 先展开 design 里的 readme-banner，再切到 documentation
  const docChip = nodes['skill-filters'].children.find((c) => c.getAttribute('data-category') === 'documentation');
  docChip.handlers.click[0]();
  assert.equal(loc.hash, '', '当前深链项不在筛选结果里时应清掉 hash');
  const namesAfterFilter = nodes['skill-list'].children.map((it) => it.getAttribute('data-skill'));
  assert.ok(!namesAfterFilter.includes('readme-banner'));

  // 切回「全部」，readme-banner 不应因残留 hash 又自动弹开
  nodes['skill-filters'].children[0].handlers.click[0]();
  const bannerAgain = nodes['skill-list'].children.find((it) => it.getAttribute('data-skill') === 'readme-banner');
  assert.equal(detailOf(bannerAgain).hidden, true, '切回全部时不应复活旧的 hash 展开');

  // 手动展开某项后切到包含它的分类，展开状态保留（不被 render 重建冲掉）
  const craft = nodes['skill-list'].children.find((it) => it.getAttribute('data-skill') === 'readme-craft');
  toggleOf(craft).handlers.click[0]();
  assert.equal(detailOf(craft).hidden, false);
  nodes['skill-filters'].children.find((c) => c.getAttribute('data-category') === 'documentation').handlers.click[0]();
  const craftFiltered = nodes['skill-list'].children.find((it) => it.getAttribute('data-skill') === 'readme-craft');
  assert.equal(detailOf(craftFiltered).hidden, false, '筛选后仍可见的已展开项应保持展开');
});

test('详情不再逐字复读行内 description，触发词 chip 点击触发 copyText', () => {
  const { render, nodes, copyCalls } = loadRenderer();
  render(data);
  const item = nodes['skill-list'].children[0];
  const s = data.skills.find((x) => x.name === item.getAttribute('data-skill'));
  const detailText = allText(detailOf(item));
  assert.ok(!detailText.includes(s.description), '详情里不应把行内摘要再打印一遍');
  assert.ok(allText(item).includes(s.description), '行内仍保留摘要');

  const chips = [];
  (function walk(n) { if (n.tagName === 'BUTTON' && n.className === 'trigger-chip') chips.push(n); n.children.forEach(walk); })(detailOf(item));
  assert.ok(chips.length > 0, '应渲染触发词 chip 按钮');
  assert.equal(chips[0].textContent, s.triggers[0]);
  assert.equal(chips[0].type, 'button');
  chips[0].handlers.click[0]();
  assert.deepEqual(copyCalls.map((c) => c.text), [s.triggers[0]], '点击触发词 chip 应复制该触发词原文');
});

/** 用假时钟抠出真实 copyText 函数执行。 */
function loadCopyText({ execOk = true, clipboardOk = true } = {}) {
  const begin = '/* ---- copy helper ---- */';
  const end = '/* ---- copy delegation ---- */';
  const a = html.indexOf(begin), b = html.indexOf(end);
  assert.ok(a > -1 && b > a, 'copy helper 锚点注释必须存在');
  const code = html.slice(a + begin.length, b);

  const timers = [];
  const fakeSetTimeout = (fn, ms) => { timers.push({ fn, at: ms, cleared: false }); return timers.length - 1; };
  const fakeClearTimeout = (id) => { if (timers[id]) timers[id].cleared = true; };
  const statusNode = createNode('p');
  const body = createNode('body');
  body.appendChild = (n) => { body.children.push(n); return n; };
  const doc = {
    activeElement: null,
    getElementById: (id) => (id === 'action-status' ? statusNode : null),
    createElement: createNode,
    body,
    execCommand: () => execOk,
  };
  const navigator = {
    clipboard: clipboardOk ? { writeText: () => Promise.resolve() } : null,
  };
  const copyText = new Function(
    'document', 'navigator', 'window', 'setTimeout', 'clearTimeout',
    code + '\nreturn copyText;',
  )(doc, navigator, { isSecureContext: true }, fakeSetTimeout, fakeClearTimeout);

  function tick(ms) {
    // 推进到指定毫秒：只触发到期且未取消的 timer
    let now = 0;
    const due = timers.filter((t) => !t.cleared && t.at <= ms).sort((x, y) => x.at - y.at);
    for (const t of due) { t.cleared = true; t.fn(); }
    now = ms;
    return now;
  }
  return { copyText, tick, timers };
}

test('copyText 连点两次（间隔 0.6s）不会把按钮永久卡在「已复制」', async () => {
  const { copyText, tick } = loadCopyText();
  const btn = createNode('button');
  btn.textContent = '复制';
  copyText('hello', btn);
  await Promise.resolve(); // 等 clipboard.then(done(true))
  assert.equal(btn.textContent, '已复制');
  await new Promise((r) => { const real = globalThis.setTimeout; real(r, 5); });

  // 手动推进时钟到 600ms：点第二次
  tick(600);
  copyText('hello', btn);
  await Promise.resolve();
  assert.equal(btn.textContent, '已复制');

  // 推进到 2700ms（超过第一次与第二次各自的 1500ms）
  tick(2700);
  assert.equal(btn.textContent, '复制', '两次点击完成后按钮应恢复原始文案「复制」');
});

test('copyText 真实失败时如实显示「复制失败」并恢复原文案', async () => {
  const { copyText, tick } = loadCopyText({ execOk: false, clipboardOk: false });
  const btn = createNode('button');
  btn.textContent = '复制';
  copyText('hello', btn);
  assert.equal(btn.textContent, '复制失败', '失败不谎报成功');
  tick(1600);
  assert.equal(btn.textContent, '复制', '1.5s 后恢复原文案');
});
