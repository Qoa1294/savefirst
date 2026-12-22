const {test}=require('node:test')
const assert=require('node:assert/strict')
const {editors,inspect,durationString,gapText}=require('../public/policy.js')
const p={seconds:241,mb:180,quality:1080,clean:true,caption:true}
const limit={...p,seconds:240,mb:250,quality:720,caption:false,clean:false}
test('예시 영상에서 1초를 줄이면 화질과 워터마크 제한만 남는다',()=>{
  const a=inspect('kapwing',p)
  assert.equal(a.blocks.length,3)
  assert.equal(a.checks.length,1)
  const b=inspect('kapwing',{...p,seconds:240})
  assert.deepEqual(b.blocks.map(x=>x.change),[{quality:720},{clean:false}])
})
test('Kapwing 4분과 250 MB를 포함하고 용량이 불확실하면 보류한다',()=>{
  assert.equal(inspect('kapwing',limit).status,'pass')
  assert.equal(inspect('kapwing',{...limit,seconds:240.001}).status,'block')
  assert.equal(inspect('kapwing',{...limit,mb:250.0001}).status,'check')
  assert.equal(inspect('kapwing',{...limit,mb:2000}).status,'check')
  assert.equal(inspect('kapwing',{...limit,mb:2000.1}).status,'block')
  assert.equal(inspect('kapwing',{...limit,caption:true}).status,'check')
})
test('Kapwing 워터마크 판정은 Studio의 내보내기에 한정한다',()=>{
 for(const clean of [false,true]){
  const r=inspect('kapwing',{...limit,clean})
  assert.equal(r.status,clean?'block':'pass')
  const mark=r.items.find(item=>item.label.includes('워터마크'))
  assert.match(mark.note,/Studio/)
  assert.match(mark.note,/AI Clip Maker/)
 }
 assert.ok(editors.kapwing.sources.some(([,url])=>url==='https://www.kapwing.com/ai/clip-maker'))
})
test('브루의 불명확한 제한 및 분석 잔량을 무료로 확정하지 않는다',()=>{
 assert.equal(inspect('vrew',p).status,'block')
 assert.equal(inspect('vrew',{...p,clean:false}).status,'check')
 assert.equal(inspect('vrew',{...p,clean:false,seconds:12001}).status,'block')
})
test('브루 웹은 MP4 내보내기를 안내하고 로고와 음성 분석 제한만 따로 차단한다',()=>{
 const web={...limit,env:'web'}
 for(const quality of [720,1080,2160]){
  const r=inspect('vrew',{...web,quality})
  assert.equal(r.status,'check')
  assert.ok(r.checks.some(x=>x.note.includes('MP4')&&x.note.includes('화질')))
 }
 assert.deepEqual(inspect('vrew',{...web,clean:true}).blocks.map(x=>x.change),[{clean:false}])
 assert.equal(inspect('vrew',{...web,caption:true,seconds:12000}).status,'check')
 assert.deepEqual(inspect('vrew',{...web,caption:true,seconds:12000.000001}).blocks.map(x=>x.change),[{caption:false}])
 assert.equal(editors.vrew.webSite,'https://vrew.ai/ko/try/index.html')
 assert.match(editors.vrew.webGuide.join(' '),/Chrome.*MP4/)
 assert.ok(editors.vrew.sources.some(([,url])=>url==='https://vrew.imweb.me/notice/?bmode=view&idx=166250374'))
 for(const id of ['resolve','shotcut'])assert.equal(inspect(id,web).status,'block')
})
test('개인 Clipchamp는 기기 성능 유의 조건을 유료 차단과 구분한다',()=>{
 assert.equal(inspect('clipchamp',p).status,'pass')
 assert.equal(inspect('clipchamp',{...p,mb:4000}).status,'check')
 assert.equal(inspect('clipchamp',{...p,seconds:601}).status,'check')
 assert.equal(inspect('clipchamp',{...p,quality:2160}).status,'block')
})
test('Clipchamp에서 자동 자막을 선택할 때만 Azure 음성 처리를 안내한다',()=>{
 const usesAzure=caption=>inspect('clipchamp',{...p,caption}).items.some(x=>x.note.includes('Azure')&&x.note.includes('음성'))
 assert.equal(usesAzure(true),true)
 assert.equal(usesAzure(false),false)
 assert.match(editors.clipchamp.guide[2],/Azure/)
 assert.ok(editors.clipchamp.sources.some(([,url])=>url==='https://support.microsoft.com/en-us/clipchamp/how-to-use-autocaptions-in-clipchamp'))
 assert.equal(inspect('clipchamp',{...p,env:'local'}).status,'block')
})
test('4분을 넘긴 길이를 마이크로초까지 표시하고 분 경계에서 반올림 오차를 없앤다',()=>{
 for(const [seconds,expected] of [[240.000001,'0.000001초'],[240.0004,'0.0004초'],[299.999999,'59.999999초'],[300,'1분'],[300.000001,'1분 0.000001초']]){
  assert.equal(gapText(seconds-240),expected)
  const r=inspect('kapwing',{...limit,seconds})
  assert.equal(r.blocks[0].label,'영상 길이 '+expected+' 초과')
 }
 assert.equal(gapText(0),'0초')
})
test('분 초와 시간 표시',()=>{
 assert.equal(durationString(241),'04:01')
 assert.equal(durationString(3661),'01:01:01')
})
test('다섯 편집기 모두 모든 옵션에 대해 이유가 포함된 결과를 돌려준다',()=>{
 for(const id of ['clipchamp','kapwing','vrew','resolve','shotcut'])for(const quality of [720,1080,2160])for(const clean of [true,false])for(const caption of [true,false])for(const seconds of [1,239,240,241,700,12001])for(const mb of [20,250,300,2001,4000]){
  const r=inspect(id,{quality,clean,caption,seconds,mb})
  assert(r.items.length>0 && r.items.every(x=>x.label&&x.note))
  assert.equal(r.status,r.blocks.length?'block':r.checks.length?'check':'pass')
 }
})
