import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import './bundle.mjs';
const baseUrl='https://preview.example';
const bundled=await readFile(new URL('../worker/index.js',import.meta.url),'base64');
const load=async n=>(await import('data:text/javascript;base64,'+bundled+'#'+n)).default;
const request=(w,path='/',env={},method='GET')=>w.fetch(new Request(baseUrl+path,{method}),env,{});
const api={GENRANK_API_KEY:['grk','offline-test'].join('_')};


test('열한 주소와 고유한 제목, 설명, 이미지, 검색용 사이트맵',async()=>{
 const w=await load(1);
 const xml=await (await request(w,'/sitemap.xml')).text();
 const links=[...xml.matchAll(/<loc>(.+?)<\/loc>/g)].map(m=>new URL(m[1]).pathname);
 assert.equal(new Set(links).size,11);
 const titles=new Set(),pics=new Set();
 for(const p of links){
  const res=await request(w,p);assert.equal(res.status,200);
  const body=await res.text();
  assert.ok(body.includes(`rel="canonical" href="${baseUrl+p}"`));
  assert.match(body,/<meta name="description" content=".+?">/);
  assert.match(body,/출처: GenRank.com/);
  titles.add(body.match(/<title>(.+?)<\/title>/)[1]);
  const pic=body.match(/property="og:image" content="(.+?)"/)[1];pics.add(pic);
  const img=await request(w,new URL(pic).pathname);
  assert.equal(img.headers.get('Content-Type'),'image/jpeg');
  assert.ok((await img.arrayBuffer()).byteLength>8000);
 }
 assert.equal(titles.size,11);assert.equal(pics.size,11);
 assert.equal((await request(w,'/editor/no-such-app/')).status,404);
 assert.equal((await request(w,'/editor/constructor/')).status,404);
 assert.equal((await request(w,'/__week-internal-v2')).status,404);
 assert.equal((await request(w,'/editors')).status,301);
 assert.equal((await request(w,'/',{},'POST')).status,405);
 assert.equal(await (await request(w,'/',{},'HEAD')).text(),'');
});
test('서버 키가 없으면 외부 호출 없이 출처가 있는 기본 자료만 제공',async t=>{
 const w=await load(2);
 const spy=t.mock.method(globalThis,'fetch',async()=>{throw Error()});
 const html=await (await request(w)).text();
 assert.equal(spy.mock.callCount(),0);
 assert.match(html,/window.GEN_WEEK=/);
 assert.match(html,/첫 언급에서 충족/);
 assert.match(html,/끝까지 보면 충족/);
 assert.match(html,/window.GEN_STATE="(공개 답변 대조본|API 저장본)"/);
 assert.doesNotMatch(html,/GENRANK_API_KEY|Bearer |Authorization/);
});
test('질문 4개를 합쳐 한 번만 갱신하고 서버 API 키와 원문은 노출하지 않음',async t=>{
 const w=await load(3),date='2030-01-06';
 const mock=t.mock.method(globalThis,'fetch',async (url,opts)=>{
  const slug=new URL(url).pathname.split('/').at(-2);
  assert.ok(opts.headers.Authorization==='Bearer '+api.GENRANK_API_KEY);
  return Response.json({week_start:date,question:{slug,status:'active'},models:[{model_id:'1',name:'검증용 모델'}],responses:[{model_id:'1',status:'ok',week_start:date,response_text:'PRIVATE_BODY',entities:[{role:'answer',rank:1,name:'Shotcut'}]}]});
 });
 const res=await Promise.all(['/','/question/value/','/editor/shotcut/'].map(async p=>(await request(w,p,api)).text()));
 assert.match(res[0],/window.GEN_STATE="API 집계"/);
 assert.match(res[1],/검증용 모델/);
 assert.match(res[2],/1개 중 1개 언급/);
 for(const html of res){
  assert.ok(!html.includes(api.GENRANK_API_KEY));assert.ok(!html.includes('PRIVATE_BODY'));
  assert.ok(html.includes(date));
 }
 await request(w,'/',api);
 assert.equal(mock.mock.callCount(),4);
});
test('응답 오류는 기본 자료의 측정 주와 함께 표시, 응답 본문 비공개',async t=>{
 const w=await load(4);
 const mock=t.mock.method(globalThis,'fetch',async()=>new Response('PRIVATE_BODY',{status:429}));
 const res=await request(w,'/',api);assert.equal(res.status,200);
 const body=await res.text();
 assert.match(body,/호출 한도 도달/);assert.doesNotMatch(body,/PRIVATE_BODY/);
 await request(w,'/editors/',api);assert.equal(mock.mock.callCount(),4);
});

