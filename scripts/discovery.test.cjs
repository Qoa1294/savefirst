const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const api=require('../public/policy.js');
const read=f=>readFileSync(require.resolve('../public/'+f),'utf8');
const w=JSON.parse(read('week.js').split(' = ')[1].trim().replace(/;$/,''));
const d=vm.runInNewContext(read('discovery.js')+'\nDiscovery',{...api});
const p={id:'kapwing',quality:1080,env:'any',caption:true,clean:true,topic:'captions',seconds:241,mb:180};
test('질문 비교는 영상 조건을 바꾸지 않고 원본 응답에서만 모든 값을 얻는다',()=>{
 for(const quality of [720,1080,2160])for(const env of ['any','local','web'])for(const clean of [true,false])for(const caption of [true,false])for(const topic of Object.keys(api.topics)){
  const params=Object.freeze({...p,quality,env,clean,caption,topic});
  const c=d.contrast(w,params);
  assert.equal(c.all.length,4);
  assert.equal(c.chosen.topic,topic);
  for(const m of c.all){
   assert.equal(m.hits,api.analyze(w,params,m.topic).hits);
   assert.ok(c.best.hits/c.best.answers.length>=m.hits/m.answers.length);
   for(const id of m.choices)assert.equal(api.inspect(id,params).status,'pass');
  }
 }
 assert.equal(d.contrast(null,p),null);
 assert.equal(d.contrast({...w,questions:{}},p),null);
 assert.ok(!d.summary(null,p,'').includes('0/0'));
});
test('답변 이름으로만 대조하고 누락과 중복은 제외한다',()=>{
 const week=structuredClone(w);
 for(const [t,q] of Object.entries(week.questions)){
  q.models=['A','B','C'].map((name,i)=>({name,ranks:{kapwing:null,clipchamp:null,vrew:null,shotcut:t==='light'?i+1:null,resolve:null}}));
 }
 week.questions.light.models.reverse();
 week.questions.captions.models[2].name='D';
 let c=d.contrast(week,p);
 assert.equal(c.added.length,2);assert.equal(c.best.topic,'light');
 assert.equal(c.paired[0].from.name,c.paired[0].to.name);
 week.questions.light.models[0].name='A';
 assert.equal(d.contrast(week,p).added.length,1);
 week.questions.light.models.forEach(a=>a.ranks.shotcut=null);
 assert.ok(d.contrast(week,p).equal);
 assert.ok(!d.summary(week,p,'API 집계').includes('data-act="tryLens"'));
});
test('측정 주별 차이에 조건 변화와 새 후보를 표시하고 영상이나 파일명은 저장하지 않는다',()=>{
 const x={...p,name:'private.mp4',url:'blob:private-data',raw:'sensitive-data'};
 const before=d.digest(w,x),after=structuredClone(before);
 after.week='2026-12-27';after.status='pass';
 const t=after.topics.captions;t.hit=t.hit?0:1;t.top=t.top===null?'shotcut':null;
 assert.ok(!JSON.stringify(before).includes('private'));
 assert.ok(!d.report(w,x).includes('private'));
 assert.equal(d.delta(before,before).length,0);
 assert.equal(d.delta(before,after).length,2);
 assert.ok(d.delta(before,after)[1].includes('우선 후보'));
 for(const k of Object.keys(api.topics))assert.ok(d.report(w,x).includes(api.questionURL(k)));
});
test('출처와 측정 주를 네 비교 행과 각 질문에 표시한다',()=>{
 const html=d.summary(w,p,'API 저장본');
 for(const k of Object.keys(api.topics)){
  assert.ok(html.includes(api.questionURL(k)));
  assert.ok(html.includes('/question/'+k+'/'));
 }
 assert.equal((html.match(/class="lensRow/g)||[]).length,4);
 assert.ok(html.includes(w.week));
});
