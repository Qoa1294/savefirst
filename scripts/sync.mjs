// 저장부터 · GenRank.com 한국 주간 질문 결과 (https://www.genrank.com/data/api)
// Node.js 18+ 서버에서 GENRANK_API_KEY를 비밀 환경 변수로 주입하고 node scripts/sync.mjs 실행.
// 같은 주차의 정정분만 다시 반영할 때 --force 추가. 테스트는 node --test scripts/sync.test.mjs.
// 최대 4회 요청 후 네 질문의 주차가 같을 때만 한 번에 저장한다. 공개 대상은 dist/뿐이며 배포는 별도이다.
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';

import { fetchWeek, sunday, SyncError } from './genrank.mjs';
const output = fileURLToPath(new URL('../public/week.js', import.meta.url));

async function savedWeek(path) {
  let text;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  const match = /^\s*window\.GEN_WEEK\s*=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(text);
  if (!match) throw new SyncError('기존 week.js 형식을 확인하세요.');
  const { week, source } = JSON.parse(match[1]);
  if (!['api', 'public'].includes(source)) throw new SyncError('기존 데이터 출처를 확인하세요.');
  return { week: sunday(week), source };
}

export async function refresh({ key, force = false, path = output, request = globalThis.fetch }) {
  try {
    const next = await fetchWeek({ key, request });
    const text = `window.GEN_WEEK = ${JSON.stringify(next)};\n`;
    await mkdir(dirname(path), { recursive: true });
    // 서로 다른 프로세스가 같은 파일을 갱신해도 먼저 저장된 최신 주차를 되돌리지 않는다.
    const lock = `${path}.lock`;
    const temp = join(dirname(path), `.week-${randomUUID()}.tmp`);
    await mkdir(lock);
    try {
      const previous = await savedWeek(path);
      if (previous?.week > next.week) return false;
      if (previous?.week === next.week && previous.source === 'api' && !force) return false;
      await writeFile(temp, text, { flag: 'wx' });
      await rename(temp, path);
    } finally {
      await rm(temp, { force: true }).catch(() => {});
      await rm(lock, { recursive: true, force: true }).catch(() => {});
    }
    return true;
  } catch (error) {
    // 요청·파싱·파일 시스템 오류 원문에는 민감한 값이 포함될 수 있다.
    if (error instanceof SyncError) throw error;
    throw new SyncError('네트워크, JSON 형식 및 저장 권한을 확인하세요.');
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 1 || args[0] !== '--force')) {
      throw new SyncError('사용법  node scripts/sync.mjs [--force]');
    }
    const changed = await refresh({ key: process.env.GENRANK_API_KEY, force: args.includes('--force') });
    console.log(changed ? '주간 데이터를 저장했습니다.' : '새 주차가 없어 기존 데이터를 유지했습니다.');
  } catch (error) {
    console.error('갱신 중단.', error instanceof SyncError ? error.message : '실행 환경을 확인하세요.');
    process.exitCode = 1;
  }
}
