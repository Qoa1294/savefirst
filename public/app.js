
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let studio=null,priorEditor=null;
const paths={
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 unlocked:'M6 10V7a6 6 0 0 1 11.8-1M4 10h16v11H4zM12 14v3',
 before:'M5 15l7-7 7 7',after:'M5 9l7 7 7-7',
 down:'M6 9l6 6 6-6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.83q-1 .4-1 2.17M12 17h.01',
 info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7h.01',
 folder:'M2 18V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2v2M2 18l3-8h18l-3 10H4a2 2 0 0 1-2-2Z',
 sliders:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 play:'M6 4v16l13-8Z',pause:'M6 4h4v16H6ZM14 4h4v16h-4Z',
 full:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5',
 volume:'M3 9h4l5-4v14l-5-4H3ZM16 9q3 3 0 6M19 6q6 6 0 12',
 mute:'M3 9h4l5-4v14l-5-4H3ZM16 9l6 6M16 15l6-6',
 file:'M5 3q0-1 2-1h7l5 5v14q0 1-1 1H6q-1 0-1-1ZM14 2v6h5M10 11v6l5-3Z',
 film:'M3 4h18v16H3ZM7 4v16m10 0V4M3 9h4m10 0h4M3 15h4m10 0h4',
 swap:'M3 7h17l-4-4M21 17H4l4 4',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 1 7',
 caption:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM10 10q-4-3-4 2t4 2M18 10q-4-3-4 2t4 2',
 stamp:'M4 22h16M4 18v-2q0-3 4-3h1v-3l-1-4a4 4 0 1 1 8 0l-1 4v3h1q4 0 4 3v2Z',
 scan:'M3 8V5q0-2 2-2h3m8 0h3q2 0 2 2v3M3 16v3q0 2 2 2h3m8 0h3q2 0 2-2v-3M7.5 12l3 3 6-6',
 lock:'M5 10h14q1 0 1 1v9q0 1-1 1H5q-1 0-1-1v-9q0-1 1-1ZM7.5 10V7a4.5 4.5 0 0 1 9 0v3M12 14v3',
 x:'M6 6l12 12M6 18 18 6',more:'M9 5l7 7-7 7',
 pass:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7.5 12l3 3 6-6',
 check:'M12 3 1.5 21h21ZM12 10v4M12 17h.01',
 block:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9l6 6M9 15l6-6',
 copy:'M8 8h13v13H8zM15 5V3H3v12h2',save:'M6 3h12v18l-6-4-6 4Z'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="${['pause','play'].includes(k)?'currentColor':'none'}" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[k]}"/></svg>`;
