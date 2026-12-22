'use strict';
// Shared by the Worker and client. Keep ALL export preferences fixed across queries.
const Discovery=(()=>{
 const escape=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const title=id=>editors[id]?.title;
 const external=(url,label)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`;
 function credit(w,t){
  return w?`<span class="credit">${external(questionURL(t),'GenRank.com · '+topics[t].label+' 원문')}<span>${escape(w.week.replaceAll('-','.'))} 측정 주</span></span>`:'';
 }
 function contrast(w,p){
  if(!validWeek(w))return null;
  const all=Object.keys(topics).map(t=>analyze(w,p,t));
  const chosen=all.find(m=>m.topic===topicOf(p));
  const fraction=m=>m.hits/m.answers.length;
  const ranked=all.slice().sort((a,b)=>fraction(b)-fraction(a)||b.first/b.answers.length-a.first/a.answers.length||b.choices.length-a.choices.length);
  const best=ranked[0], low=ranked.at(-1);
  // When the active question already wins, show the largest difference.
  const base=best===chosen?low:chosen;
  const byName=(arr,n)=>arr.filter(a=>a.name===n);
  const paired=best.answers.flatMap(a=>{
   const other=byName(base.answers,a.name);
   if(other.length!==1||byName(best.answers,a.name).length!==1)return [];
   return [{name:a.name,from:other[0],to:a}];
  });
  const added=paired.filter(r=>r.to.picked&&!r.from.picked);
  const lost=paired.filter(r=>!r.to.picked&&r.from.picked);
  return {all,best,base,chosen,paired,added,lost,equal:fraction(best)===fraction(low)};
 }
 function digest(w,p){
  const c=contrast(w,p);
  if(!c)return null;
  return {week:w.week,status:inspect(p.id,p).status,topics:Object.fromEntries(c.all.map(m=>[m.topic,{hit:m.hits,n:m.answers.length,top:m.choices[0]||null,first:m.first}]))};
 }
 function delta(before,after){
  if(!before||!after||!Object.hasOwn({pass:1,block:1,check:1},before.status)||!/^\d{4}-\d{2}-\d{2}$/.test(before.week))return [];
  const v={pass:'무료 가능',check:'확인 필요',block:'조건 미충족'};
  const lines=[];
  if(before.status!==after.status)lines.push('무료 조건 '+v[before.status]+' → '+v[after.status]);
  for(const t of Object.keys(topics)){
   const a=before.topics?.[t],b=after.topics[t];
   if(!a||![a.first,a.hit,a.n].every(n=>Number.isSafeInteger(n)&&n>=0)||a.n<1||a.first>a.hit||a.hit>a.n||!(a.top===null||Object.hasOwn(editors,a.top)))continue;
   const parts=[];
   if(a.hit!==b.hit||a.n!==b.n)parts.push(`충족 ${a.hit}/${a.n} → ${b.hit}/${b.n}`);
   if(a.first!==b.first)parts.push(`첫 언급 충족 ${a.first}개 → ${b.first}개`);
   if(a.top!==b.top)parts.push(`우선 후보 ${a.top?title(a.top):'없음'} → ${b.top?title(b.top):'없음'}`);
   if(parts.length)lines.push(topics[t].label+' · '+parts.join(', '));
  }
  return lines;
 }
 const rate=m=>`${m.hits}/${m.answers.length}`;
 function conclusion(c){
  const {best:b,base:a,equal}=c;
  if(!b.hits)return '네 질문 모두 조건을 충족하는 편집기를 찾지 못했어요.';
  if(equal)return '네 질문의 충족 비율이 같아요. 처음 나온 편집기도 맞는지 확인하세요.';
  return `‘${topics[a.topic].label}’에서 ${rate(a)}개, ‘${topics[b.topic].label}’에서 ${rate(b)}개 답변이 조건에 맞아요.`;
 }
 const stamp=(id,row)=>id?`${title(id)} · ${row.ranks[id]}번째`:'충족 도구 없음';
 function summary(w,p,state){
  const c=contrast(w,p);if(!c)return '<p class="notice">비교할 AI 답변이 없어요. 무료 정책은 계속 확인할 수 있어요.</p>';
  const {best,best:{topic:dest},base,chosen,all,paired,added,lost}=c;
  const matches=best.choices[0];
  const explain=added.length?`두 질문에 모두 답한 AI ${paired.length}개 중 ${added.length}개는 ‘${topics[dest].label}’에서만 대안을 제시했어요.${lost.length?' 반대로 사라진 경우도 '+lost.length+'개예요.':''}`:
   matches?`‘${topics[dest].label}’에서 첫 번째로 언급된 도구가 맞는 답변은 ${best.first}개예요.`:'다른 화질이나 자막 설정으로 확인해 보세요.';
  const rows=all.map(m=>{
   const t=m.topic,n=m.answers.length,active=t===chosen.topic;
   return `<div class="lensRow${active?' chosen':''}"><button class="lensPick" data-act="pickLens" data-key="${t}" aria-pressed="${active}">
    <span>${topics[t].label}</span><span class="meter" aria-hidden="true"><i style="width:${100*m.hits/n}%"></i><b style="width:${100*m.first/n}%"></b></span>
    <strong>${m.hits}<small> / ${n}</small></strong></button>
    <span class="lensNames">${m.choices.length?m.choices.map(title).join(' · '):'일치 없음'}</span>
    <span class="lensLinks"><a href="/question/${t}/" target="_blank" rel="noopener noreferrer">질문 상세</a>${credit(w,t)}</span></div>`;
  }).join('');
  const show=paired.length&&matches?`<details class="pair"><summary>같은 AI의 답변 대조 · ${paired.length}개</summary>
   <div class="pairGrid"><strong>답변</strong><strong>${topics[base.topic].label}</strong><strong>${topics[dest].label}</strong></div>
   ${paired.map(({name,from,to})=>`<div class="pairGrid"><span>${escape(name)}</span><span>${stamp(from.picked,from)}</span><span>${stamp(to.picked,to)}</span></div>`).join('')}
   <p>각 답변에서 조건을 처음 충족한 편집기와 언급 순서예요. 같은 이름의 AI가 한 번씩 응답한 경우만 짝지었어요.</p>${credit(w,base.topic)} ${credit(w,dest)}</details>`:'';
  return `<div class="lensHero"><div><h3>${conclusion(c)}</h3><p>${explain}</p></div>
   ${matches?`<button class="cta" data-act="tryLens" data-key="${dest}" data-tool="${matches}">${title(matches)} 검사</button>`:''}</div>
   <div class="lensKey"><span>${p.quality===2160?'4K':p.quality+'p'} · ${p.caption?'자동 자막':'자막 미사용'} · ${p.clean?'로고 없이':'로고 허용'} · ${environments[p.env||'any']}</span><span>${escape(w.week)} 측정 주 · ${escape(state)}</span></div>
   <div class="scale"><span>첫 언급부터 충족</span><span>끝까지 보면 추가 충족</span></div>
   ${rows}${show}
   <p class="scope">각 질문에서 조건을 충족하는 편집기가 나온 답변 수를 비교해요. PC용 편집기 5종 기준이며, 질문을 눌러도 저장 조건은 유지돼요. 언급 순서는 품질 순위와 달라요.</p>`;
 }
 function report(w,p){
  const c=contrast(w,p);if(!c)return '';
  return ['저장부터 · 같은 영상, 다른 질문',durationString(p.seconds)+' · '+(p.quality===2160?'4K':p.quality+'p')+' · '+(p.caption?'자동 자막':'자막 미사용')+' · '+(p.clean?'로고 없이':'로고 허용')+' · '+environments[p.env||'any'],
    conclusion(c),'GenRank.com '+w.week+' 측정 주 · 검사한 편집기 5종 한정',...c.all.map(m=>topics[m.topic].label+' · 첫 언급 충족 '+m.first+'개 · 전체 충족 '+rate(m)+'개 · '+(m.choices.map(title).join(', ')||'일치 없음')+'\n'+questionURL(m.topic))].join('\n');
 }
 // A shareable local report, rendered from counts only. Never sample a source frame.
 function image(w,p,c){
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1280;
  const ctx=canvas.getContext('2d'),white='#f5faf9',mint='#70ecc4',grey='#b7c4cf';
  const fill=(x,y,b,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,b,h)};
  function line(text,x,y,size,color=white,weight=600,max=952){
   ctx.fillStyle=color;ctx.font=weight+' '+size+'px "Pretendard", "Noto Sans KR", sans-serif';
   ctx.fillText(text,x,y,max);
  }
  fill(0,0,1080,1280,'#111518');fill(64,64,12,42,mint);
  line('저장부터',95,102,43);line('AI 추천 비교',805,99,30,mint);
  line('같은 영상, 질문만 바꾼다면?',64,211,66);
  line(conclusion(c),64,283,37,mint);
  line(`${durationString(p.seconds)}   /   ${p.quality===2160?'4K':p.quality+'p'}   /   ${p.caption?'자동 자막':'자막 미사용'}   /   ${p.clean?'로고 없이':'로고 허용'}   /   ${environments[p.env||'any']}`,64,352,31,grey,500);
  fill(64,402,23,18,mint);line('첫 언급부터 충족',102,421,28,grey);
  fill(419,402,23,18,'#579bc3');line('끝까지 보면 추가 충족',457,421,28,grey);
  c.all.forEach((m,i)=>{
   const y=465+i*150,n=m.answers.length;
   fill(64,y,952,2,'#34424b');line(topics[m.topic].label,64,y+65,38);
   fill(311,y+36,521,27,'#2e3942');fill(311,y+36,521*m.hits/n,27,'#579bc3');fill(311,y+36,521*m.first/n,27,mint);
   line(m.hits+' / '+n,881,y+68,41,white,700,133);
   line(m.choices.map(title).join(' · ')||'충족한 편집기 없음',311,y+116,29,grey,500,698);
  });
  fill(64,1065,952,2,'#34424b');
  line('GenRank.com   /   '+w.week+' 측정 주   /   영상 편집 프로그램',64,1137,29,mint);
  line('PC 편집기 5종과 개인 무료 플랜 기준으로 조건에 맞는 도구가 나온 답변 수입니다.',64,1196,28,grey,500);
  line('실제 저장 가능 여부는 계정 잔여량과 기기 성능에 따라 달라질 수 있습니다.',64,1238,28,grey,500);
  return canvas;
 }
 return {contrast,credit,summary,digest,delta,report,image,conclusion,escape};
})();
