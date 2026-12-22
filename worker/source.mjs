
const html='text/html; charset=utf-8';
const types={js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',svg:'image/svg+xml',jpg:'image/jpeg',webm:'video/webm'};
const h=s=>String(s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const pages=['/','/editors/',...Object.keys(editors).map(id=>`/editor/${id}/`),...Object.keys(topics).map(t=>`/question/${t}/`)];
const labels={pass:'무료 가능',check:'확인 필요',block:'조건 미충족'};
const exampleFor=t=>({quality:1080,seconds:241,mb:180,clean:true,caption:t==='captions',env:'any',topic:t});
const linkOut=(u,label)=>`<a href="${h(u)}" target="_blank" rel="noreferrer">${h(label)}</a>`;
const dataLabel=w=>w.source==='api'?'API 집계':'공개 답변 대조본';
const manualData=()=>({week:SEEDED,state:SEEDED.source==='api'?'API 저장본':dataLabel(SEEDED)});
let last, flight;
async function dataFor(request,env,ctx){
 if(!env?.GENRANK_API_KEY)return manualData();
 const now=Date.now();
 if(last?.until>now)return last.result;
 if(flight)return flight;
 // 동일 주차의 네 응답이 모두 검증되면 원자적으로 교체한다.
 flight=(async()=>{
  const cache=globalThis.caches?.default;
  const cacheKey=new URL('/__week-internal-v2',request.url).href;
  let recent=last;
  if(cache){
   try{
    const stored=await (await cache.match(cacheKey))?.json();
    if(validWeek(stored?.result?.week)&&stored.result.week.week>=SEEDED.week&&(!recent||recent.until<stored.until))recent=stored;
    if(recent?.until>now){last=recent;return recent.result}
   }catch{}
  }
  let result, ttl;
  const before=recent?.result||manualData();
  const ac=new AbortController();
  const timer=setTimeout(()=>ac.abort(),4500);
  const codes=[];
  try{
   const week=await fetchWeek({key:env.GENRANK_API_KEY,request:async(url,opts)=>{
    const res=await fetch(url,{...opts,signal:ac.signal});
    codes.push(res.status);return res
   }});
   if(!validWeek(week)||week.week<before.week.week)throw Error('week');
   result={week,state:dataLabel(week)};ttl=6*3600;
   console.info('SaveFirst sync ok '+week.week+' '+Object.values(week.questions).map(q=>q.models.length).join('/'));
  }catch(error){
   const reason=ac.signal.aborted?'응답 지연':error?.message==='유효한 모델 응답이 없습니다.'?'빈 응답':codes.includes(401)||codes.includes(403)?'인증 확인 필요':codes.includes(429)?'호출 한도 도달':'갱신 실패';
   result={week:before.week,state:(before.week.source==='api'?'API 저장본':dataLabel(before.week))+' · '+reason};ttl=3600;
   console.warn('SaveFirst sync unavailable '+(ac.signal.aborted?'timeout':codes.join('/')||'connection'));
  }finally{clearTimeout(timer);ac.abort()}
  last={result,until:now+ttl*1000};
  if(cache&&ctx?.waitUntil){
   const body=new Response(JSON.stringify(last),{headers:{'Content-Type':'application/json','Cache-Control':'public,max-age=604800'}});
   ctx.waitUntil(cache.put(cacheKey,body).catch(()=>{}));
  }
  return result;
 })();
 try{return await flight}finally{flight=null}
}
function headTags(origin,path,key,title,description){
 const url=h(origin+path),og=h(origin+'/og/'+key+'.jpg');
 return `<title>${h(title)}</title>
 <meta name="description" content="${h(description)}">
 <link rel="canonical" href="${url}">
 <meta property="og:type" content="website"><meta property="og:site_name" content="저장부터">
 <meta property="og:locale" content="ko_KR"><meta property="og:title" content="${h(title)}">
 <meta property="og:description" content="${h(description)}"><meta property="og:url" content="${url}">
 <meta property="og:image" content="${og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
 <meta property="og:image:alt" content="${h(title)}"><meta name="twitter:card" content="summary_large_image">`;
}
function navLinks(){
 return `<a href="/editors/">편집기별 검사 기준</a>`+Object.entries(topics).map(([id,t])=>`<a href="/question/${id}/">${t.label} 질문</a>`).join('')+Object.entries(editors).map(([id,e])=>`<a href="/editor/${id}/">${e.title}</a>`).join('');
}
function homepage(origin,{week,state},search){
 const initial=SaveFirstOverview.initial(search);
 const m=analyze(week,initial);
 const overview=SaveFirstOverview.render(week,initial,state);
 const data=JSON.stringify(week).replaceAll('<','\\u003c');
 const title='저장부터 · 무료 영상 편집기 5종 내보내기 검사';
 const desc='내 영상에 맞는 무료 편집기를 GenRank 답변에서 찾아보세요. 길이와 화질, 워터마크, 자동 자막을 비교하고 편집 리허설에서 장면별 길이를 맞출 수 있어요.';
 const rows=m.sorted.map(id=>`<article class="linkedRow"><a class="compareRow" href="/editor/${id}/"><strong>${editors[id].title}</strong><span>답변 ${m.stats[id].count}개 언급</span><span>${editors[id].summary}</span><span>${labels[m.states[id].status]}</span></a><div class="lineRefs">${Discovery.credit(week,initial.topic)}${linkOut(brandURL(id),editors[id].title+' 원문')}</div></article>`).join('');
 return ASSETS['/index.html'].replace(/<meta name="description"[\s\S]*?<\/title>/,headTags(origin,'/','home',title,desc))
 .replace('<select id="editor" aria-label="편집기"></select>',()=>'<select id="editor" aria-label="편집기"><option>'+h(editors[initial.id].title)+'</option></select>')
 .replace('<section id="overview" aria-label="무료 저장 비교"></section>',()=>'<section id="overview" aria-label="무료 저장 비교">'+overview+'</section>')
 .replace('<script defer src="week.js"></script>',()=>`<script>window.GEN_WEEK=${data};window.GEN_STATE=${JSON.stringify(state)};</script>`)
 .replace('id="stat" aria-live="polite"></div>',`id="stat" aria-live="polite"><div class="statMain"><span>${topics[initial.topic].title}</span><strong>4분 1초 · 180 MB · 1080p · ${initial.caption?'자동 자막':'자막 미사용'} · 워터마크 제외</strong></div><div class="counts"><div><span>첫 언급에서 충족</span><b>${m.first} / ${m.answers.length}</b></div><div><span>끝까지 보면 충족</span><b>${m.hits} / ${m.answers.length}</b></div></div></div>`)
 .replace('<div id="lens"></div>',()=>`<div id="lens">${Discovery.summary(week,initial,state)}</div>`)
 .replace('<span id="syncNote" role="status"></span>',()=>`<span id="syncNote" role="status">${h(state)} · ${h(week.week)} 측정 주</span>`)
 .replace('href="https://www.genrank.com/ko-kr/q/creative-videoediting-best-general-2"', 'href="'+questionURL(initial.topic)+'"')
 .replace('href="/question/captions/">질문 원리 보기','href="/question/'+initial.topic+'/">질문 상세')
 .replace('id="comparison"></div>',`id="comparison">${rows}</div>`)
 .replace('id="measured"></span>',`id="measured">${h(week.week)} 측정 주 · ${h(state)}</span>`)
 .replace(/<div id="directory">.*?<\/div>/,`<div id="directory">${navLinks().replaceAll('<a href=', '<a target="_blank" rel="noopener noreferrer" href=')}</div>`);
}
function guidePage(origin,path,{week,state}){
 const [,kind,id]=path.split('/');
 const position=n=>n===1?"첫 번째":n===2?"두 번째":n===3?"세 번째":n+"번째";
 const refs=(t)=>`<p class="attribution">${linkOut(questionURL(t),'출처: GenRank.com')} · ${h(week.week)} 측정 주 · ${h(state)}</p>`;
 const key=id||'editors';
 let title,subtitle,contents,cta,href;
 const questionList=Object.entries(topics).map(([topic,t])=>`<a class="readrow" href="/question/${topic}/"><span>${t.title}</span><b>상세</b></a>`).join('');
 if(kind==='editor'){
  const e=editors[id];
  title=e.title+' 무료 저장 조건';subtitle=e.summary;
  cta=e.title+'로 검사하기';href='/?editor='+id;
  const r=inspect(id,exampleFor('captions'));
  const counts=Object.keys(topics).map(t=>{
    const m=analyze(week,exampleFor(t));
    return `<a class="readrow" href="/question/${t}/"><span>${topics[t].label}</span><b>${m.answers.length}개 중 ${m.stats[id].count}개 언급</b></a>${Discovery.credit(week,t)}`;
  }).join('');
  contents=`<h2>예시 영상 · ${labels[r.status]}</h2><p>4분 1초, 180 MB 영상을 자동 자막과 함께 워터마크 없이 1080p로 저장할 때</p>
  ${r.items.map(x=>`<div class="readitem"><strong data-status="${x.type}">${x.label}</strong><p>${x.note}</p></div>`).join('')}
  <h2>저장 순서</h2><ol>${e.guide.map(x=>`<li>${x}</li>`).join('')}</ol>
  <h2>정책 근거</h2><p class="ref">${e.sources.map(([n,u])=>linkOut(u,n)).join(' ')}</p>
  <h2>AI는 어떤 질문에서 ${e.title}을 언급했을까?</h2><p>${h(week.week)} 측정 주 · ${h(state)}</p>${counts}
  <p class="attribution">${linkOut(brandURL(id),'출처: GenRank.com')} · ${h(week.week)} 측정 주 · ${h(state)}</p>`;
 }else if(kind==='question'){
  const t=topics[id],m=analyze(week,exampleFor(id));
  title=t.title;subtitle=`예시 영상의 무료 조건을 첫 언급에서 충족한 답변은 ${m.first}개, 끝까지 보면 ${m.hits}개예요. 전체 ${m.answers.length}개 답변에서 확인했어요.`;
  href='/?q='+id+'#compare';cta='이 질문으로 내 조건 비교하기';
  contents=`<h2>검사한 조건</h2><p>4분 1초 · 180 MB · 1080p · ${id==='captions'?'자동 자막 사용':'자동 자막 미사용'} · 워터마크 제외 · 설치 가능</p>
  ${refs(id)}<p>각 AI의 답변에서 검사 대상 5개 편집기가 처음 나온 순서를 표시해요. 다른 도구가 나온 자리는 건너뛰며, 언급 순서가 품질을 뜻하지는 않아요.</p>
  ${m.answers.map(a=>`<h2>${h(a.name)}</h2>${Discovery.credit(week,id)}`+(a.listed.map(k=>`<a class="readrow" href="/editor/${k}/"><span>${position(a.ranks[k])} · ${editors[k].title}</span><b data-status="${m.states[k].status}">${labels[m.states[k].status]}</b></a>`).join('')||'<p>검사 대상 언급 없음</p>')).join('')}
  <h2>다른 질문 살펴보기</h2>${questionList}`;
 }else{
  title='편집기 5종 무료 저장 조건';subtitle='PC에서 내 영상과 무료 소재를 사용할 때의 길이, 화질, 자동 자막, 워터마크 조건을 살펴보세요.';
  href='/';cta='내 영상으로 검사하기';
  contents=Object.entries(editors).map(([k,e])=>`<a class="readrow" href="/editor/${k}/"><span><strong class="titleEd"><i class="mk ${k}"></i>${e.title}</strong><span class="explain">${e.summary}</span></span><b>상세</b></a>`).join('')
  +`<h2>질문별 AI 추천</h2><p class="attribution">${linkOut(categoriesURL,"출처: GenRank.com · 영상 편집 프로그램")}</p>${questionList}`;
 }
 return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
 ${headTags(origin,path,key,title+' · 저장부터',subtitle)}
 <link rel="icon" href="/logo.svg" type="image/svg+xml"><link rel="stylesheet" href="/style.css"><link rel="stylesheet" href="/discovery.css"></head><body>
 <header><div class="wrap bar pageNav"><a class="brand" href="/"><img src="/logo.svg" alt="">저장부터</a><a class="link" href="/editors/">편집기별 검사 기준</a></div></header>
 <main class="reading"><a class="muted" href="/">저장 검사 홈</a><h1>${title}</h1><p>${subtitle}</p>
 <a class="cta" href="${href}">${cta}</a>${contents}
 <aside>정책 확인 2026.12.22 · 개인용 무료 플랜 기준이에요. 실제 계정의 잔여량과 원본 코덱, 기기 성능에 따라 결과가 달라질 수 있어요.</aside>
 <a class="cta" href="${href}">${cta}</a></main></body></html>`;
}
const handler={
 async fetch(request,env,ctx){
  const {origin,pathname:path,search}=new URL(request.url);
  const respond=(body,type=html,status=200,headers={})=>new Response(request.method==='HEAD'?null:body,{status,headers:{
   'Content-Type':type,'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store',...headers
  }});
  if(!['GET','HEAD'].includes(request.method))return respond('Method Not Allowed','text/plain',405,{Allow:'GET, HEAD'});
  if(path==='/robots.txt')return respond(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`,'text/plain; charset=utf-8');
  if(path==='/sitemap.xml')return respond(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map(p=>`<url><loc>${h(origin+p)}</loc></url>`).join('')}</urlset>`,'application/xml; charset=utf-8');
  if(path==='/index.html'||pages.includes(path+'/'))return respond(null,html,301,{Location:(path==='/index.html'?'/':path+'/')+search});
  if(Object.hasOwn(ASSETS,path)){
   const ext=path.split('.').at(-1),data=ASSETS[path];
   const bytes=['jpg','webm'].includes(ext)?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):data;
   if(ext==='webm'){
    const headers={'Accept-Ranges':'bytes','Cache-Control':'private, max-age=3600'};
    const range=request.headers.get('Range');
    const size=bytes.length;
    if(!range)return respond(bytes,types.webm,200,{...headers,'Content-Length':String(size)});
    const match=range.match(/^bytes=(\d*)-(\d*)$/);
    const from=match?.[1]?Number(match[1]):Math.max(0,size-Number(match?.[2]));
    const to=match?.[1]&&match[2]?Math.min(Number(match[2]),size-1):size-1;
    if(!(from>=0&&from<=to))return respond(null,types.webm,416,{'Content-Range':'bytes */'+size});
    return respond(bytes.slice(from,to+1),types.webm,206,{...headers,'Content-Range':'bytes '+from+'-'+to+'/'+size,'Content-Length':String(to-from+1)});
   }
   return respond(bytes,types[ext],200,{'Cache-Control':'private, no-cache'});
  }
  if(path==='/api/week'){
   const {week,state}=await dataFor(request,env,ctx);
   return respond(JSON.stringify({week,state,connected:Boolean(env?.GENRANK_API_KEY)}),'application/json; charset=utf-8');
  }
  if(!pages.includes(path))return respond('<html lang="ko"><meta charset="utf-8"><title>페이지를 찾을 수 없어요</title><a href="/">저장부터 홈으로 돌아가기</a></html>',html,404);
  const data=await dataFor(request,env,ctx);
  return respond(path==='/'?homepage(origin,data,new URLSearchParams(search)):guidePage(origin,path,data));
 }
};
