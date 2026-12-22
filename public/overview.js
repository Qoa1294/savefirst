
'use strict';
// The Worker and the browser use the same decision and markup for the initial example.
const SaveFirstOverview=(()=>{
 const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const text={pass:'무료 가능',check:'확인 필요',block:'조건 미충족'};
 const subject=id=>['kapwing','shotcut'].includes(id)?'이':'가';
 const paths={pass:'M4 12l5 5L20 6',block:'M6 6l12 12M6 18L18 6',check:'M12 5v8m0 5h.01'};
 const mark=type=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[type]}"/></svg>`;
 const rank=n=>({1:'첫 번째',2:'두 번째',3:'세 번째',4:'네 번째',5:'다섯 번째'}[n]||n+'번째');
 function initial(search){
  const q=search?.get('q'),topic=Object.hasOwn(topics,q)?q:'captions';
  const id=search?.get('editor');
  return {id:Object.hasOwn(editors,id)?id:'kapwing',env:'any',quality:1080,seconds:241,mb:180,clean:true,topic,caption:topic==='captions',example:true};
 }
 function view(w,p,previous){
  const m=analyze(w,p),picked=m.states[p.id],ok=picked.status==='pass';
  const route=ok?null:findRoute(w,p);
  const second=route?.id||(ok&&previous!==p.id&&Object.hasOwn(editors,previous)?previous:null);
  const columns=second?[p.id,second]:[p.id];
  const size=columns.some(id=>m.states[id].items.some(i=>i.field==='size'&&i.type!=='pass'))||p.mb>=4000;
  const rows=['length','quality','clean',...(p.caption?['caption']:[]),...(size?['size']:[]),...(p.env!=='any'?['env']:[])];
  const options=ok||route?[]:oneChange(w,p);
  return {m,picked,route,columns,rows,options};
 }
 function verdict(id,field,r,p){
  const entries=r.items.filter(i=>i.field===field);
  const item=entries.find(i=>i.type==='block')||entries.find(i=>i.type==='check')||entries[0];
  if(item){
   if(field==='length'&&id==='kapwing'&&item.type==='block'){
    const gap=gapText(p.seconds-240);
    return {...item,brief:gap.length<=7?gap+' 초과':item.brief};
   }
   if(id==='clipchamp'&&field==='length'&&p.mb>=4000&&p.seconds<=600)return {type:'pass',brief:'10분 이내',note:item.note};
   return item;
  }
  if(field==='env')return {type:'pass',brief:p.env==='web'?'웹 사용':'설치 후 이용',note:'선택한 작업 환경을 지원해요.'};
  if(id==='vrew'&&['length','size'].includes(field))return {type:'check',brief:'한도 확인',note:'무료판의 파일별 제한을 확인하세요.'};
  if(field==='size'&&id==='clipchamp')return {type:p.mb>=4000?'check':'pass',brief:p.mb>=4000?'성능 확인':'권장 범위',note:'4GB 이상은 기기 성능을 확인하세요.'};
  return {type:null,brief:'기기별 차이',note:'사용할 기기의 성능과 원본의 지원 형식을 확인하세요.'};
 }
 const bars=(n,pass,label)=>`<div class="answerScore"><span>${label}</span><div aria-hidden="true" class="ticks">${n<=24?Array.from({length:n},(_,i)=>`<i${i<pass?' class="lit"':''}></i>`).join(''):`<i class="continuous" style="--pct:${(pass/n*100).toFixed(3)}%"></i>`}</div><b>${pass}<small> / ${n}</small></b></div>`;
 function render(w,p,state,previous){
  const {m,picked,route,columns,rows,options}=view(w,p,previous);
  const n=m.answers.length,topic=topicOf(p),title=editors[p.id].title;
  const quality=p.quality===2160?'4K':p.quality+'p';
  const summary=picked.status==='pass'?`${title} · 무료 조건 충족`:picked.status==='block'?`${title} · 저장 제한 ${picked.blocks.length}개`:`${title} · 확인 필요 ${picked.checks.length}개`;
  const names={length:'영상 길이',quality:quality,clean:p.clean?'로고 없이':'로고 허용',caption:'자동 자막',size:'파일 용량',env:environments[p.env]};
  const head=columns.map((id,i)=>`<th scope="col"><button data-act="result" data-tool="${id}" type="button" aria-label="${editors[id].title} 상세 검사"><span class="brandRow"><i class="mk ${id}" aria-hidden="true"></i>${editors[id].title}</span><small data-status="${m.states[id].status}">${i&&!route?'이전 선택':text[m.states[id].status]}</small></button></th>`).join('');
  const body=rows.map(f=>{
   const cells=columns.map(id=>{
    const v=verdict(id,f,m.states[id],p);
    return `<td title="${esc(v.note)}"><span class="testCell" data-status="${v.type||'other'}">${v.type?`<span class="srOnly">${text[v.type]} · </span>`:''}${v.type?mark(v.type):''}${esc(v.brief)}</span></td>`;
   }).join('');
   return `<tr><th scope="row">${names[f]}</th>${cells}</tr>`;
  }).join('');
  const example=p.example?'예시 영상':p.manual?'직접 입력':'내 영상';
  let hint='',action='';
  if(route){
   const id=route.id,ed=editors[id].title;
   const origin=route.other?`‘${topics[route.topic].label}’에서 찾은 대안 · `:'';
   const first=Object.keys(editors).find(k=>route.proof.ranks[k]===1);
   const model=esc(route.proof.name),where=rank(route.proof.ranks[id]);
   if(!route.other&&first&&first!==id&&m.states[first].status!=='pass'){
    hint=`${model} 답변의 첫 언급은 ${editors[first].title}. ${where}로 나온 <b>${ed}</b>${subject(id)} 조건에 맞아요.`;
   }else hint=`${origin}${model} 답변에서 ${where}로 나온 <b>${ed}</b>${subject(id)} 조건에 맞아요.`;
   action=`<button class="cta" type="button" data-act="applyRoute" data-tool="${id}">${ed} 선택</button>`;
  }else if(picked.status==='pass'){
   hint=m.stats[p.id].count?`이 질문의 답변 ${n}개 중 ${m.stats[p.id].count}개에 <b>${title}</b> 관련 내용이 있어요.`:`<b>${title}</b> 무료 정책 기준을 통과했어요.${n?' 이 질문에서는 언급되지 않았어요.':''}`;
   action='<button type="button" class="cta" data-act="openGuide">무료 저장 순서 보기</button>';
  }else{
   hint=!n?'AI 자료를 불러올 수 없어 무료 정책만 표시해요.':options.length?'선택한 조건을 모두 충족하는 대안이 없어요. 설정 하나를 바꿔 비교해 보세요.':'검사한 AI 답변에서 모든 조건을 충족한 대안을 찾지 못했어요.';
   action=options.length?'<button type="button" class="cta" data-act="showChanges">바꿀 조건 비교</button>':'<button type="button" class="cta" data-act="openGuide">확인 방법 보기</button>';
  }
  const lens=n&&typeof Discovery!=='undefined'?Discovery.contrast(w,p):null;
  const plus=lens&&!lens.equal&&lens.chosen!==lens.best;
  const compact=plus?`${topics[lens.best.topic].label} 질문은 ${lens.best.hits}/${lens.best.answers.length}개 충족`:'질문 4개 비교';
  const scores=n?`<div class="scoreBox">
    <div class="proofHead"><strong>GenRank <span>· ${topics[topic].label} 답변 ${n}개</span></strong><button type="button" data-act="why">답변별 근거</button></div>
    <div class="measures">${bars(n,m.first,'첫 언급에서 충족')}${bars(n,m.hits,'전체 답변에서 충족')}</div>
    <div class="footProof"><span>편집기 5종 기준</span><a href="${questionURL(topic)}" target="_blank" rel="noreferrer">GenRank 원문 · ${esc(w.week.replaceAll('-','.'))} 측정 주 · ${esc(state)}</a></div>
  </div>`:'';
  return `${String(state).includes(' · ')?`<p class="notice" role="status">${esc(state.split(' · ').at(-1))} · 최근에 저장해 둔 답변을 표시해요.</p>`:''}
  <div class="summaryLine"><h2><span role="status">${esc(summary)}</span></h2><small>${example} 기준</small></div>
  <table class="quickGrid"><thead><tr><th scope="col">검사 항목</th>${head}</tr></thead><tbody>${body}</tbody></table>
  ${scores}<p class="proofText">${hint}${n?` <a class="inlineSource" href="${questionURL(route?.topic||topic)}" rel="noreferrer" target="_blank">원문</a>`:''}</p>
  <div class="decisionBtns"><button type="button" class="soft" data-act="inspect">상세 검사</button>${action}</div>
  <button class="mobileTune" type="button" data-act="tune">내보내기 설정 변경</button>
  <div class="shortcuts"><div><a class="leadCompare" href="#compare">${compact}</a>${plus?` <a class="linkCite" target="_blank" rel="noreferrer" href="${questionURL(lens.best.topic)}" aria-label="${topics[lens.best.topic].label} 질문 원문">원문</a>`:''}</div><button data-act="watchNow">이 조건 저장</button></div>`;
 }
 return {initial,view,verdict,render};
})();
