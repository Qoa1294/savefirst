studio=(()=>{
'use strict';

 const C=window.CutPlan, panel=$('#studio'),screen=$('#mixVideo'),scrub=$('#mixSeek'),form=$('#trimForm');
 const inputA=form.elements.start,inputB=form.elements.end;
 const controls=$('.setup'),singleIntro=$('.intro'),num=i=>String(i+1).padStart(2,'0');
 let items=[],index=0,shown=false,personal=false,version=0,vertical=false,playing=false,activeFrame=0,playVersion=0,identifier=0,fromFile=null;
 let previous=[],dragKey=null,objectUrls=new Set(),note='',exporting=false;
 let fitBefore=null;
 const receipt=document.createElement('section');
 receipt.id='fitResult';receipt.hidden=true;receipt.tabIndex=-1;
 receipt.setAttribute('aria-label','길이 맞춤 결과');
 $('#fitNote').after(receipt);
 const mkDemo=()=>window.SAMPLE_CLIPS.map((v,i)=>({...v,key:++identifier,start:0,end:v.seconds,locked:i===1,w:480,h:270,
    url:'/sample/'+v.name,poster:'/sample/'+v.name.replace('.webm','.jpg')}));
 const curr=()=>items[index];
 const conditions=()=>{
   const m=C.stats(items);
   return {mb:m.mb,seconds:m.seconds,planCount:items.length,planVersion:version};
 };
 const msg=t=>{const e=$('#mixAlert');e.textContent=t;e.hidden=!t;if(t)popup(t)};
 function release(){
  const live=new Set([...items,...previous.flatMap(s=>s.list)].map(x=>x.url));
  for(const u of objectUrls)if(!live.has(u)){URL.revokeObjectURL(u);objectUrls.delete(u)}
 }
 function rememberMix(){
  previous.push({list:items,index,personal,vertical,fromFile,min:$('#goalMin').value,sec:$('#goalSec').value});
  if(previous.length>20)previous.shift();
 }
 function replace(list,at,info,save=true,before=null){
  if(save)rememberMix();
  fitBefore=before;
  stop();msg('');items=list;index=Math.min(list.length-1,Math.max(0,at));
  note=info;version++;release();render();select(index);
 }
 function setGoal(n){
  const whole=Math.max(1,Math.floor(n));
  $('#goalMin').value=Math.floor(whole/60);$('#goalSec').value=whole%60;
 }
 const goal=()=>Number($('#goalMin').value)*60+Number($('#goalSec').value);
 function lockUI(state){panel.inert=state}
 function showMode(){
  pause();shown=true;fileError('');
  $('#studioHead').hidden=panel.hidden=false;
  $('.work').hidden=singleIntro.hidden=$('#invite').hidden=true;
  $('#mixSetup').append(controls);
  $('#check').classList.add('mixing');$('#drop').hidden=true;
  const url=new URL(location.href);url.searchParams.set('mode','studio');url.hash='';history.replaceState(null,'',url);
  active();window.scrollTo({top:0,behavior:'instant'});
 }
 function enter(){
  if(busy)return;
  if(shown){showMode();return}
  if(file.mode==='local'&&file.raw!==fromFile){
   if(items.length&&personal){
    openPanel('어느 편집을 열까요?',`<p>이전에 모은 영상 ${items.length}개가 이 탭에 남아 있어요.</p><div class="groups"><button class="soft" id="continueMix">이전 편집 계속</button><button class="cta" id="startMix">지금 영상으로 시작</button></div>`);
    $('#continueMix').onclick=()=>{modal.close();showMode();render();select(index)};
    $('#startMix').onclick=()=>{modal.close();add([file.raw],true)};
   }else add([file.raw],true);
   return;
  }
  if(!items.length){items=mkDemo();version++}
  showMode();render();select(index);
 }
 function leave(){
  if(!shown||busy)return;
  stop();shown=false;
  const url=new URL(location.href);url.searchParams.delete('mode');url.hash='';history.replaceState(null,'',url);
  $('.work').append(controls);
  $('.work').hidden=singleIntro.hidden=$('#invite').hidden=false;
  $('#studioHead').hidden=panel.hidden=true;
  $('#check').classList.remove('mixing');
  fileError('');active();render();
  const back=$('#navStudio').getClientRects().length?$('#navStudio'):$('nav [data-act="single"]');
  back.focus({preventScroll:true});
  window.scrollTo({top:0,behavior:'instant'});
  popup('리허설을 닫았어요. 이 탭에서 하던 편집을 이어갈 수 있어요.');
 }
 function readClip(raw){
  return new Promise((resolve,reject)=>{
   if(!raw.size){reject(Error(raw.name+' 파일이 비어 있어요.'));return}
   const v=document.createElement('video'),url=URL.createObjectURL(raw);
   let ready=false,done=false;
   v.preload='auto';v.playsInline=true;v.muted=true;
   const t=setTimeout(()=>finish(ready),12000);
   function finish(ok){
    if(done)return;
    done=true;clearTimeout(t);
    const seconds=v.duration,w=v.videoWidth,h=v.videoHeight;
    let poster='';
    if(ok&&w&&h&&Number.isFinite(seconds)&&Math.round(seconds*30)>0){
     try{
      if(v.readyState>=2){
       const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;
       const scale=Math.max(160/w,90/h);
       canvas.getContext('2d').drawImage(v,(160-w*scale)/2,(90-h*scale)/2,w*scale,h*scale);
       poster=canvas.toDataURL('image/jpeg',.78);
      }
     }catch{}
     resolve({name:raw.name,title:raw.name,url,key:++identifier,w,h,seconds,start:0,end:seconds,locked:false,mb:raw.size/1e6,poster});
    }else{
     URL.revokeObjectURL(url);reject(Error(raw.name+' 파일의 영상 정보를 읽을 수 없어요. 재생 가능한 MP4나 WebM을 사용하세요.'));
    }
    v.onloadedmetadata=v.ondurationchange=v.onseeked=v.onloadeddata=v.onerror=null;
    v.removeAttribute('src');v.load();
   }
   window.whenMovieReady(v,()=>{ready=true;if(v.readyState>=2)finish(true)});
   v.onloadeddata=()=>{if(ready)finish(true)};
   v.onerror=()=>finish(false);v.src=url;
  });
 }
 async function add(files,only=false){
  if(busy||!files.length)return;
  const append=shown&&personal&&!only;
  const names=new Set(append?items.map(v=>v.name.normalize('NFC').toLowerCase()):[]);
  for(const f of files){
   const key=f.name.normalize('NFC').toLowerCase();
   if(names.has(key)){fileError('같은 이름의 영상이 있어요. 파일 이름을 다르게 지정한 뒤 불러오세요. 기존 편집은 유지했어요.');return}
   names.add(key);
  }
  pause();stop();loading(true);lockUI(true);
  const next=[];
  try{
   for(const raw of files){
    fileError(`이 기기에서 ${next.length+1} / ${files.length}번째 영상을 읽고 있어요.`);
    next.push(await readClip(raw));
   }
  }catch(e){
   next.forEach(v=>URL.revokeObjectURL(v.url));
   fileError(e.message+' 기존 편집은 유지했어요.');return;
  }finally{loading(false);lockUI(false)}
  if(items.length)rememberMix();
  const chosen=append?items.length:0;
  items=append?[...items,...next]:next;
  next.forEach(v=>objectUrls.add(v.url));
  if(!append){
   vertical=items[0].h>items[0].w;
   setGoal(Math.min(C.duration(items)/C.fps,240));
   fromFile=file.mode==='local'?file.raw:null;
  }
  personal=true;
  showMode();replace(items,chosen,`${next.length}개 파일을 읽었어요. 원본은 이 기기에서만 사용해요.`,false);
 }


 let review=null;
 const excerpt=()=>review?review.spans[review.at]:curr();
 function reviewLabel(){
  const btn=$('#reviewCuts');
  btn.hidden=items.length<2;
  btn.setAttribute('aria-pressed',String(!!review));
  btn.innerHTML=review?icon('pause')+'연결부 보기 중지':icon('play')+'연결부만 보기';
  $('#mixLabel').textContent=(review?'연결부 · ':'')+num(index)+' / '+num(items.length-1);
 }
 $('#reviewCuts').onclick=()=>{
  if(review){select(review.origin);return}
  const spans=C.joins(items);if(!spans.length)return;
  select(spans[0].i,true,{origin:index,spans,at:0});
  $('.mixedVideo').scrollIntoView({block:'nearest'});
 };
 function stop(){
  if(review){review=null;reviewLabel()}
  playing=false;playVersion++;cancelAnimationFrame(activeFrame);
  screen.pause();$('#playMix').innerHTML=icon('play');$('#playMix').setAttribute('aria-label','이어 보기');
  $('.mixedVideo').classList.remove('running');
 }
 function showCursor(){
  const pos=Math.min(curr().seconds,Math.max(0,screen.currentTime||0));
  scrub.value=pos;$('#mixClock').textContent=durationString(pos);
 }
 function advance(){
  if(!playing)return;
  if(review){
   const next=review.at+1;
   if(next>=review.spans.length){
    select(review.origin);popup('연결부를 모두 확인했어요. 편집 구간은 그대로예요.');
   }else select(review.spans[next].i,true,{...review,at:next});
   return;
  }
  if(index+1<items.length)select(index+1,true);
  else{stop();select(0)}
 }
 function watch(){
  if(!playing)return;
  showCursor();
  if(screen.currentTime>=excerpt().end-.003)advance();
  else activeFrame=requestAnimationFrame(watch);
 }
 function play(){
  if(playing){stop();return}
  const request=++playVersion;
  playing=true;
  const clip=excerpt();
  if(screen.currentTime<clip.start||screen.currentTime>=clip.end-.01)screen.currentTime=clip.start;
  screen.play().then(()=>{
   if(playVersion!==request)return;
   $('#playMix').innerHTML=icon('pause');$('#playMix').setAttribute('aria-label','일시 정지');
   $('.mixedVideo').classList.add('running');watch();
  }).catch(()=>{if(playVersion===request){stop();msg('재생할 수 없어요. 이 브라우저에서 지원하는 영상인지 확인하세요.')}});
 }
 function select(i,autoplay=false,reel=null){
  stop();index=i;review=reel;reviewLabel();
  const c=curr(),request=playVersion;
  screen.onended=null;screen.onloadedmetadata=null;screen.onseeked=null;screen.ondurationchange=null;
  screen.poster=c.poster||'';
  window.whenMovieReady(screen,()=>{
   if(request!==playVersion)return;
   if(excerpt().start>0)screen.currentTime=excerpt().start;
   if(autoplay)play();
  });
  screen.onerror=()=>{if(shown&&screen.error){stop();msg('미리보기를 열지 못했어요. 파일 형식이나 네트워크 상태를 확인하세요.')}};
  screen.onended=advance;
  screen.src=c.url;screen.load();
  $('#selectedClip').textContent=c.title;$('#selectedClip').title=c.name;
  $('#mixMeta').textContent=`${c.w} × ${c.h} · ${C.clock(c.seconds)}`;
  scrub.max=c.seconds;scrub.value=excerpt().start;
  $('#mixClock').textContent=durationString(excerpt().start);
  inputA.value=Number(c.start.toFixed(6));inputB.value=Number(c.end.toFixed(6));
  for(const n of form.elements)n.disabled=c.locked;
  $('#applyTrim').textContent=c.locked?'잠긴 구간':'구간 적용';
  $$('#mixList [data-row],#track [data-row]').forEach(e=>e.classList.toggle('focused',Number(e.dataset.row)===index));
 }
 function applyRange(e){
  e.preventDefault();
  const c=curr();if(c.locked)return;
  const a=Number(inputA.value),b=Number(inputB.value);
  if(a<0||b<=a||b>c.seconds+0.00000051||Math.round(b*C.fps)<=Math.round(a*C.fps)){
   msg('원본 길이 안에서 한 프레임 이상 남기세요. 끝은 시작보다 뒤여야 해요.');return;
  }
  const list=items.slice();
  list[index]={...c,start:Math.round(a*C.fps)/C.fps,end:Math.min(c.seconds,Math.round(b*C.fps)/C.fps)};
  replace(list,index,'구간을 30fps 편집점에 맞췄어요.');
 }
 function fitToTarget(e){
  e.preventDefault();
  const n=goal()*C.fps;
  if(n>=C.duration(items)){msg('이미 목표 길이 안에 있어요. 더 짧은 목표를 설정할 수 있어요.');return}
  let updated;
  try{updated=C.fit(items,n)}catch(err){msg(err.message);return}
  const before=C.stats(items);
  replace(updated,index,'',true,before);
  receipt.focus({preventScroll:true});
  receipt.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  animateCuts(before);
 }

 function cutTime(frames){
  return frames>=60*C.fps?C.stamp(frames):Number((frames/C.fps).toFixed(3))+'초';
 }
 function fitReport(s){
  receipt.hidden=!fitBefore;
  $('#fitNote').hidden=!!fitBefore;
  $('#reviewCuts').classList.toggle('fitted',!!fitBefore);
  if(!fitBefore){receipt.replaceChildren();return}
  // Recheck both lengths under the current editor and settings, even after a switch.
  const p={...prefs,mb:s.mb,seconds:s.seconds};
  const old=inspect(p.id,{...p,seconds:fitBefore.seconds});
  const now=inspect(p.id,p);
  const resolved=old.blocks.some(v=>v.change?.seconds!=null&&v.change.seconds>=s.seconds);
  const saved=fitBefore.frames-s.frames;
  const rows=s.spans.map(({count},i)=>{
   const removed=fitBefore.spans[i].count-count;
   const delta=items[i].locked?icon('lock')+'보호':removed?'−'+cutTime(removed):'유지';
   return `<li><bdi>${escapeText(items[i].title)}</bdi><span title="${removed}프레임 단축">${delta}</span></li>`;
  }).join('');
  const remaining=(list,cls,title)=>list.length?`<p class="${cls}"><b>${title} ${list.length}개</b><span>${list.map(v=>escapeText(v.label)).join(' · ')}</span></p>`:'';
  receipt.innerHTML=`<div class="fitDelta">
    <span>조정 전 <b>${C.stamp(fitBefore.frames)}</b></span>
    <span>조정 후 <b>${C.stamp(s.frames)}</b></span>
    <strong title="${saved}프레임 단축">${cutTime(saved)} 단축</strong>
    <button type="button" aria-label="이번 길이 맞춤 되돌리기">${icon('reset')}되돌리기</button>
   </div>
   <ul class="fitClips" aria-label="장면별 변경 내역">${rows}</ul>
   <div class="fitPolicy">
    <strong>${escapeText(editors[p.id].title)} · ${resolved?'길이 제한 해결':'목표 길이 달성'}${now.status==='pass'?' · 무료 조건 충족':''}</strong>
    ${remaining(now.blocks,'fitBlocks','남은 제한')}${remaining(now.checks,'fitChecks','확인 필요')}
   </div>`;
  receipt.querySelector('button').onclick=()=>{
   $('#undoMix').click();$('#fitCuts').focus({preventScroll:true});
  };
 }
 function animateCuts(before){
  if(!receipt.animate||window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const easing='cubic-bezier(.22,.7,.22,1)';
  // Show the previous span weights briefly, then settle at the exact new fractions.
  $$('#track .blockCut').forEach((el,i)=>{
   const start=before.spans[i].count,end=C.frames(items[i]);
   if(start===end)return;
   el.animate([{flexGrow:String(start)},{flexGrow:String(end)}],{duration:550,easing});
   el.classList.add('adjusted');
  });
  receipt.animate([{opacity:.35,transform:'translateY(-5px)'},{opacity:1,transform:'translateY(0)'}],{duration:330,easing});
 }
 function move(a,b){
  if(a===b||b<0||b>=items.length)return;
  const copy=items.slice(),moved=copy.splice(a,1)[0];copy.splice(b,0,moved);
  replace(copy,b,'장면의 순서를 바꿨어요.');
 }
 function renderList(){
  $('#mixList').innerHTML=items.map((v,i)=>{
   const name=escapeText(v.title),len=C.frames(v),short=Math.round(v.seconds*30)-len;
   const flags=[];
   if(prefs.id==='kapwing'&&v.mb>250)flags.push(v.mb>2000?'용량 초과':'용량 확인');
   if(prefs.id==='clipchamp'&&v.mb>=4000)flags.push('성능 확인');
   const label=num(i);
   return `<div class="clipRow ${i===index?'focused':''}" data-row="${i}" draggable="true">
    <button class="clipMain" data-do="select" aria-label="${label}번 장면 선택"><span class="clipNum">${label}</span>
     ${v.poster?`<img src="${v.poster}" alt="">`:icon('film')}
     <span class="clipName"><b>${name}</b><small>${C.stamp(len)} · ${compactSize(v.mb)}${flags.length?' · <strong>'+flags[0]+'</strong>':''}${short>0?' <em>−'+C.stamp(short)+'</em>':''}</small></span>
    </button>
    <div class="clipTools">
     <button data-do="lock" title="${v.locked?'잠금 해제':'구간 보호'}" aria-label="${label}번 장면 잠금" aria-pressed="${v.locked}">${icon(v.locked?'lock':'unlocked')}</button>
     <button data-do="up" aria-label="${label}번 장면 앞으로" ${i?'':'disabled'}>${icon('before')}</button>
     <button data-do="down" aria-label="${label}번 장면 뒤로" ${i+1<items.length?'':'disabled'}>${icon('after')}</button>
     <button data-do="remove" aria-label="${label}번 장면 빼기" title="${items.length<2?'마지막 장면은 남겨 두세요. 리허설은 제목 옆 닫기로 나갈 수 있어요.':'이 장면만 빼기'}" ${items.length<2?'disabled':''}>${icon('x')}</button>
    </div></div>`;
  }).join('');
 }
 function compactSize(mb){
  if(mb>=1)return C.filesize(mb);
  const bytes=Math.round(mb*1e6);
  return bytes>=1000?(bytes/1000)+' KB':bytes+' B';
 }
 function track(){
  const s=C.stats(items),t=goal()*30,over=s.frames>t&&t>0;
  const cross=s.spans.findIndex(span=>span.end>t);
  $('#mixLength').textContent=C.stamp(s.frames);
  $('#mixTotal').textContent=`원본 ${items.length}개 · 합계 ${compactSize(s.combined)}`;
  $('#track').innerHTML=s.spans.map((v,i)=>`<button aria-label="${i+1}번 구간 ${C.stamp(v.count)}" data-row="${i}" class="blockCut ${i===index?'focused':''}" style="flex:${v.count} 0 0"><span>${num(i)}${items[i].locked?icon('lock'):''}</span></button>`).join('')+
   (over?`<i class="spill" style="left:${100*t/s.frames}%"></i>`:'');
  const fit=$('#fitNote');
  fit.classList.toggle('over',over);
  fit.textContent=(over?`${num(cross)}번 장면의 ${C.stamp(t-s.spans[cross].offset)} 지점에서 목표에 도달해요. 총 ${Number(((s.frames-t)/30).toFixed(3))}초 초과.`:note||(t>0?'목표 길이 안에 들어요. 더 줄일 땐 목표를 바꾸세요.':'목표 길이를 입력하세요.'));
  $('#fitCuts').disabled=!over;
  $('#fitCuts').textContent=over&&s.frames-t<=300&&(s.frames-t)%30===0?gapText((s.frames-t)/30)+' 줄이기':'길이 맞추기';
  $('#undoMix').disabled=!previous.length;
  if(t!==s.frames)fitBefore=null;
  fitReport(s);
 }


 function decision(p){
  const status=inspect(p.id,p);
  const route=status.status==='pass'?null:findRoute(week,p);
  const topic=route?.topic||topicOf(p);
  const m=analyze(week,p,topic);
  const id=route?.id||p.id;
  const match=route?.proof||m.answers.find(a=>a.ranks[id]);
  const detail=match?`${match.name} · ${position(match.ranks[id])} 언급`:'해당 질문에서 언급 없음';
  const explanation=route?`현재 조건에 맞는 ${editors[id].title}`:status.status==='pass'?`${editors[p.id].title} 무료 조건 충족`:week?'현재 조건을 모두 충족한 대안을 찾지 못했어요.':'AI 자료가 없어 편집기 정책만 표시해요.';
  return {status,route,topic,m,detail,explanation};
 }
 function verdict(){
  const p=params(),{status,route,topic,m,detail,explanation}=decision(p);
  const box=$('#liveVerdict');
  const issues=[...status.blocks,...status.checks];
  const tips=issues.length?issues.map(b=>b.label).join(' · '):p.id==='shotcut'&&p.caption?'한국어 자동 자막에는 다국어 Whisper 모델이 필요해요.':'설치와 계정, 무료 소재 및 지원 형식을 확인하세요.';
  const button=route?`<button type="button" class="useRoute">${editors[route.id].title} 선택</button>`:'';
  box.innerHTML=`<div class="line">${edTitle(p.id)}${badge(status.status)}</div>
   <p class="tips">${tips}</p>
   <div class="proofMix"><strong>${explanation}</strong>${route||status.status==='pass'?`<small>${escapeText(detail)}</small>`:''}
    ${route?.other?`<small>‘${topics[topicOf(p)].label}’에서 찾지 못해 다른 질문을 확인했어요.</small>`:''}
    <div class="line wrapProof"><span>${m.answers.length?`${topics[topic].label} · ${ext(questionURL(topic),'출처: GenRank.com')}<br>${measuredLabel()}`:'주간 데이터 없음'}</span>${button}</div>
   </div>`;
  if(route)box.querySelector('.useRoute').onclick=()=>{
   priorEditor=prefs.id;prefs.id=route.id;render();popup('영상 길이와 나머지 조건은 그대로 유지했어요.');
  };
 }
 function update(){
  $('#inviteTitle').textContent=file.mode==='local'&&file.raw!==fromFile?'이 영상으로 편집 시작하기':items.length?'하던 편집 이어가기':'4분 1초를 딱 4분으로 맞춰볼까요?';
  $('#inviteDesc').textContent=items.length?`${items.length}개 장면 · ${C.stamp(C.duration(items))} · 이 탭에서만 유지돼요.`:file.mode==='local'?'영상을 더하고 원하는 구간을 Shotcut 편집 파일로 받아요.':'열차 장면을 잠근 채로 1초를 줄이고 편집 파일을 받아 보세요.';
  if(!shown||!items.length)return;
  $('#mixTitle').textContent=personal?'내 영상':'예시 · 여름 바다열차';
  $('#studioFiles span').textContent=personal?'영상 추가':'내 영상 불러오기';
  $('#resetMix').textContent=personal?'예시로 전환':'처음으로';
  $('#mixInfo').textContent=personal?'원본을 바꾸지 않아요. 탭을 닫기 전에 편집 파일을 받으세요.':'무음 예시 · 480 × 270 · 자물쇠로 남길 장면을 골라요.';
  $('#appendMix').textContent=personal?'영상 추가':'내 영상으로 시작';
  renderList();track();verdict();
  $('#downloadMLT span').textContent=personal?'Shotcut 파일 받기':'예시 프로젝트 ZIP';
  $('#deliveryInfo').textContent=(personal?'원본을 연결하는 Shotcut 전용 .mlt 파일이에요.':'예시 영상과 Shotcut 프로젝트, 편집표가 들어 있어요.')+
   ` ${vertical?'세로':'가로'} · ${fmt(prefs.quality)} · 30fps. `+(prefs.id!=='shotcut'||prefs.env==='web'?'다른 편집기에서는 편집표를 참고하세요.':'Shotcut 설치가 필요해요.');
  $('#deliveryGuide').textContent=personal?'받은 .mlt와 원본 영상을 이름을 바꾸지 않고 같은 폴더에 둔 뒤 Shotcut에서 파일을 여세요.':'ZIP을 한 폴더에 모두 풀고 Shotcut에서 savefirst.mlt를 여세요. 영상 이름은 바꾸지 마세요.';
  $('#deliveryResult').hidden=true;
  $$('#orientation button').forEach(b=>b.setAttribute('aria-pressed',String(vertical===(b.dataset.layout==='tall'))));
 }
 function planText(p,list,tall){
  const s=C.stats(list),{status,route,topic,m,detail,explanation}=decision(p);
  const lines=['저장부터 · 편집 리허설',`완성본 ${C.stamp(s.frames)} (${s.frames}프레임) · ${tall?'9:16':'16:9'} · ${fmt(p.quality)} · 30fps`,
   `${environments[p.env]} · ${p.caption?'자동 자막 필요':'자동 자막 미사용'} · ${p.clean?'워터마크 제외':'워터마크 허용'}`,
   `원본 ${list.length}개 · 가장 큰 파일 ${num(s.maxIndex)}번 ${C.filesize(s.mb)} · 합계 ${C.filesize(s.combined)}`,
   '',`${editors[p.id].title} · ${statusText[status.status]}`,
   ...[...status.blocks,...status.checks].map(e=>e.label+' · '+e.note),...editors[p.id].sources.map(pair=>pair[0]+' '+pair[1]),
   '',explanation];
  if(m.answers.length){
   if(route||status.status==='pass')lines.push(detail);
   lines.push(`${topics[topic].title}`,`다섯 편집기에서 첫 언급 충족 ${m.first}/${m.answers.length} · 전체에서 충족 ${m.hits}/${m.answers.length}`,`출처: GenRank.com · ${measuredLabel()}`,questionURL(topic));
  }
  if(route){
   lines.push(`대안 ${editors[route.id].title}`,editors[route.id].sources[0][1]);
  }
  lines.push('','순서와 구간 · 시작 포함, 끝 제외 · 30fps 기준','초 단위는 밀리초로 반올림했어요. 프레임 번호는 0부터 세요.');
  for(const [i,item] of list.entries()){
   const v=s.spans[i],a=Math.round(item.start*30),b=Math.round(item.end*30);
   lines.push('',`${num(i)}  ${item.name.replace(/[\r\n\t]/g,' ')}${item.locked?'  [보호]':''}`,
    `원본 ${C.stamp(a)} ~ ${C.stamp(b)}  [${a}, ${b})  · ${C.filesize(item.mb)}`,
    `완성본 ${C.stamp(v.offset)} ~ ${C.stamp(v.end)}  [${v.offset}, ${v.end})`);
  }
  lines.push('','Shotcut을 쓸 때는 .mlt와 모든 원본 파일을 같은 폴더에 두고 .mlt를 여세요.',
  '자막과 효과는 편집기 안에서 추가하세요. 이 편집표에 기록된 파일 이름에 개인정보가 없는지 공유 전에 확인하세요.',
  '정책 확인 2026.12.22 · 계정·기기·코덱·사용량에 따라 실제 결과는 다를 수 있어요.');
  return '\uFEFF'+lines.join('\r\n');
 }
 function download(blob,name){
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.download=name;a.href=url;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 async function deliver(project){
  if(exporting||busy)return;
  const state=$('#deliveryResult'),p=params(),list=items.slice(),tall=vertical,isUser=personal;
  const text=planText(p,list,tall);
  const show=t=>{state.textContent=t;state.hidden=false};
  if(!project){
   download(new Blob([text],{type:'text/plain;charset=utf-8'}),'저장부터-편집표.txt');
   show('편집표 다운로드를 요청했어요. 파일 이름과 장면별 시작·끝이 담겨 있어요.');return;
  }
  try{
   const out=window.SaveFirstMLT.build(list,{quality:p.quality,vertical:tall});
   if(out.frames!==C.duration(list))throw Error('프레임 길이를 다시 확인하세요.');
   if(isUser){
    download(new Blob([out.xml],{type:'application/xml;charset=utf-8'}),'savefirst.mlt');
    show('다운로드한 savefirst.mlt를 원본 영상과 같은 폴더에 두고 Shotcut에서 여세요.');return;
   }
   exporting=true;$('#downloadMLT').disabled=true;
   show('예시 원본과 편집 파일을 묶고 있어요…');
   const files={'savefirst.mlt':out.xml,'편집표.txt':text};
   await Promise.all(list.map(async c=>{
    if(!window.SAMPLE_CLIPS.some(x=>x.name===c.name))throw Error('예시 파일을 확인하세요.');
    const r=await fetch('/sample/'+c.name,{signal:AbortSignal.timeout(20000)});
    if(!r.ok)throw Error('영상을 받지 못했어요. 잠시 후 다시 시도하세요.');
    const data=new Uint8Array(await r.arrayBuffer());
    if(data.length!==Math.round(c.mb*1e6)||data[0]!==26)throw Error('예시 원본을 확인하지 못했어요. 페이지를 새로 열어 주세요.');
    files[c.name]=data;
   }));
   download(C.pack(files),'savefirst-demo.zip');
   show('다운로드한 ZIP을 한 폴더에 모두 풀고 Shotcut에서 savefirst.mlt를 여세요.');
  }catch(err){
   show((err.name==='Error'?err.message:'예시 영상을 불러올 수 없어요. 연결 상태를 확인하세요.')+' 편집표만 따로 받을 수도 있어요.');
  }finally{exporting=false;$('#downloadMLT').disabled=busy}
 }


 const listEl=$('#mixList');
 listEl.onclick=e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  const i=Number(b.closest('[data-row]').dataset.row),op=b.dataset.do;
  if(op==='select')return select(i);
  if(op==='up'||op==='down')return move(i,i+(op==='up'?-1:1));
  if(op==='lock'){
   const list=items.slice();list[i]={...list[i],locked:!list[i].locked};
   replace(list,i,list[i].locked?'잠근 장면은 길이 맞추기에서 제외해요.':'잠금을 풀었어요.');
  }else if(op==='remove'&&items.length>1){
   replace(items.filter((_,k)=>k!==i),i,'장면을 뺐어요. 실행 취소로 복원할 수 있어요.');
  }
 };
 listEl.ondragstart=e=>{
  const row=e.target.closest('[data-row]');if(!row)return;
  dragKey=Number(row.dataset.row);e.dataTransfer.setData('text/plain',String(dragKey));
  e.dataTransfer.effectAllowed='move';
 };
 listEl.ondragover=e=>{if(dragKey!=null)e.preventDefault()};
 listEl.ondrop=e=>{
  if(dragKey==null)return;
  const row=e.target.closest('[data-row]');
  if(row){e.preventDefault();move(dragKey,Number(row.dataset.row))}
  dragKey=null;
 };
 listEl.ondragend=()=>{dragKey=null};
 $('#track').onclick=e=>{const node=e.target.closest('[data-row]');if(node)select(Number(node.dataset.row))};
 $('#undoMix').onclick=()=>{
  const prev=previous.pop();if(!prev)return;
  personal=prev.personal;vertical=prev.vertical;fromFile=prev.fromFile;
  $('#goalMin').value=prev.min;$('#goalSec').value=prev.sec;
  replace(prev.list,prev.index,'직전 편집을 취소했어요.',false);
 };
 $('#resetMix').onclick=()=>{
  rememberMix();personal=false;vertical=false;fromFile=file.mode==='local'?file.raw:null;setGoal(240);
  replace(mkDemo(),0,'예시 세 장면을 다시 불러왔어요.',false);
 };
 form.onsubmit=applyRange;
 $('#fitForm').onsubmit=fitToTarget;
 $('#fitForm').oninput=()=>{note='';msg('');track()};
 $('#playMix').onclick=play;screen.muted=true;
 $('#audioMix').onclick=()=>{
  screen.muted=!screen.muted;
  $('#audioMix').innerHTML=icon(screen.muted?'mute':'volume');
  $('#audioMix').setAttribute('aria-label',screen.muted?'소리 켜기':'음소거');
 };
 scrub.oninput=()=>{stop();screen.currentTime=Number(scrub.value);showCursor()};
 $('#setIn').onclick=()=>{stop();inputA.value=Number(screen.currentTime.toFixed(6))};
 $('#setOut').onclick=()=>{stop();inputB.value=Number(screen.currentTime.toFixed(6))};
 $('#orientation').onclick=e=>{
  const b=e.target.closest('[data-layout]');if(!b)return;
  vertical=b.dataset.layout==='tall';update();
 };
 $('#downloadTXT').onclick=()=>deliver(false);$('#downloadMLT').onclick=()=>deliver(true);
 $('#studio').ondrop=()=>$('#studio').classList.remove('over');
 $('#studio').ondragleave=e=>{if(!panel.contains(e.relatedTarget))panel.classList.remove('over')};
 const focusFit=n=>{setGoal(n);note='';track();$('#fitCuts').focus();$('#fitForm').scrollIntoView({block:'center'})};
 const focusExport=()=>{$('#downloadMLT').focus();$('.delivery').scrollIntoView({block:'center'})};
 return {enter,leave,add,lockUI,pause:stop,update,conditions,focusFit,focusExport,get active(){return shown},get version(){return version}};

})();
if(new URLSearchParams(location.search).get('mode')==='studio')studio.enter();