$$('[data-icon]').forEach(n=>n.outerHTML=icon(n.dataset.icon));
const mk=id=>`<span aria-hidden="true" class="mk ${id}"></span>`;
const edTitle=id=>`<span class="titleEd">${mk(id)}${editors[id].title}</span>`;
const ids=Object.keys(editors);
const statusText={pass:'무료 가능',check:'확인 필요',block:'조건 미충족'};
const badge=s=>`<span class="state" data-status="${s}">${icon(s)}${statusText[s]}</span>`;
let week=validWeek(window.GEN_WEEK)?window.GEN_WEEK:null;
let dataState=window.GEN_STATE||(week?.source==='api'?'API 집계':'공개 답변 대조본');
const measuredLabel=()=>week?week.week.replaceAll('-','.')+' 측정 주 · '+dataState:'주간 답변을 불러오지 못했어요';
const urlParams=new URLSearchParams(location.search);
let busy=false,disposeProbe=null,sessionId=0;
const releaseProbe=()=>{disposeProbe?.();disposeProbe=null};
function loading(state){
 busy=state;$('#overview').inert=state;$('#overview').setAttribute('aria-busy',String(state));$('#inspect').disabled=state;$('#trial').disabled=state;
 $('#inspect').innerHTML=icon('scan')+(state?'영상 정보 읽는 중…':'무료 저장 검사하기');
 $('#viewer').setAttribute('aria-busy',String(state));
 $('#studio').setAttribute('aria-busy',String(state));
 $$('[data-act="studio"],[data-act="single"],[data-act="manual"],[data-act="load"],#downloadMLT,#downloadTXT').forEach(el=>el.disabled=state);
 if(studio?.active)studio.lockUI(state);
 $$('[data-act="result"],[data-act="why"]').forEach(b=>b.disabled=state);
}
const fmt=q=>q===2160?'4K':q+'p';
const defaults={id:'kapwing',quality:1080,caption:true,clean:true,env:'any',topic:'captions'};
const demo={name:'여름 바다열차.mp4',mode:'example',seconds:241,mb:180,w:1920,h:1080};
let file={...demo}, prefs={...defaults};
if(ids.includes(urlParams.get('editor')))prefs.id=urlParams.get('editor');
if(Object.keys(topics).includes(urlParams.get('q'))){
 prefs.topic=urlParams.get('q');prefs.caption=prefs.topic==='captions';
}
const params=()=>studio?.active?{...prefs,...studio.conditions()}:{...prefs,sessionId,seconds:file.seconds,mb:file.mb,example:file.mode==='example',manual:file.mode==='manual'};
const desc=p=>[showTime(p.seconds),(p.planCount?`영상 ${p.planCount}개 · 최대 `:'')+CutPlan.filesize(p.mb),fmt(p.quality),p.caption?'자동 자막':'자동 자막 미사용',p.clean?'워터마크 제외':'워터마크 허용',environments[p.env||'any']].join(' · ');
const modal=$('#modal'), body=$('#modalBody'), video=$('#video'),scene=$('#scene'),seek=$('#seek');
let time=0,playing=false,frame=0,last=0,fileURL='',loadSeq=0,toastId;
function popup(msg){
 const t=$('#toast');if(modal.open)modal.appendChild(t);else document.body.appendChild(t);
 t.textContent=msg;t.hidden=false;clearTimeout(toastId);toastId=setTimeout(()=>t.hidden=true,2300);
}
function openPanel(title,html){
 releaseProbe();pause();studio?.pause(); $('#modalTitle').textContent=title;body.innerHTML=html;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0;modal.querySelector('[data-act=close]').focus({preventScroll:true});
}
modal.addEventListener('click',e=>{
 if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)modal.close();}
});
modal.addEventListener('close',()=>{releaseProbe();$('#toast').hidden=true;document.body.appendChild($('#toast'))});
const escapeText=t=>{const d=document.createElement('div');d.textContent=t;return d.innerHTML};
function render(){
 $('#fileName').textContent=file.name;
 $('#meta').textContent=[file.w?`${file.w} × ${file.h}`:null,CutPlan.filesize(file.mb),showTime(file.seconds)].filter(Boolean).join('  ·  ');
 $('#restore').hidden=file.mode==='example';$('#trial').hidden=file.mode==='manual';
 $('#tag').textContent=file.mode==='example'?'예시 영상':file.mode==='manual'?'조건만 입력':'내 영상';
 scene.hidden=file.mode!=='example';video.hidden=file.mode!=='local';
 $('#manualScreen').hidden=file.mode!=='manual';
 $('#target').hidden=$('.player').hidden=file.mode==='manual';
 $('#volume').hidden=file.mode!=='local';
 $('#caption').checked=prefs.caption;$('#clean').checked=prefs.clean;
 $('#editor').value=prefs.id;$('#editorIcon').innerHTML=mk(prefs.id);$('#env').value=prefs.env;
 $$('[data-q]').forEach(el=>el.setAttribute('aria-pressed',Number(el.dataset.q)===prefs.quality));
 $$('[data-topic]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.topic===prefs.topic));
 if(!studio?.active){
  $('#overview').innerHTML=SaveFirstOverview.render(week,params(),dataState,priorEditor);
 }
 renderComparison();studio?.update();
}
$('#editor').innerHTML=ids.map(id=>`<option value="${id}">${editors[id].title}</option>`).join('');
$('#editor').onchange=e=>{priorEditor=prefs.id;prefs.id=e.target.value;render()};
$('#env').onchange=e=>{prefs.env=e.target.value;render()};
$('#questionPicks').onclick=e=>{if(e.target.dataset.topic){prefs.topic=e.target.dataset.topic;render()}};
$('#quality').onclick=e=>{if(e.target.dataset.q){prefs.quality=+e.target.dataset.q;render()}};
['caption','clean'].forEach(k=>$('#'+k).onchange=e=>{
 prefs[k]=e.target.checked;
 if(k==='caption'&&(prefs.topic==='captions'||prefs.topic==='value'))prefs.topic=prefs.caption?'captions':'value';
 render();
});
function drawTime(){
 seek.value=time;
 seek.style.setProperty('--pos',`${100*time/file.seconds}%`);
 seek.setAttribute('aria-valuetext',durationString(time));
 $('#clock').innerHTML=`${durationString(time)} <span>/ ${showTime(file.seconds)}</span>`;
 if(file.mode==='example')window.drawCoast(scene,time);
}
function setPlay(v){
 playing=v;
 $('#playerPlay').innerHTML=icon(v?'pause':'play');
 [$('#playerPlay'),$('#target')].forEach(el=>el.setAttribute('aria-label',v?'일시 정지':'재생'));
}
function pause(){cancelAnimationFrame(frame);video.pause();setPlay(false)}
function tick(t){
 if(!playing)return;
 if(t-last>=1000/24){
  time=Math.min(file.seconds,time+(t-last)/1000);last=t;drawTime();
  if(time>=file.seconds){pause();return}
 }
 frame=requestAnimationFrame(tick);
}
async function togglePlay(){
 if(playing)return pause();
 if(time>=file.seconds){time=0;if(file.mode==='local')video.currentTime=0}
 if(file.mode==='local'){
  try{await video.play()}catch{popup('이 브라우저에서 재생할 수 없는 영상이에요.')}
 }else if(file.mode==='example'){setPlay(true);last=performance.now();frame=requestAnimationFrame(tick)}
}
video.addEventListener('play',()=>setPlay(true));video.addEventListener('pause',()=>setPlay(false));
video.ontimeupdate=()=>{if(file.mode==='local'){time=video.currentTime;drawTime()}};
seek.addEventListener('input',()=>{time=+seek.value;if(file.mode==='local')video.currentTime=time;drawTime()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();studio?.pause()}});
const errBox=$('#fileMessage');
function fileError(m){errBox.textContent=m;errBox.hidden=!m}
function changeFile(f,url=''){
 ++loadSeq;++sessionId;loading(false);pause();video.removeAttribute('src');video.load();if(fileURL)URL.revokeObjectURL(fileURL);
 fileURL=url;file={...f};time=0;video.muted=false;$('#volume').innerHTML=icon('volume');$('#volume').setAttribute('aria-label','음소거');
 if(url)video.src=url;
 fileError('');seek.max=file.seconds;render();drawTime()
}
function openFile(f){
 if(!f)return;
 const token=++loadSeq;loading(false);
 if(!f.size||(f.type&&f.type!=='application/octet-stream'&&!f.type.startsWith('video/')&&!/\.(mp4|m4v|mov|webm|mkv|avi|ogv)$/i.test(f.name)))return fileError('읽을 수 없는 파일이라 이전 조건을 유지했어요. MP4 또는 WebM 파일을 선택하세요.');
 pause();loading(true);fileError('이 기기에서 영상 정보를 확인하고 있어요…');
 const probe=document.createElement('video'),url=URL.createObjectURL(f);
 let done=false;
 const finish=ok=>{
  if(done)return;done=true;clearTimeout(timer);
  const seconds=probe.duration,w=probe.videoWidth,h=probe.videoHeight;
  probe.onseeked=probe.onloadedmetadata=probe.ondurationchange=probe.onerror=null;probe.removeAttribute('src');probe.load();
  if(token!==loadSeq){URL.revokeObjectURL(url);return}
  loading(false);
  if(ok&&w&&h&&Number.isFinite(seconds)&&seconds>0){
   changeFile({mode:'local',name:f.name,raw:f,seconds,mb:f.size/1000000,w,h},url);
   popup('목표 화질 '+fmt(prefs.quality)+'을 유지했어요.');
  }else{URL.revokeObjectURL(url);fileError('이 파일을 재생할 수 없어 이전 조건을 유지했어요. 다른 파일을 선택하거나 직접 입력하세요.')}
 };
 const timer=setTimeout(()=>finish(false),10000);
 window.whenMovieReady(probe,()=>finish(true));probe.onerror=()=>finish(false);probe.preload='metadata';probe.src=url;
}
function importFiles(files){
 if(!files.length||busy)return;
 if(studio&&(studio.active||files.length>1))studio.add([...files]);else openFile(files[0]);
}
$('#file').onchange=e=>{importFiles(e.target.files);e.target.value=''};
document.addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('#drop').hidden=modal.open||!!studio?.active;if(studio?.active&&!modal.open)$('#studio').classList.add('over')}});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget){$('#drop').hidden=true;$('#studio').classList.remove('over')}});
document.addEventListener('drop',e=>{e.preventDefault();$('#drop').hidden=true;$('#studio').classList.remove('over');if(!modal.open)importFiles(e.dataTransfer.files)});
function manual(){
 const original=CutPlan.parts(file.seconds);
 openPanel('영상 정보 직접 입력',`<p class="desc">파일을 선택하지 않아도 예상 조건으로 검사할 수 있어요.</p>
 <form id="manualForm">
 <div class="line"><label class="field"><span>완성본 길이 (분)</span><input type="number" min="0" max="5999" name="min" step="1" value="${original.min}" required></label>
 <label class="field"><span>나머지 초</span><input type="number" min="0" max="59.999999" name="sec" step="0.000001" value="${original.sec}" required></label></div>
 <label class="field"><span>원본 파일 크기 (MB)</span><input type="number" name="mb" min="0.000001" max="1000000" step="0.000001" value="${+file.mb.toFixed(6)}" required></label>
 <p class="inputError" role="alert" id="invalid"></p>
 <button type="submit" class="cta full">이 조건 적용하기</button></form>`);
 $('#manualForm').onsubmit=e=>{
  e.preventDefault();const d=new FormData(e.currentTarget),seconds=Number(d.get('min'))===original.min&&Number(d.get('sec'))===original.sec?file.seconds:CutPlan.combine(d.get('min'),d.get('sec'));
  if(seconds<0.000001){$('#invalid').textContent='영상 길이를 0초보다 길게 입력하세요.';return}
  changeFile({mode:'manual',name:'직접 입력한 조건',seconds,mb:+d.get('mb')});modal.close();
 }
}


