// 场景题的数据契约：场景必须真有组合块、关联深链必须存在。
// 这些错误不会让页面白屏，只会让「点了没反应」——正是数据驱动最容易漏的地方。
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { scenarioQuestions } = await import('../../src/web/frontend/pages/musicqna/questions/scenarios.ts');
const { fifthsScenario } = await import('../../src/web/frontend/pages/musicqna/questions/scenario-fifths.ts');
const { QUESTIONS, findQuestion } = await import('../../src/web/frontend/pages/musicqna/questions/registry.ts');

/** 所有场景题（三个源文件合起来）：新建场景只要登记进 registry 就自动被这些契约覆盖。 */
const allScenarios = QUESTIONS.filter((q) => q.visual === 'scenario');

test('场景题都在注册表里，且 visual / tags / blocks 合法', () => {
  assert.ok(scenarioQuestions.length >= 1);
  assert.ok(allScenarios.length >= 4, `场景题应至少有 4 道，现有 ${allScenarios.length}`);
  for (const q of allScenarios) {
    assert.ok(findQuestion(q.slug), `场景题 ${q.slug} 没有登记进 QUESTIONS`);
    assert.equal(q.visual, 'scenario');
    assert.ok(q.tags.includes('场景'), `${q.slug} 必须带「场景」标签`);
    assert.ok(q.steps.length === 0, `${q.slug} 走块组合，不应再写 steps`);
    assert.ok((q.scenario?.blocks.length ?? 0) >= 4, `${q.slug} 至少要串 4 个块`);
  }
});

test('五度圈场景：先拆概念，再上 fifths / semitones 两个舞台，最后落到「为什么是五度」', () => {
  assert.equal(fifthsScenario.length, 1);
  const q = findQuestion('scenario-fifths');
  assert.ok(q);
  const kinds = q.scenario.blocks.map((b) => b.kind);
  assert.deepEqual(kinds, ['prose', 'fifths', 'semitones', 'prose', 'prose', 'links']);
  const titles = q.scenario.blocks.map((b) => b.title);
  assert.equal(new Set(titles).size, titles.length, '块标题必须唯一，顶部索引与锚点都靠它');
});


test('调号场景覆盖：概念 → 15 个调号 → 谱号 → 线间 → 识别小测', () => {
  const q = findQuestion('scenario-key-chain');
  assert.ok(q);
  const kinds = q.scenario.blocks.map((b) => b.kind);
  for (const kind of ['prose', 'keySig', 'clef', 'staffRead', 'keyQuiz', 'links']) {
    assert.ok(kinds.includes(kind), `缺少 ${kind} 块`);
  }
  const titles = q.scenario.blocks.map((b) => b.title);
  assert.equal(new Set(titles).size, titles.length, '块标题必须唯一，顶部索引与锚点都靠它');
});

test('场景里的关联深链全部指向存在的题目', () => {
  for (const q of allScenarios) {
    for (const block of q.scenario.blocks) {
      if (block.kind === 'links') {
        for (const item of block.items) {
          assert.ok(findQuestion(item.slug), `${q.slug} 关联了不存在的 slug: ${item.slug}`);
        }
      }
      if (block.kind === 'roll' || block.kind === 'compare') {
        const target = findQuestion(block.slug);
        assert.ok(target, `${q.slug} 引用了不存在的单题 ${block.slug}`);
        if (block.kind === 'compare') assert.ok(target.compare, `${block.slug} 没有 compare 数据`);
        if (block.kind === 'roll') assert.ok(target.steps.length > 0, `${block.slug} 没有可画的步骤`);
      }
    }
  }
  // 单题也仍然在，不允许为了「压缩」删掉深链
  assert.ok(QUESTIONS.find((q) => q.slug === 'key-signature-atlas'));
  assert.ok(QUESTIONS.find((q) => q.slug === 'staff-key-signature'));
});

test('和弦场景用内置 roll / compare 块引用现成单题，不复制数据', () => {
  const chord = findQuestion('scenario-chord-stack');
  assert.ok(chord);
  const kinds = chord.scenario.blocks.map((b) => b.kind);
  assert.ok(kinds.includes('compare'));
  assert.ok(kinds.includes('roll'));
  assert.ok(kinds.includes('prose'));
  assert.ok(kinds.includes('links'));
});

test('被场景吸收的单题：scenarioOf 指向存在的场景，默认列表只留折叠区', () => {
  const scenarioSlugs = new Set(QUESTIONS.filter((q) => q.visual === 'scenario').map((q) => q.slug));
  const absorbed = QUESTIONS.filter((q) => q.scenarioOf);
  assert.ok(absorbed.length >= 10, '两个场景应吸收至少 10 道相关单题');
  for (const q of absorbed) {
    assert.ok(scenarioSlugs.has(q.scenarioOf), `${q.slug} 的 scenarioOf 指向不存在的场景 ${q.scenarioOf}`);
  }
  const slugs = absorbed.map((q) => q.slug);
  for (const slug of [
    'key-signature-atlas',
    'key-signature-apply',
    'staff-clefs',
    'staff-key-signature',
    'fifth-circle',
    'staff-lines-and-spaces',
    'c-major-triad',
    'chord-inversions',
    'major-vs-minor-chord',
    'triad-vs-seventh',
    'sus-vs-major',
  ]) {
    assert.ok(slugs.includes(slug), `应把 ${slug} 收进场景内单题`);
  }
});

test('调号作用题：E♭ 大调三个降号 + B♮ 临时还原，直接连到五线谱舞台', () => {
  const q = findQuestion('key-signature-apply');
  assert.ok(q);
  assert.equal(q.visual, 'staff');
  assert.deepEqual(q.staff.keySig, { type: 'flat', count: 3 });
  assert.ok(q.steps.length >= 6);
  assert.ok(q.steps.some((step) => step.accidental === '♮'), '需要一个临时还原号步骤');
  assert.ok(q.steps.some((step) => step.notes.some((n) => n.midi === 70 && n.staffStep === 4)), 'B♭ 写在 B 线上');
});