test('기본 주소와 끝 슬래시를 바로잡을 때 선택한 편집기와 질문을 보존한다',async()=>{
 const w=await load(5);
 for(const [from,to] of [['/index.html','/'],['/editor/shotcut','/editor/shotcut/'],['/question/light','/question/light/']]){
  const suffix='?editor=shotcut&q=light';
  const r=await request(w,from+suffix);
  assert.equal(r.status,301);assert.equal(r.headers.get('location'),to+suffix);
  assert.equal(new URL(r.headers.get('location'),baseUrl).href,baseUrl+to+suffix);
 }
});
test('예시에 쓰는 영상은 완전한 원본과 탐색용 구간으로 제공된다',async()=>{
 const w=await load(6);
 for(const name of ['coast','train','sunset']){
  const url=baseUrl+'/sample/'+name+'.webm';
  const all=await w.fetch(new Request(url),{},{}),bytes=Buffer.from(await all.arrayBuffer());
  assert.equal(all.headers.get('Content-Type'),'video/webm');assert.equal(bytes.readUInt32BE(),0x1a45dfa3);
  const r=await w.fetch(new Request(url,{headers:{Range:'bytes=40-89'}}),{},{});
  assert.equal(r.status,206);assert.deepEqual(Buffer.from(await r.arrayBuffer()),bytes.subarray(40,90));
  const invalid=await w.fetch(new Request(url,{headers:{Range:'bytes=99999999-'}}),{},{});
  assert.equal(invalid.status,416);
 }
});

test('자바스크립트가 실행되기 전에도 첫 화면에 예시 첫 장면과 실제 비교 결과가 있다',async()=>{
 const w=await load(7);
 const page=await (await request(w,'/')).text();
 const before=page.split('<body>')[1].split('<script>')[0];
 for(const term of ['무료 저장 비교','저장 제한 3개','GenRank','답변별 근거','1초 초과','리허설'])assert.ok(before.includes(term),term);
 assert.ok(page.includes('data:image/jpeg;base64,'));
 const code=page.split('<body>')[1].split('<script>')[1].split('</script>')[0];
 const {Script}=await import('node:vm');new Script(code);
 const alt=await (await request(w,'/?editor=shotcut&q=light')).text();
 assert.ok(alt.includes('Shotcut · 무료 조건 충족'));assert.ok(alt.includes('저사양 PC 답변'));
 assert.ok(alt.includes('target="_blank" rel="noopener noreferrer" href="/editor/clipchamp/"'));
});

test('첫 HTML의 네 질문과 도구별 원문, 주차와 상세 페이지를 자바스크립트 없이 읽을 수 있다',async()=>{
 const w=await load(20);
 const html=(await (await request(w,'/?q=light')).text()).split('<body>')[1].split('<script>')[0];
 assert.ok(html.includes('같은 영상, 질문만 바꾼다면?'));
 assert.equal((html.match(/class="lensRow/g)||[]).length,4);
 assert.equal((html.match(/class="linkedRow"/g)||[]).length,5);
 for(const t of ['light','captions','value','beginner'])assert.ok(html.includes('/question/'+t+'/'));
 for(const row of html.split('<article class="linkedRow">').slice(1)){
  const text=row.split('</article>')[0];
  assert.match(text,/genrank\.com\/ko-kr\/q\/creative-videoediting-best-general-3/);
  assert.match(text,/genrank\.com\/ko-kr\/e\//);
  assert.match(text,/측정 주/);
 }
 const page=await (await request(w,'/question/value/')).text();
 assert.ok((page.match(/class="credit"/g)||[]).length>0);
});
test('빈 응답은 0건으로 덮어쓰지 않고, 새 주 자료를 기다리는 중에는 이전 값을 반환한다',async t=>{
 const w=await load(21);
 t.mock.method(globalThis,'fetch',async()=>new Response(null,{status:204}));
 const result=await (await request(w,'/api/week',api)).json();
 assert.match(result.state,/빈 응답/);
 assert.ok(result.week.questions.captions.models.length>0);
 assert.ok(!JSON.stringify(result).includes(api.GENRANK_API_KEY));
 const page=await (await request(w,'/',api)).text();
 assert.match(page,/빈 응답 · 최근에 저장해 둔 답변/);
});
test('시간 초과와 연결 실패를 구분하고 마지막 검증본을 그대로 둔다',async t=>{
 const w=await load(22);
 const real=globalThis.setTimeout;
 t.mock.method(globalThis,'setTimeout',(cb,ms,...rest)=>real(cb,ms===4500?12:ms,...rest));
 t.mock.method(globalThis,'fetch',async(_,opts)=>new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(new Error('timed out')))));
 const result=await (await request(w,'/api/week',api)).json();
 assert.match(result.state,/응답 지연/);
 assert.ok(result.week.questions.value.models.length>0);
});
test('같은 주차의 캐시를 재사용하고 유효 기간이 지나면 네 답변을 한꺼번에 교체한다',async t=>{
 const w=await load(23);
 let clock=Date.now(),date='2030-01-06';t.mock.method(Date,'now',()=>clock);
 const fetchMock=t.mock.method(globalThis,'fetch',async url=>{
  const slug=new URL(url).pathname.split('/').at(-2);
  return Response.json({week_start:date,question:{slug,status:'active'},models:[{model_id:'1',name:'test'}],responses:[{model_id:'1',status:'ok',week_start:date,entities:[{role:'answer',rank:1,name:'Shotcut'}]}]});
 });
 const get=async()=> (await (await request(w,'/api/week',api)).json()).week.week;
 assert.equal(await get(),'2030-01-06');date='2030-01-13';
 assert.equal(await get(),'2030-01-06');assert.equal(fetchMock.mock.callCount(),4);
 clock+=7*3600*1000;
 assert.equal(await get(),date);assert.equal(fetchMock.mock.callCount(),8);
});
