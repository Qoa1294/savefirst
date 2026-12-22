
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const api=require('../public/policy.js');
const read=f=>readFileSync(require.resolve('../public/'+f),'utf8');
const w=JSON.parse(read('week.js').split(' = ')[1].trim().replace(/;$/,''));
const home=vm.runInNewContext(read('overview.js')+'\nSaveFirstOverview',{...api});
const base=home.initial();
function fixture(){
 const none={kapwing:null,clipchamp:null,resolve:null,shotcut:null,vrew:null};
 const q=(id,list)=>({slug:api.topics[id].slug,models:list.map((v,i)=>({name:'테스트 '+i,ranks:{...none,...v}}))});
 return {week:'2026-12-20',source:'api',questions:{
  captions:q('captions',[{vrew:1},{vrew:1},{vrew:1},{vrew:1},{vrew:1,clipchamp:3},{vrew:1,clipchamp:3}]),
  light:q('light',[{shotcut:1}]),value:q('value',[{clipchamp:3}]),beginner:q('beginner',[{resolve:4}])}};
}
test('첫 비교는 선택한 편집기, AI 첫 언급, 무료 조건을 통과한 대안을 구분한다',()=>{
 const data=fixture(),{m,picked,route}=home.view(data,base);
 assert.equal(base.id,'kapwing');assert.equal(m.first,0);assert.equal(m.hits,2);
 assert.equal(picked.blocks.length,3);assert.equal(picked.checks.length,1);
 assert.equal(route.id,'clipchamp');assert.equal(route.proof.ranks.clipchamp,3);
 const html=home.render(data,base,'API 집계');
 for(const t of ['Kapwing','Clipchamp','첫 언급은 Vrew','1초 초과','720p까지','잔액 확인','로고 표시','세 번째','API 집계'])assert.ok(html.includes(t),t);
 const after=home.view(data,{...base,id:route.id},base.id);
 assert.equal(after.route,null);assert.deepEqual([...after.columns],['clipchamp','kapwing']);
 assert.equal(after.picked.status,'pass');
});
test('원래 질문의 수치와 다른 질문의 대안을 구분하고 웹 전용이면 설정 변경을 안내한다',()=>{
 const data=fixture(),p={...base,quality:2160};
 const {m,route}=home.view(data,p);
 assert.equal(m.hits,0);assert.equal(m.topic,'captions');assert.equal(route.topic,'light');
 assert.ok(home.render(data,p,'API 집계').includes('저사양 PC'));
 const web={...p,env:'web'};
 assert.equal(home.view(data,web).route,null);
 assert.ok(home.view(data,web).options.some(v=>v.params.quality===1080));
 assert.ok(!home.render(data,web,'API 집계').includes('data-act="applyRoute"'));
});
test('주간 데이터가 없을 때 빈 수치나 AI 추천을 만들지 않는다',()=>{
 const html=home.render(null,base,'');
 assert.ok(html.includes('자료를 불러올 수 없어'));assert.ok(!html.includes('class="answerScore"'));
 assert.ok(!html.includes('data-act="applyRoute"'));assert.ok(!html.includes('undefined'));
});
test('첫 화면의 정책 항목과 전체 판정은 모든 편집기, 작업 환경, 경곗값에서 일치한다',()=>{
 let count=0;
 for(const id of Object.keys(api.editors))
 for(const env of ['any','web','local'])
 for(const quality of [720,1080,2160])
 for(const clean of [false,true])for(const caption of [false,true])
 for(const [seconds,mb] of [[240,250],[240.000001,250.000001],[241,180],[600,2000.000001],[601,4000],[12001,150],[40,4000]]){
  const p={...base,id,env,quality,caption,clean,seconds,mb};
  const {columns,rows,m,route}=home.view(w,p);
  for(const editor of columns){
   const labels=rows.map(f=>home.verdict(editor,f,m.states[editor],p));
   assert.ok(labels.every(v=>v.brief&&v.note));
   const state=labels.some(v=>v.type==='block')?'block':labels.some(v=>v.type==='check')?'check':'pass';
   assert.equal(state,api.inspect(editor,p).status,JSON.stringify({p,editor}));
  }
  if(route)assert.equal(api.inspect(route.id,p).status,'pass');
  count++;
 }
 assert.equal(count,1260);
});
test('입력 링크는 유효한 편집기와 주제만 사용하고 모델 이름을 글자로 보여준다',()=>{
 assert.equal(home.initial(new URLSearchParams('editor=constructor&q=__proto__')).id,'kapwing');
 const p=home.initial(new URLSearchParams('editor=shotcut&q=light'));
 assert.equal(p.topic,'light');assert.equal(p.caption,false);
 const data=fixture();data.questions.captions.models[4].name='<h1>모델</h1>';
 const out=home.render(data,base,'API 저장본');
 assert.ok(out.includes('&lt;h1&gt;모델'));assert.ok(!out.includes('<h1>모델'));
});
