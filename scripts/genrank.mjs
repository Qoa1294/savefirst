// Node.js 및 Cloudflare Workers 공용. 브라우저에서 직접 호출하지 않는다.
// https://www.genrank.com/data/api 에서 주차 생략 시 가장 최근에 완료된 주차가 반환된다.
export const QUESTION_SLUGS = Object.freeze({
  captions: 'creative-videoediting-best-general-2',
  value: 'video-editing-software-offers-value-money-ko',
  beginner: 'video-editing-software-beginners-ko',
  light: 'creative-videoediting-best-general-3',
});

const aliases = {
  vrew: ['vrew', '브루', '브루vrew', 'vrew브루'],
  clipchamp: ['clipchamp', '클립챔프', '클립챔', '클립챔프clipchamp', 'clipchamp클립챔프'],
  kapwing: ['kapwing', '캡윙', '카프윙', '캡윙kapwing', 'kapwing캡윙'],
  shotcut: ['shotcut', '샷컷', '숏컷', '샷컷shotcut', 'shotcut샷컷'],
};

export class SyncError extends Error {}
function check(valid, message = '응답 형식 또는 데이터 완전성을 확인하세요.') {
  if (!valid) throw new SyncError(message);
}

export function sunday(value) {
  check(typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value));
  const date = new Date(value);
  check(date.getUTCDay() === 0 && date.toISOString().slice(0, 10) === value);
  return value;
}

function clean(label) {
  if (typeof label !== 'string') return '';
  return label.normalize('NFKC').toLowerCase().replace(/[\s_.()-]/g, '')
    .replace(/^(?:microsoft|마이크로소프트|ms)(?=clipchamp|클립챔)/, '');
}

function matchTool(key) {
  // 제품군 또는 무료판만 인정한다. Studio 및 다른 제품 변형은 별개다.
  if (/^(?:blackmagicdesign|블랙매직디자인)?(?:davinciresolve|다빈치리졸브){1,2}(?:free|무료|무료판|무료버전)?$/.test(key)) return 'resolve';
  return Object.keys(aliases).find(tool => aliases[tool].includes(key));
}

function ranksFor(entities) {
  check(Array.isArray(entities));
  const ranks = { kapwing: null, clipchamp: null, vrew: null, shotcut: null, resolve: null };
  for (const entity of entities) {
    check(entity?.role === 'answer' && Number.isSafeInteger(entity.rank) && entity.rank > 0);
    check(typeof entity.name === 'string' && entity.name.trim());
    const slug = clean(entity.slug);
    const name = clean(entity.name);
    const bySlug = matchTool(slug);
    const byName = matchTool(name);
    check(!bySlug || !byName || bySlug === byName);
    const tool = bySlug || byName;
    if (tool === 'resolve' && [name, slug].some(label =>
      /studio|스튜디오|유료|paid|premium|프리미엄|라이선스|license|pro$|프로$/.test(label))) continue;
    if (tool) ranks[tool] = Math.min(ranks[tool] ?? Infinity, entity.rank);
  }
  return ranks;
}

function complete(partial) {
  return partial == null || partial === false || (Array.isArray(partial) && !partial.length);
}

export function snapshot(data, slug) {
  check(Object.values(QUESTION_SLUGS).includes(slug));
  check(data?.question?.slug === slug && data.question.status === 'active' && data.question.region_id == null);
  check(complete(data.partial) && complete(data.meta?.partial));
  check(data.meta?.language === undefined || data.meta.language === 'ko');
  const week = sunday(data.week_start);
  check(Array.isArray(data.models) && Array.isArray(data.responses) && data.models.length === data.responses.length);
  check(data.models.length > 0,'유효한 모델 응답이 없습니다.');
  const answers = new Map();
  for (const row of data.responses) {
    check(row?.week_start === week && !answers.has(row.model_id));
    check(['ok', 'empty', 'failed'].includes(row.status));
    answers.set(row.model_id, row);
  }
  const models = [];
  for (const model of data.models) {
    check(typeof model?.model_id === 'string' && model.model_id.trim());
    const row = answers.get(model.model_id);
    check(row);
    answers.delete(model.model_id);
    // 빈 응답과 실패한 응답은 도구 미언급으로 세지 않는다.
    if (row.status !== 'ok') continue;
    const name = model.name;
    check(typeof name === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} ()+.\-_/·]{0,99}$/u.test(name));
    check(!/grk_|bearer /i.test(name));
    models.push({ name, ranks: ranksFor(row.entities) });
  }
  check(models.length, '유효한 모델 응답이 없습니다.');
  return { week, models };
}

async function fetchQuestion(slug, key, request) {
  const url = `https://www.genrank.com/api/v2/questions/${slug}/results?language=ko`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await request(url, {
      method: 'GET', headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      redirect: 'error', signal: controller.signal,
    });
    check(response.status!==204,'유효한 모델 응답이 없습니다.');
    check(response.status === 200, 'GenRank.com 요청 실패. 인증 및 호출 한도를 확인하세요.');
    check(!response.headers.has('X-GenRank-Stale'), '임시 캐시 응답입니다. 나중에 다시 실행하세요.');
    const payload=await response.json();
    check(payload!=null,'유효한 모델 응답이 없습니다.');
    return snapshot(payload, slug);
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchWeek({ key, request = globalThis.fetch }) {
  try {
    check(typeof key === 'string' && /^grk_\S+$/.test(key), '서버 환경 변수 GENRANK_API_KEY를 확인하세요.');
    const questions = {};
    let week;
    const entries = Object.entries(QUESTION_SLUGS);
    const received = await Promise.all(entries.map(([,slug]) => fetchQuestion(slug, key, request)));
    for (const [i, [id, slug]] of entries.entries()) {
      const data = received[i];
      week ??= data.week;
      check(week === data.week, '네 질문의 완료 주차가 다릅니다. 나중에 다시 실행하세요.');
      questions[id] = { slug, models: data.models };
    }
    const result = { week, source: 'api', questions };
    check(!JSON.stringify(result).includes(key));
    return result;
  } catch (error) {
    // 응답 본문, 인증 헤더, 네트워크 오류 원문은 반환하지 않는다.
    if (error instanceof SyncError) throw error;
    throw new SyncError('GenRank.com 연결 또는 응답 형식을 확인하세요.');
  }
}
