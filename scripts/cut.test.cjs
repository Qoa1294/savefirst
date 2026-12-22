
const test=require('node:test');
const assert=require('node:assert/strict');
const {parts,combine,clock,filesize,stats,duration,fit,frames,pack}=require('../public/cut.js');
const {inspect}=require('../public/policy.js');
const sample=[61,82,98].map((seconds,i)=>({seconds,start:0,end:seconds,mb:75+i*20,locked:i===1}));
test('직접 입력을 다시 적용할 때 4분 경계에서 초와 판정이 바뀌지 않는다',()=>{
 const p={quality:720,env:'web',mb:180,caption:false,clean:false};
 for(const value of [239.999999,240,240.000001,240.0004,240.003,240.17,599.999999,600.0004,12000.123456]){
  const {min,sec}=parts(value);
  const seconds=combine(min,sec);
  assert.equal(seconds,value);
  assert.equal(inspect('kapwing',{...p,seconds}).status,value>240?'block':'pass');
 }
 assert.equal(clock(240.0004),'04:00.0004');
 assert.equal(clock(240.003),'04:00.003');
 assert.equal(clock(3600.123456),'01:00:00.123456');
});
test('용량은 바이트까지 보존한다',()=>{
 for(const mb of [.000001,.002,250,250.0001,2000.001,2000.000001,4000]){
  assert.equal(filesize(mb),mb+' MB');
 }
});
test('한 편으로 이어 붙인 길이와 개별 원본 용량은 다르게 검사한다',()=>{
 const s=stats(sample);
 assert.equal(s.seconds,241);assert.equal(s.mb,115);assert.equal(s.combined,285);
 assert.equal(s.maxIndex,2);assert.equal(s.spans[2].offset,143*30);
});
test('잠근 클립의 in/out을 지키며 원하는 프레임에 정확히 맞춘다',()=>{
 for(const target of [240*30,237*30,130*30,82*30+2,4267,3997]){
  const trims=fit(sample,target);
  assert.equal(duration(trims),target);
  assert.deepEqual(trims[1],sample[1]);
  assert.ok(trims.every(c=>frames(c)>0&&c.end<=c.seconds));
 }
 assert.equal(duration(sample),241*30);
 assert.throws(()=>fit(sample,82*30+1),/최소/);
 assert.throws(()=>fit(sample.map(c=>({...c,locked:true})),240*30),/잠금/);
});
test('서로 다른 시작점과 부분 프레임에서도 수백 번의 편집 길이가 맞는다',()=>{
 for(let i=1;i<501;i++){
  const list=Array.from({length:i%11+1},(_,k)=>({seconds:40,start:(k+.312)/2,end:12.27+i%22,locked:k%3===1}));
  const max=duration(list),min=list.reduce((a,c)=>a+(c.locked?frames(c):1),0);
  const n=min+(i*31)%(max-min);
  const result=fit(list,n);
  assert.equal(duration(result),n);assert.ok(result.every((c,k)=>c.start===list[k].start&&c.end<=list[k].end));
 }
});
test('브라우저에서 구성하는 샘플 패키지에 프로젝트와 원본을 함께 기록한다',async()=>{
 const blob=pack({'timeline.mlt':'<mlt/>','안내.txt':'저장부터','coast.webm':Uint8Array.of(1,2,3)});
 const b=Buffer.from(await blob.arrayBuffer());assert.equal(b.readUInt32LE(0),0x04034b50);
 assert.equal(b.readUInt16LE(b.length-12),3);assert.ok(b.includes(Buffer.from('안내.txt')));
});


test('예시 그대로 1초를 줄이면 12프레임과 18프레임만 잘리고 잠근 장면은 유지된다',()=>{
 const list=sample.map((v,i)=>({...v,name:['coast','train','sunset'][i]+'.webm'}));
 const plan=fit(list,240*30);
 assert.deepEqual(plan.map((v,i)=>frames(list[i])-frames(v)),[12,0,18]);
 const out=require('../public/mlt.js').build(plan);
 assert.equal(out.frames,7200);
 assert.match(out.xml,/<entry producer="chain1" in="0" out="2459"\/>/);
 assert.match(out.xml,/<entry producer="chain2" in="0" out="2921"\/>/);
});
test('연결부 재생은 현재 편집점을 따라가며 짧은 중간 클립을 중복하지 않는다',()=>{
 const {joins}=require('../public/cut.js');
 const plan=fit(sample,7200);
 const spans=joins(plan);
 assert.deepEqual(spans.map(s=>s.i),[0,1,1,2]);
 assert.equal(spans[0].end,60.6);
 assert.equal(spans.reduce((a,c)=>a+c.end-c.start,0),6);
 assert.deepEqual(joins([{start:3,end:4},{start:5,end:7},{start:.5,end:4.5}]),[
  {i:0,start:3,end:4},{i:1,start:5,end:7},{i:2,start:.5,end:2}
 ]);
 assert.deepEqual(joins(sample.slice(0,1)),[]);
 assert.equal(duration(plan),7200);
});