const toolCase=id=>editors[id].title+(['kapwing','shotcut'].includes(id)?'으로':'로');
const refs=id=>`<div class="ref">${editors[id].sources.map(([n,u])=>`<a target="_blank" rel="noreferrer" href="${u}">${n}</a>`).join('')}</div>`;
let currentTest=params(),originTest=params();
function displayResult(p,delta=''){
 currentTest={...p};
 const id=p.id,ed=editors[id],r=inspect(id,p), length=id==='kapwing'&&p.seconds>240;
 const headline=length?`무료 저장 한도를 ${gapText(p.seconds-240).trim()} 넘었어요.`:r.status==='pass'?'무료 플랜 조건에 맞아요.':r.status==='block'?`${r.blocks.length}가지 조건이 맞지 않아요.`:'저장 전에 확인할 항목이 있어요.';
 const perItem=x=>`<div class="entry" data-status="${x.type}">${icon(x.type)}<div><strong>${x.label}</strong><div class="micro">${x.note}</div></div></div>`;
 const route=findRoute(week,p),next=route?.id;
 const paths=(!route&&r.status!=='pass')?oneChange(week,p):[];
 const waiver=paths.length?`<section class="unlock"><strong>조건 하나만 바꾼다면?</strong>${paths.map(({label,route},index)=>`<button class="changeChoice" data-act="relax" data-index="${index}"><span>${label}</span><b>${toolCase(route.id)} 검사</b></button>`).join('')}</section>`:'';
 let quick='';
 if(length&&p.planCount&&studio?.active&&p.planVersion===studio.version)quick='<button class="soft" data-act="goFit">장면별 길이 맞추기</button>';
 else if(length)quick=`<button class="soft" data-act="trim">${gapText(p.seconds-240).trim()} 줄여 보기</button>`;
 else if(r.blocks.length&&r.blocks.every(b=>b.change))quick=`<button class="soft" data-act="fix">설정 바꿔 보기</button>`;
 if(next&&r.status!=='pass')quick+=`<button class="cta" data-act="alternative" data-tool="${next}" data-topic="${route.topic}">${toolCase(next)} 검사</button>`;
 else if(r.status==='pass')quick+=`<button class="cta" data-act="guide">무료 저장 순서 보기</button>`;
 else if(!quick&&!waiver)quick='<button class="soft" data-act="guide">직접 확인하는 방법</button>';
 const changed=JSON.stringify(currentTest)!==JSON.stringify(originTest);
 const upscale=p.sessionId===sessionId&&file.mode==='local'&&Math.min(file.w,file.h)<p.quality;
 const settingsChanged=['id','quality','caption','clean','env'].some(key=>p[key]!==prefs[key]);
 const planMatch=p.planCount&&studio?.active&&p.planVersion===studio.version;
 const singleMatch=p.sessionId===sessionId&&file.mode!=='manual';
 const returnLink=planMatch
  ? settingsChanged?'<button class="flat" data-act="applyToMix">이 설정을 리허설에 적용하기</button>':'<button class="flat" data-act="backToMix">리허설에서 편집 파일 받기</button>'
  :singleMatch?'<button class="flat" data-act="editPlan">'+(p.seconds!==file.seconds||settingsChanged?'원래 조건으로 편집 리허설 열기':'편집 리허설 열기')+'</button>':'';
 const disclaimer=p.planCount?'장면별 용량 중 가장 큰 원본과 구간을 합친 완성본 길이를 검사해요. 원본 파일은 그대로예요.':length?'원본을 자르지 않고 완성본 길이만 바꿔 계산해요.':'실제 결제·저장 없이 PC 개인 무료 플랜의 공식 조건을 대조했어요.';
 openPanel('무료 저장 검사 결과',`
 <div class="results-title">${edTitle(id)}${badge(r.status)}</div>
 <p class="bigText" data-status="${r.status}">${headline}</p>
 <p class="desc">${desc(p)}</p>
 ${delta?`<p class="change">${delta}</p>`:''}
 ${limitWindow(p)}${routeBox(p,r,route)}${waiver}<div class="groups">${quick}</div>
 ${changed?'<button class="flat" data-act="original">처음 조건으로 돌아가기</button>':''}
 <p class="desc">${disclaimer}${upscale?' 원본보다 크게 저장해도 영상이 더 선명해지지는 않아요.':''}</p>
 ${returnLink}
 ${p.sessionId===sessionId&&file.mode!=='manual'&&p.seconds===file.seconds?'<button class="flat" data-act="probeResult">이 기기에서 3초 시험 저장</button>':''}
 <div class="list">${[...r.blocks,...r.checks,...r.items.filter(x=>x.type==='pass')].map(perItem).join('')}</div>
 ${r.status!=='pass'?'<button data-act="guide" class="flat">이 편집기의 저장 순서 보기</button>':''}
 <details><summary>AI 추천과 공식 정책 근거</summary>${genEvidence(id)}${refs(id)}<p class="desc">공식 정책 확인 2026.12.22 · 실제 계정별 내보내기 미검증</p></details>
 <button class="store" data-act="remember">${icon('save')}이 기기에 검사 기록 남기기</button>`);
 filmstrip();
}
function examine(p){if(busy){popup('영상 정보를 읽고 있어요.');return}originTest={...p};displayResult(p)}
function guide(){
 const p=currentTest,ed=editors[p.id],r=inspect(p.id,p);
 const web=p.env==='web'&&!!ed.webGuide,site=web?ed.webSite:ed.site;
 const list=(web?ed.webGuide:ed.guide).filter((_,i)=>i!==2||p.caption||p.id==='vrew');
 if(p.id==='vrew'&&!p.caption)list[1]='동영상 파일을 불러오고 음성 분석 없이 작업을 시작하세요.';
 if(p.id==='resolve'&&!p.caption)list.splice(2,0,'필요한 자막은 직접 입력하거나 SRT 파일을 가져오세요.');
 if(p.id==='clipchamp'&&p.quality<=1080)list[list.length-1]=`유료 효과와 스톡이 없는지 확인한 뒤 ${fmt(p.quality)}로 내보내세요.`;
 const title=`${ed.title} · ${statusText[r.status]}`;
 const note=r.status==='block'?'현재 조건은 무료로 완성할 수 없어요. 조건을 조정한 다음 진행하세요.':r.status==='check'?'무료 조건이 불확실해요. 짧은 샘플부터 확인하세요.':'개인 무료 플랜과 무료 소재 사용 기준이에요.';
 openPanel('저장 순서',`${edTitle(p.id)}<p>${desc(p)}</p><p class="desc">${note}</p>
 <ol>${list.map(s=>`<li>${s}</li>`).join('')}</ol>
 <p class="desc">편집기를 열어도 영상은 전송되지 않아요. 외부 서비스의 업로드 및 자막 처리 방식은 각 사 정책을 따릅니다.</p>
 <div class="groups"><button class="soft" id="copy">${icon('copy')}순서 복사</button><a class="cta" target="_blank" rel="noreferrer" href="${site}">${ed.title}${web?' 웹':''} 열기</a></div>
 <div id="fallback"></div><button class="flat" data-act="back">검사 결과로 돌아가기</button>`);
 $('#copy').onclick=async()=>{
  const text=[title,desc(p),note,...list.map((s,i)=>`${i+1}. ${s}`),site,`공식 정책 기준 2026.12.22 · ${ed.sources[0][1]}`,`추천 출처: GenRank.com ${measuredLabel()} ${questionURL(topicOf(p))}`].join('\n');
  try{await navigator.clipboard.writeText(text);$('#copy').textContent='복사했어요'}
  catch{$('#fallback').innerHTML='<p>아래 내용을 선택해 복사하세요.</p><textarea readonly aria-label="무료 저장 순서"></textarea>';const area=$('#fallback textarea');area.value=text;area.select()}
 }
}
const historyKey='savefirst.history.1';
function getHistory(){
 try{return JSON.parse(localStorage.getItem(historyKey)||'[]').filter(t=>t&&(!t.planCount||Number.isSafeInteger(t.planCount)&&t.planCount>0)&&(!t.env||Object.hasOwn(environments,t.env))&&(!t.topic||Object.hasOwn(topics,t.topic))&&Number.isFinite(t.at)&&ids.includes(t.id)&&[720,1080,2160].includes(t.quality)&&Number.isFinite(t.seconds)&&t.seconds>0&&Number.isFinite(t.mb)&&t.mb>0&&typeof t.caption==='boolean'&&typeof t.clean==='boolean').slice(0,10)}catch{return []}
}
function saveCheck(p){
 const {seconds,mb,id,quality,caption,clean,env,topic,planCount}=p;
 const snap=Discovery.digest(week,p);
 const record={seconds,mb,id,quality,caption,clean,env,topic,planCount,snap,at:Date.now()};
 const identity=x=>JSON.stringify([x.seconds,x.mb,x.id,x.quality,x.caption,x.clean,x.env,x.topic,x.planCount,x.snap?.week]);
 try{
  const records=[record,...getHistory().filter(x=>identity(x)!==identity(record))].slice(0,10);
  localStorage.setItem(historyKey,JSON.stringify(records));
 }catch{popup('이 브라우저에서 기록을 저장할 수 없어요.');return false}
 renderWatch();return true;
}
function remember(){
 if(!saveCheck(currentTest))return;
 const el=$('.store');if(el){el.textContent='검사 기록에 저장했어요';el.disabled=true}
}
function watchNow(){
 if(busy)return;
 if(saveCheck(params()))popup('이 기기에 조건을 저장했어요. 다음 방문 때 달라진 추천을 확인하세요.');
}
function watchDiff(p){
 const now=Discovery.digest(week,p);
 if(!now||!p.snap||typeof p.snap.week!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(p.snap.week))return '저장한 조건을 지금 자료로 다시 검사할 수 있어요.';
 const changes=Discovery.delta(p.snap,now);
 const dates=p.snap.week===now.week?now.week+' 측정 주':p.snap.week+' → '+now.week;
 return dates+' · '+(changes.join(' / ')||'무료 판정과 질문별 충족 수, 우선 후보가 같아요.');
}
function renderWatch(){
 const area=$('#watch'),p=getHistory()[0];
 if(!p){area.hidden=true;area.replaceChildren();return}
 area.hidden=false;
 area.innerHTML=`<div><strong>지난 검사 · ${editors[p.id].title} · ${showTime(p.seconds)} · ${fmt(p.quality)}</strong>
 <p>${escapeText(watchDiff(p))}</p></div><div><button class="link" data-act="history">저장한 조건</button><button class="soft" data-act="reuse" data-index="0">지금 영상에 적용</button></div>`;
}
function reuse(b){
 const r=getHistory()[Number(b.dataset.index)];if(!r||busy)return;
 priorEditor=prefs.id;
 prefs={id:r.id,quality:r.quality,caption:r.caption,clean:r.clean,topic:topicOf(r),env:r.env||'any'};
 if(modal.open)modal.close();
 render();popup('지금 영상의 길이와 용량은 유지하고 저장 설정만 적용했어요.');
 if(studio?.active)studio.focusExport();else focusPanel('#overview','#overview [data-act=inspect]');
}
function historyPanel(){
 const rows=getHistory();
 openPanel('검사 기록',`<p>${rows.length?'검사 당시 조건으로 다시 확인하거나, 지금 영상에 같은 설정을 적용하세요.':'이 조건 저장을 누르면 다음 방문에 추천 변화를 보여 드려요.'}</p><p class="desc">이 브라우저에 검사 조건과 질문별 결과를 최대 10건 보관해요. 영상과 파일명, 장면 순서는 저장하지 않아요.</p>
 ${rows.map((p,i)=>`<section class="savedRow"><strong>${editors[p.id].title} · ${new Date(p.at).toLocaleDateString('ko-KR')}</strong>
 <p class="desc">${desc(p)} · ${topics[topicOf(p)].label}</p><p>${escapeText(watchDiff(p))}</p>
 ${Discovery.credit(week,topicOf(p))}
 <div><button class="soft" data-history="${i}">당시 조건 재검사</button><button class="soft" data-act="reuse" data-index="${i}">지금 영상에 적용</button></div></section>`).join('')}
 ${rows.length?'<button class="flat" data-act="clear">기록 모두 지우기</button>':'<button class="cta full" data-act="inspect">지금 조건 검사하기</button>'}`);
 $$('[data-history]').forEach(el=>el.onclick=()=>examine(rows[el.dataset.history]));
}
function pickLens(b){
 const t=b.dataset.key;if(busy||!Object.hasOwn(topics,t))return;
 prefs.topic=t;render();
 $('#lens [data-key="'+t+'"].lensPick')?.focus({preventScroll:true});
 $('#stat').scrollIntoView({block:'nearest'});
}
function tryLens(b){
 if(busy||!Object.hasOwn(topics,b.dataset.key))return;
 const p={...params(),topic:b.dataset.key,id:b.dataset.tool};
 if(!analyze(week,p).choices.includes(p.id))return;
 examine(p);
}
async function copyLens(){
 const report=Discovery.report(week,params());
 if(!report||busy){popup('비교할 자료가 없어요.');return}
 try{await navigator.clipboard.writeText(report);popup('영상과 파일명을 제외한 비교 결과와 출처를 복사했어요.')}
 catch{openPanel('비교 결과 복사','<p>아래 내용을 선택해 복사하세요.</p><textarea id="plainReport" aria-label="비교 결과" readonly rows="12"></textarea>');$('#plainReport').value=report;$('#plainReport').select()}
}
function imageLens(){
 const p=params(),comparison=Discovery.contrast(week,p);
 if(!comparison||busy){popup('비교할 자료가 없어요.');return}
 try {
  const chart=Discovery.image(week,p,comparison);
  openPanel('내 비교표 저장',`<p class="desc">영상이나 파일명은 넣지 않아요. 영상 길이와 내보내기 설정, 네 질문의 결과가 포함돼요.</p>
   <img class="chartPreview" alt="같은 영상에서 질문별로 무료 조건에 맞는 편집기를 찾은 답변 수">
   <a class="cta full" id="exportChart" download="savefirst-${week.week}.png">PNG 다운로드</a>
   <p class="desc">원문 링크가 필요하면 결과 복사를 사용하세요.</p>
   ${comparison.all.map(m=>Discovery.credit(week,m.topic)).join('<br>')}`);
  const save=$('#exportChart'),preview=$('.chartPreview');
  const png=chart.toDataURL('image/png');save.href=preview.src=png;
  save.insertAdjacentHTML('afterend','<p id="downloadHelp" role="status" class="desc" hidden>다운로드 창이 보이지 않으면 위 비교표를 길게 누르거나 마우스 오른쪽 버튼으로 이미지를 저장하세요.</p>');
  save.onclick=()=>{$('#downloadHelp').hidden=false};
  chart.toBlob?.(blob=>{
   if(!blob||!save.isConnected||!modal.open)return;
   const ref=URL.createObjectURL(blob);
   save.href=ref;
   const release=()=>{setTimeout(()=>URL.revokeObjectURL(ref),60000);modal.removeEventListener('close',release)};
   modal.addEventListener('close',release);
  },'image/png');
 }catch{popup('이 브라우저에서 이미지를 만들 수 없어요. 결과 복사를 이용하세요.')}
}
function syncLabel(){
 const note=$('#syncNote');
 if(!week){note.textContent='유효한 측정 답변이 없어 편집기 정책만 표시해요.';return}
 const reason=dataState.split(' · ')[1];
 const detail={'응답 지연':'응답이 늦어','빈 응답':'완료된 답변이 없어','갱신 실패':'새 자료를 받지 못해','호출 한도 도달':'호출 한도에 도달해','인증 확인 필요':'연결을 확인할 수 없어'}[reason];
 note.textContent=detail?detail+' '+week.week+' 측정 주에 저장한 자료를 표시해요.':measuredLabel();
 note.classList.toggle('warning',!!reason);
 $('#syncButton').textContent=reason?'다시 확인':'측정 자료 확인';
}
async function syncData(){
 const b=$('#syncButton'),note=$('#syncNote');
 if(b.disabled)return;
 b.disabled=true;note.textContent='완료된 측정 주를 확인하고 있어요.';
 const ac=new AbortController();
 const slow=setTimeout(()=>note.textContent='응답이 늦어지고 있어요. 기존 비교 결과를 계속 볼 수 있어요.',1200);
 const stop=setTimeout(()=>ac.abort(),9000);
 try{
  const res=await fetch('/api/week',{cache:'no-store',signal:ac.signal});
  if(!res.ok)throw Error('request');
  const x=await res.json();
  if(!validWeek(x?.week)||typeof x?.state!=='string'){
   note.textContent='유효한 답변이 없어 기존 결과를 유지했어요.';return;
  }
  if(week&&x.week.week<week.week){note.textContent='현재 표시 중인 측정 주가 더 최신이에요.';return}
  week=x.week;dataState=x.state;
  render();renderWatch();syncLabel();
  if(!x.connected)note.textContent='저장된 API 자료를 사용 중이에요. 실시간 갱신은 연결되지 않았어요. · '+week.week+' 측정 주';
  else if(!dataState.includes(' · '))note.textContent+=' · 확인 완료';
 }catch{
  note.textContent=(ac.signal.aborted?'응답 시간이 초과됐어요.':'자료에 연결하지 못했어요.')+' 기존 결과를 유지했어요.';
  b.textContent='다시 확인';
 }finally{clearTimeout(slow);clearTimeout(stop);b.disabled=false}
}
function policy(){
 openPanel('판정 기준과 출처',`<p>2026년 12월 22일 확인한 개인용 PC 무료 요금제를 기준으로 예상해요. 실제 계정에 로그인하거나 내보내기를 실행하지 않아요.</p>
 <p class="desc">‘무료 가능’은 알려진 제한 안에서 조건을 충족한다는 뜻이에요. ‘조건 미충족’은 한 가지 이상 유료이거나 한도를 넘는 경우예요. 문서가 다르거나 잔액과 기기 성능을 봐야 한다면 ‘확인 필요’로 분류해요.</p>
 ${ids.map(id=>`<div class="trow">${edTitle(id)}<p>${editors[id].summary}</p><p class="desc">${{kapwing:'Studio 타임라인을 기준으로 검사해요. AI Clip Maker 대화에서 바로 내려받는 경우는 제외해요. 공식 요금표의 2GB와 도움말의 250MB가 달라 중간 구간은 확인이 필요해요. 무료 10크레딧은 계정 전체에 한 번 제공돼요. 월 저장 총량은 30분이에요.',shotcut:'기기에서 작업하는 무료 편집기예요. 자동 자막은 25.07 이상에서 다국어 Whisper 모델을 별도로 설치한 경우에 적용했어요. 로고 여부는 커뮤니티 답변을 참고했어요.',resolve:'일반 무료판의 8비트 영상과 60fps 이하를 가정해요. Studio 전용 효과와 음성 기반 자막 생성은 제외해요.',vrew:'웹에서 MP4를 내보낼 수 있어요. 음성 분석과 다른 AI 기능이 크레딧을 나눠 써요. 일반 영상의 길이, 용량, 해상도는 확인이 필요해요.',clipchamp:'자동 자막을 켜면 Azure에서 음성을 처리해요. PC용 개인 계정에서 무료 소재만 사용한다고 가정해요. 10분 초과 또는 4GB 이상은 성능을 추가로 확인하세요.'}[id]}</p>${refs(id)}</div>`).join('')}
 <p class="desc">파일 크기는 1 MB = 1,000,000바이트로 계산해요. 선택한 목표 화질로 저장해도 원본보다 선명해지지 않아요. 코덱 호환성·사용량 잔액·유료 효과는 별도로 확인하세요.</p>
 <button class="soft full" data-act="why">GenRank.com 추천 근거</button>`);
}
function help(){
 openPanel('사용 가이드',`<h3>영상 편집 전에 확인하세요.</h3><ol>
 <li>첫 화면에서 선택한 편집기와 무료 조건에 맞는 대안을 비교하세요. 주황색 표시는 조건 미충족, 노란색은 추가 확인, 초록색은 조건 충족이에요.</li>
 <li>내 영상 불러오기로 파일을 선택하거나 화면 위에 끌어다 놓으세요. 예시 영상으로도 바로 검사할 수 있어요.</li><li>여러 영상을 고르면 편집 리허설이 열려요. 장면 순서를 바꾸고, 남길 구간을 잠근 뒤 원하는 길이를 정하세요. 길이를 맞추면 잠금이 풀린 장면의 끝을 비례해서 줄여요. ‘연결부만 보기’로 앞뒤 1.5초씩 확인하고 Shotcut 프로젝트나 편집표를 받으세요.</li>
 <li>편집 후 길이가 달라질 예정이라면 직접 입력에서 완성본 길이와 원본 용량을 정하세요.</li>
 <li>PC에서 쓸 편집기, 설치 환경, 화질, 자동 자막, 워터마크 조건을 고르면 결과가 바로 바뀌어요. ‘상세 검사’에서 판정 이유를 확인하세요.</li>
 <li>안 맞는 조건이 있다면 길이를 바꾸거나 다른 편집기로 다시 검사하세요. 원본은 바뀌지 않아요.</li></ol>
 <p class="desc">이곳은 편집 전 조건을 확인하는 도구예요. 완성본은 각 편집기에서 저장해요. 3초 시험 저장은 브라우저의 무음 WebM 생성만 검사해요. 단일 검사의 예시는 4분 1초, 180 MB로 설정했어요. 리허설에서는 실제 예시 영상 3개의 길이와 크기를 써요.</p>
 <button class="soft full" data-act="policy">판정 기준과 출처</button>`);
}
function focusPanel(query,control){
 const el=$(query);el.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 $(control).focus({preventScroll:true});
}
function applyRoute(button){
 if(busy)return;
 const p=params(),route=findRoute(week,p);
 if(!route||route.id!==button.dataset.tool)return;
 priorEditor=prefs.id;
 prefs.id=route.id;
 render();
 $('#overview [data-act=openGuide]')?.focus({preventScroll:true});
 popup(editors[prefs.id].title+' 선택 완료. 영상과 내보내기 조건은 그대로예요.');
}
const acts={
 watchNow,reuse,pickLens,tryLens,copyLens,imageLens,syncData,
 applyRoute,
 tune:()=>focusPanel('#settings','#editor'),
 overview:()=>focusPanel('#overview','#overview [data-act=inspect]'),
 openGuide:()=>{if(busy)return;currentTest=params();originTest={...currentTest};guide()},
 showChanges:()=>{examine(params());$('.changeChoice')?.focus()},
 play:togglePlay,volume:()=>{video.muted=!video.muted;$('#volume').innerHTML=icon(video.muted?'mute':'volume');$('#volume').setAttribute('aria-label',video.muted?'음소거 해제':'음소거')},
 full:async()=>{const screen=$('#screen');if(document.fullscreenElement)return document.exitFullscreen();if(screen.classList.contains('big')){screen.classList.remove('big');return}try{await screen.requestFullscreen()}catch{screen.classList.add('big')}},
 studio:()=>studio.enter(),single:()=>studio.leave(),load:()=>$('#file').click(),example:()=>changeFile(demo),
 reset:()=>{priorEditor=null;prefs={...defaults};render();popup('내보내기 설정을 초기화했어요.')},
 manual,history:historyPanel,help,policy,why,remember,guide,
 probe:()=>probe(false),probeResult:()=>probe(true),close:()=>modal.close(),
 privacy:()=>openPanel('개인정보 처리 안내','<p>영상 파일과 파일명은 이 브라우저 안에서만 사용해요. 이 서비스는 영상이나 파일 정보를 서버 또는 편집기로 보내지 않아요. 직접 내려받는 편집표와 프로젝트에는 원본 파일 이름이 들어가요.</p><p>검사 기록을 남기는 경우에만 영상 길이와 크기, 저장 조건, 편집기, 질문별 결과와 검사 시각을 이 기기의 브라우저에 저장해요. 검사 기록에서 삭제할 수 있어요.</p><p>외부 링크를 열면 각 서비스의 정책이 적용돼요.</p>'),
 inspect:()=>examine(params()),result:b=>examine({...params(),id:b.dataset.tool}),
 relax:b=>{
  const candidate=oneChange(week,currentTest)[+b.dataset.index];if(!candidate)return;
  displayResult(candidate.params,`‘${candidate.label}’ 조건으로 다시 비교했어요. 원본 영상과 메인 설정은 그대로예요.`);
 },
 alternative:b=>alternative(b.dataset.tool,b.dataset.topic),
 applyToMix:()=>{
  if(!studio?.active||currentTest.planVersion!==studio.version)return;
  const {id,quality,caption,clean,env,topic}=currentTest;
  prefs={id,quality,caption,clean,env,topic};
  modal.close();render();studio.focusExport();popup('내보내기 설정을 리허설에 적용했어요.');
 },
 backToMix:()=>{modal.close();studio.focusExport()},
 goFit:()=>{modal.close();studio.focusFit(240)},
 editPlan:()=>{modal.close();studio.enter()},
 trim:()=>displayResult({...currentTest,seconds:240},'완성본을 4분으로 가정했어요. 원본은 그대로예요.'),
 fix:()=>{
  const mods=inspect(currentTest.id,currentTest).blocks.map(b=>b.change);
  displayResult(Object.assign({},currentTest,...mods),'화질·자막·워터마크 중 맞지 않는 조건을 조정한 가상 결과예요.')
 },
 original:()=>displayResult(originTest),back:()=>displayResult(currentTest),
 clear:()=>{openPanel('기록을 모두 지울까요?',`<p>이 기기에 남긴 검사 조건이 삭제돼요.</p><div class="groups"><button class="soft" data-act="history">취소</button><button class="cta" data-act="wipe">모두 지우기</button></div>`)},
 wipe:()=>{try{localStorage.removeItem(historyKey);renderWatch();historyPanel()}catch{popup('삭제할 수 없어요.')}}
};
document.addEventListener('click',e=>{const a=e.target.closest('[data-act]');if(a)acts[a.dataset.act]?.(a)});
document.addEventListener('keydown',e=>{
 if(e.key!=='Escape'||e.isComposing||e.repeat||e.defaultPrevented||modal.open||document.fullscreenElement)return;
 const screen=$('#screen');
 if(screen.classList.contains('big')){screen.classList.remove('big');return}
 if(studio?.active&&!busy){e.preventDefault();studio.leave()}
});
function active(){const compare=location.hash==='#compare';$('#navStudio').setAttribute('aria-pressed',String(!compare&&!!studio?.active));$$('nav a').forEach(a=>{if(a.hash===(compare?'#compare':studio?.active?'':'#check'))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')})}
window.addEventListener('hashchange',active);



function limitWindow(p){
 if(p.id!=='kapwing'||originTest.seconds<=240||originTest.seconds>3600)return '';
 const gap=originTest.seconds-240,zoom=gap<=8,start=zoom?240-Math.max(4,gap*2):0;
 const percent=(240-start)*100/(originTest.seconds-start);
 const label=zoom?'끝부분 확대':'전체 길이';
 const cut=p.seconds<=240;
 return `<div class="limit" style="--split:${percent.toFixed(5)}%">
 <div class="limitHead"><span>${label} · 4분 경계</span><b class="${cut?'kept':''}">${cut?'길이 조건 충족':gapText(gap).trim()+' 초과'}</b></div>
 <div class="strip" aria-hidden="true">${originTest.example?'<canvas id="filmstrip" width="900" height="90"></canvas>':''}<div class="excess ${cut?'within':''}"></div></div>
 <div class="limitFoot"><span>${durationString(start)}</span>${percent>19&&percent<83?'<b>04:00</b>':''}<span>${showTime(originTest.seconds)}</span></div></div>`
}
function filmstrip(){
 const strip=$('#filmstrip');if(!strip)return;
 const cell=document.createElement('canvas');cell.width=160;cell.height=90;
 const c=strip.getContext('2d');
 for(let i=0;i<6;i++){
  window.drawCoast(cell,236+(i+.5)*5/6,true);
  c.drawImage(cell,150*i,0,149,90);
 }
}
function showTime(v){return CutPlan.clock(v)}
function alternative(t,topic){
 const from=originTest;
 // 처음의 길이·목표를 살릴 수 있으면 그대로 비교한다.
 if(inspect(t,from).status==='pass'&&from.seconds!==currentTest.seconds){
  displayResult({...from,id:t,topic},'원래 길이와 화질을 유지할 수 있어요. 완성본 길이를 처음으로 되돌렸어요.');
 }else displayResult({...currentTest,id:t,topic},'현재 목표를 유지하고 편집기만 변경했어요.');
}


function ext(url,title){return `<a href="${url}" target="_blank" rel="noreferrer">${title}</a>`}
function proofLine(t){
 return `<p class="desc">${ext(questionURL(t),'출처: GenRank.com')} · ${topics[t].label} · ${measuredLabel()}</p>`;
}
function probe(fromResult){
 if(busy)return;
 const p=fromResult?currentTest:params();
 openPanel('3초 시험 저장',`<div id="probeBox"></div>${fromResult?'<button class="flat" data-act="back">검사 결과로 돌아가기</button>':'<button class="flat" data-act="inspect">편집기 무료 조건 확인</button>'}`);
 disposeProbe=window.startProbe($('#probeBox'),{...p,url:fileURL,start:time});
}
function genEvidence(id){
 const t=topicOf(currentTest),m=analyze(week,currentTest,t),r=m.stats[id];
 return `<p>${m.answers.length?`${m.answers.length}개 답변 중 ${r.count}개에서 언급 · 첫 번째 언급 ${r.first}개`:'답변 정보 없음'}</p>
 ${proofLine(t)}<p class="ref">${ext(brandURL(id),'브랜드 원문')}<a target="_blank" rel="noopener noreferrer" href="/editor/${id}/">정책 상세</a></p>`;
}
const position=n=>n===1?'첫 번째':n===2?'두 번째':n===3?'세 번째':n+'번째';
function routeBox(p,r,route){
 const t=topicOf(p);
 if(!week)return `<p class="desc">AI 자료가 없어 편집기 정책만 대조했어요.</p>`;
 if(r.status==='pass'){
  const info=analyze(week,p,t), proof=info.answers.filter(a=>a.ranks[p.id]).sort((a,b)=>a.ranks[p.id]-b.ranks[p.id])[0];
  return `<div class="routeNote">${proof?`${escapeText(proof.name)}의 ${position(proof.ranks[p.id])} 언급 · ${editors[p.id].title}`:`이 질문에서 ${editors[p.id].title} 언급 없음 · 정책 기준으로 통과`}${proofLine(t)}</div>`;
 }
 if(!route)return `<div class="routeNote">네 질문에 나온 검사 대상 중 모든 조건을 충족한 대안이 없어요. ‘확인 필요’ 편집기는 해당 계정에서 확인해 주세요.${proofLine(t)}</div>`;
 const {id,proof,topic}=route;

 const firstId=Object.keys(editors).find(k=>proof.ranks[k]===1);
 const first=firstId&&inspect(firstId,p),reason=first&&(first.blocks[0]||first.checks[0]);
 const other=route.other?`‘${topics[t].label}’ 질문에서는 맞는 대안이 없어 ‘${topics[topic].label}’ 답변까지 확인했어요.`:'';
 const topCount=reason?week.questions[topic].models.filter(a=>a.ranks[firstId]===1).length:0;
 const line=reason?`${topCount}개 답변에서 첫 번째인 ${editors[firstId].title} · ${reason.label}`:'';
 return `<div class="routeNote">${other?`<span>${other}</span>`:''}${line?`<span>${line}</span>`:''}<strong>${escapeText(proof.name)}에서 ${position(proof.ranks[id])}로 나온 ${editors[id].title}, 조건에 맞아요.</strong>${proofLine(topic)}</div>`;
 }
function summaryText(m){
 const top=m.choices[0],n=m.answers.length;
 if(!n)return '주간 답변을 표시할 수 없어 편집기별 정책만 비교해요.';
 if(!top)return `현재 조건을 충족하는 편집기를 이 질문의 답변에서 찾지 못했어요.`;
 const i=m.stats[top].best;
 return `${position(i)}로 나온 ${editors[top].title}, 조건에 맞아요.`;
}
function renderComparison(){
 const t=topicOf(prefs),m=analyze(week,params(),t),n=m.answers.length;
 $('#stat').innerHTML=`<div class="statMain"><span>${topics[t].title}</span><strong>${summaryText(m)}</strong></div>
 ${n?`<div class="counts"><div><span>첫 언급에서 충족</span><b>${m.first}<em> / ${n}</em></b></div><div><span>끝까지 보면 충족</span><b>${m.hits}<em> / ${n}</em></b></div></div>`:''}`;
 $('#genLink').href=questionURL(t);$('#measured').textContent=measuredLabel();
 $('#detail').href=`/question/${t}/`;$('#detail').textContent='질문 상세';
 const expanded=$('#lens details')?.open;
 $('#lens').innerHTML=Discovery.summary(week,params(),dataState);
 if(expanded&&$('#lens details'))$('#lens details').open=true;
 $('#comparison').innerHTML=m.sorted.map(id=>{
  const count=m.stats[id].count;
  return `<article class="linkedRow"><button class="compareRow" data-act="result" data-tool="${id}" ${busy?'disabled':''}>${edTitle(id)}<span class="muted">${!n?'자료 없음':count?`답변 ${n}개 중 ${count}개 언급`:'이 질문에서 미언급'}</span><span class="small">${editors[id].summary}</span>${badge(m.states[id].status)}${icon('more')}</button><div class="lineRefs">${Discovery.credit(week,t)}${ext(brandURL(id),editors[id].title+' 원문')}<a href="/editor/${id}/" target="_blank" rel="noreferrer">저장 기준</a></div></article>`;
 }).join('');
}
function why(){
 if(busy){popup("영상 정보를 읽고 있어요.");return}
 const p=params(),t=topicOf(p),m=analyze(week,p,t);
 const list=m.answers.map(a=>{
 const partial=a.listed.map(id=>`<button data-act="result" data-tool="${id}" class="ranked" ${busy?'disabled':''}><span>${position(a.ranks[id])} · ${editors[id].title}</span>${badge(m.states[id].status)}</button>`).join('');
 return `<div class="trow"><strong>${escapeText(a.name)}</strong>${Discovery.credit(week,t)}${partial||'<p class="desc">검사 대상 5개 미언급</p>'}</div>`;
 }).join('');
 openPanel('답변별 검사 근거',`<strong>${topics[t].title}</strong>${proofLine(t)}
 <p class="desc">${desc(p)}</p>
 <h3>${m.answers.length?`첫 언급에서 ${m.first}개, 끝까지 보면 ${m.hits}개 충족`:'저장한 답변이 없어요.'}</h3>
 <p class="desc">질문 하나에 대한 AI별 첫 언급과 전체 답변을 비교했어요. 편집기 5개 중 조건을 충족한 도구가 하나라도 나오면 답변 1개로 계산해요. 테스트하지 않은 도구는 제외하므로 순서가 건너뛸 수 있어요.</p>
 <p class="desc">각 답변에서 조건에 맞는 첫 도구를 골라 가장 자주 뽑힌 편집기를 먼저 보여줘요. 동률이면 전체 언급 수와 가장 이른 등장 순서로 정해요. 적합한 대안이 없으면 다른 질문을 확인해요.</p>${list}
 <button class="soft full" data-act="policy">무료 저장 판정 기준</button>`);
}
render();active();drawTime();renderWatch();syncLabel();
