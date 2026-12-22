// 테스트는 모의 요청만 사용한다. 실제 환경 변수나 public/week.js를 읽지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { refresh } from './sync.mjs';
import { fetchWeek, snapshot, QUESTION_SLUGS } from './genrank.mjs';

const key = ['grk', 'offline-test'].join('_');
const slug = 'creative-videoediting-best-general-2';
const entity = (name, rank, slug) => ({ name, rank, slug, role: 'answer' });
function fixture(week = '2026-12-20') {
  return {
    question: { slug, status: 'active', region_id: null },
    week_start: week, meta: { language: 'ko' },
    models: ['ChatGPT', 'Gemini', 'Claude', '기타'].map(name => ({ name, model_id: name })),
    responses: [
      { model_id: 'Claude', status: 'empty' },
      { model_id: '기타', status: 'failed' },
      { model_id: 'Gemini', status: 'ok', entities: [entity('다른 앱', 1)] },
      { model_id: 'ChatGPT', status: 'ok', response_text: 'private', citations: [{ url: 'private' }],
        entities: [entity('브루 (Vrew)', 1), entity('Microsoft Clipchamp', 4), entity('캡윙', 2)] },
    ].map(row => ({ ...row, week_start: week })),
  };
}
const reply = (data, change) => async url => {
  const copy = structuredClone(data);
  copy.question.slug = new URL(url).pathname.split('/').at(-2);
  if (change) change(copy);
  return new Response(JSON.stringify(copy));
};
async function setup(t) {
  const dir = await mkdtemp(join(dirname(fileURLToPath(import.meta.url)), '.test-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const path = join(dir, 'week.js');
  return {
    path, read: () => readFile(path, 'utf8'),
    run: (options = {}) => refresh({ path, key, request: reply(fixture()), ...options }),
  };
}

test('모델 순서대로 성공한 응답만 공개하고 다섯 도구 이외의 정보는 제외한다', () => {
  assert.deepEqual(snapshot(fixture(), slug), {
    week: '2026-12-20',
    models: [
      { name: 'ChatGPT', ranks: { vrew: 1, clipchamp: 4, kapwing: 2, shotcut: null, resolve: null } },
      { name: 'Gemini', ranks: { vrew: null, clipchamp: null, kapwing: null, shotcut: null, resolve: null } },
    ],
  });
  const data = fixture();
  data.responses[3].entities = [entity('별칭', 5, 'vrew'), entity('클립챔프', 3), entity('Kapwing', 1), entity('Vrew', 2), entity('샷컷', 4), entity('다빈치 리졸브', 7)];
  assert.deepEqual(snapshot(data, slug).models[0].ranks, { vrew: 2, clipchamp: 3, kapwing: 1, shotcut: 4, resolve: 7 });
});

test('주차, 질문, 언어, 상태, 매칭, 순위, 표시 이름을 검증한다', () => {
  for (const change of [
    d => d.week_start = '2026-12-21', d => d.question.slug = 'wrong', d => d.question.status = 'retired',
    d => d.meta.language = 'ja', d => d.partial = ['models'], d => d.responses.pop(),
    d => d.responses[0].status = 'unknown', d => d.responses[0].week_start = '2026-12-13',
    d => d.responses[1].model_id = 'Claude', d => d.models[1].model_id = 'missing',
    d => d.responses.forEach(row => row.status = 'failed'), d => d.responses[3].entities[0].rank = 0,
    d => d.models[0].name = key, d => d.models[0].name = '</script>', d => d.models[0].name = 'private@example.org',
  ]) {
    const data = fixture();
    change(data);
    assert.throws(() => snapshot(data, slug));
  }
});

test('다빈치 리졸브 일반판 및 무료판만 집계하고 유료 제품은 제외한다', () => {
  const data = fixture();
  data.responses[3].entities = [
    entity('다빈치 리졸브 스튜디오', 1, 'davinci-resolve'),
    entity('DaVinci Resolve', 2, 'davinci-resolve-studio'),
    entity('DaVinci Resolve Pro', 3, 'davinci-resolve'),
    entity('DaVinci Resolve Studio', 4),
    entity('Shotcut', 5),
  ];
  const getRanks = () => snapshot(data, slug).models[0].ranks;
  assert.equal(getRanks().resolve, null);
  assert.equal(getRanks().shotcut, 5);
  data.responses[3].entities.push(entity('DaVinci Resolve Free', 6));
  assert.equal(getRanks().resolve, 6);
  data.responses[3].entities.push(entity('다빈치 리졸브 (DaVinci Resolve)', 4));
  assert.equal(getRanks().resolve, 4);
});

test('네 한국어 질문만 인증 GET으로 조회하고 응답 원문, 키, 인용 링크는 반환하지 않는다', async () => {
  const urls = [];
  const expected = {
    captions: 'creative-videoediting-best-general-2',
    value: 'video-editing-software-offers-value-money-ko',
    beginner: 'video-editing-software-beginners-ko',
    light: 'creative-videoediting-best-general-3',
  };
  assert.deepEqual(QUESTION_SLUGS, expected);
  const data = fixture();
  data.responses[3].response_text = key;
  const result = await fetchWeek({ key, request: (url, options) => {
    urls.push(url);
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.ok(options.headers.Authorization === `Bearer ${key}`);
    return reply(data)(url);
  } });
  assert.deepEqual(urls, Object.values(expected).map(id => `https://www.genrank.com/api/v2/questions/${id}/results?language=ko`));
  const { week, models } = snapshot(data, slug);
  const questions = Object.fromEntries(Object.entries(expected).map(([id, slug]) => [id, { slug, models }]));
  assert.deepEqual(result, { week, source: 'api', questions });
  assert.ok(!JSON.stringify(result).includes(key));
  assert.ok(!JSON.stringify(result).includes('private'));
});

test('같은 주 공개본은 자동 변환하고 API 데이터는 강제 갱신으로도 과거 주차로 되돌리지 않는다', async t => {
  const { path, read, run } = await setup(t);
  assert.equal(await run(), true);
  const original = await read();
  const expected = await fetchWeek({ key, request: reply(fixture()) });
  assert.equal(original, `window.GEN_WEEK = ${JSON.stringify(expected)};\n`);
  await writeFile(path, original.replace('"api"', '"public"'));
  assert.equal(await run(), true);
  assert.equal(await read(), original);
  const update = fixture();
  update.responses[3].entities = [];
  assert.equal(await run({ request: reply(update) }), false);
  assert.equal(await read(), original);
  assert.equal(await run({ request: reply(update), force: true }), true);
  assert.notEqual(await read(), original);
  assert.equal(await run({ request: reply(fixture('2026-12-27')) }), true);
  assert.equal(await run({ force: true }), false);
  assert.match(await read(), /2026-12-27/);
  assert.deepEqual(await readdir(dirname(path)), ['week.js']);
});

test('인증, 캐시, HTTP, JSON, 네트워크 오류 시 비밀을 숨기고 기존 파일을 유지한다', async t => {
  const { path, read, run } = await setup(t);
  await run();
  const original = await read();
  for (const options of [
    { key: '' }, { request: async () => new Response(key, { status: 429 }) },
    { request: async () => new Response(JSON.stringify(fixture()), { headers: { 'X-GenRank-Stale': 'yes' } }) },
    { request: async () => new Response(key) }, { request: async () => { throw new Error(key); } },
    { request: reply({ ...fixture(), partial: true }) },
  ]) {
    await assert.rejects(run({ ...options, force: true }), error => !error.message.includes(key));
    assert.equal(await read(), original);
  }
  await writeFile(path, 'broken');
  await assert.rejects(run({ force: true }));
  assert.equal(await read(), 'broken');
});

test('마지막 질문에서 누락, 주차 불일치, 출처 오류가 발생해도 전체 기존 파일을 보존한다', async t => {
  const { path, read, run } = await setup(t);
  await run();
  const original = await read();
  for (const change of [
    d => d.partial = true,
    d => d.meta.partial = ['models'],
    d => d.question.slug = slug,
    d => d.responses.pop(),
    d => d.models[0].name = key,
    d => Object.assign(d, fixture('2026-12-13'), { question: d.question }),
  ]) {
    const request = reply(fixture('2026-12-27'), d => {
      if (d.question.slug === QUESTION_SLUGS.light) change(d);
    });
    await assert.rejects(run({ request }), err => !err.message.includes(key));
    assert.equal(await read(), original);
    assert.deepEqual(await readdir(dirname(path)), ['week.js']);
  }
});
