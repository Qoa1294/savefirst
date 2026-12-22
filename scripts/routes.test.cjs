const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { editors, topics, inspect, validWeek, analyze, findRoute } = require('../public/policy.js')

const saved = readFileSync(require.resolve('../public/week.js'), 'utf8')
const week = JSON.parse(/^\s*window\.GEN_WEEK\s*=\s*(\{[\s\S]*\})\s*;?\s*$/.exec(saved)[1])
const sample = { id:'kapwing', seconds:241, mb:180, quality:1080, clean:true, caption:true, env:'any' }

function* scenarios(env) {
  for (const seconds of [60,240,241,600,601,12000,12001])
  for (const mb of [180,250,251,2000,2001,4000])
  for (const quality of [720,1080,2160])
  for (const clean of [true,false])
  for (const caption of [true,false])
    yield { id:'kapwing', seconds, mb, quality, clean, caption, env }
}

// 이 통계는 계정별 저장 성공률이 아니다. 설치·모델 준비, 8비트 UHD 60fps 이하,
// 무료 소재와 권장 사양 충족 가정에서 정책을 통과한 대안이 실제 답변에 있는지 센다.
for (const env of ['any','web','local']) {
  test('실제 주간 답변에서 504가지 조건을 대조한다 · ' + env, t => {
    assert.ok(validWeek(week))
    let n=0, fallback=0
    const counts = { clipchamp:0, resolve:0, shotcut:0, none:0 }
    for (const p of scenarios(env)) {
      ++n
      const route = findRoute(week,p)
      const topic = p.caption ? 'captions' : 'value'
      const eligible = []
      if (env!=='local' && p.seconds<=600 && p.mb<4000 && p.quality<=1080) eligible.push('clipchamp')
      if (env!=='web') {
        eligible.push('shotcut')
        if (!p.caption) eligible.push('resolve')
      }
      const hasCandidate = q => q.models.some(m => eligible.some(id => m.ranks[id]))
      assert.equal(!!route, Object.values(week.questions).some(hasCandidate), JSON.stringify(p))
      if (!route) { ++counts.none; continue }
      assert.ok(eligible.includes(route.id))
      assert.equal(inspect(route.id,p).status,'pass')
      assert.equal(route.other, route.topic!==topic)
      assert.equal(route.other, !hasCandidate(week.questions[topic]))
      const models = week.questions[route.topic].models
      const entries = models.filter(m => m.ranks[route.id])
      assert.equal(route.total,models.length)
      assert.equal(route.count,entries.length)
      assert.equal(route.proof.ranks[route.id], Math.min(...entries.map(m => m.ranks[route.id])))
      assert.ok(entries.some(m => m.name===route.proof.name && m.ranks[route.id]===route.proof.ranks[route.id]))
      ++counts[route.id]
      if (route.other) ++fallback
    }
    assert.equal(n,504)
    t.diagnostic(JSON.stringify({week:week.week,env,n,counts,fallback}))
  })
}

// 주차 교체 후에도 순서에 따른 인과관계를 재현하도록 순위만 통제한 가상 답변을 쓴다.
function fixture(ranks) {
  const blank = Object.fromEntries(Object.keys(editors).map(id=>[id,null]))
  const questions = Object.fromEntries(Object.entries(topics).map(([id,t])=>[
    id, { slug:t.slug, models:(id==='captions' ? ranks : [{}]).map((values,i)=>({
      name:'model '+i, ranks:{...blank,...values}
    })) }
  ]))
  const result = { ...week, questions }
  assert.ok(validWeek(result))
  return result
}

test('같은 영상의 답변 순서와 언급만 바꾸면 첫 조건 충족 수와 대안도 바뀐다', () => {
  const first = fixture([{ vrew:1, clipchamp:3, shotcut:4 }])
  const ranked = fixture([{ shotcut:1, vrew:3, clipchamp:4 }])
  const removed = fixture([{ vrew:3, clipchamp:4 }])
  const unverified = fixture([{ vrew:1, kapwing:2 }])
  assert.equal(findRoute(first,sample).id,'clipchamp')
  assert.equal(analyze(first,sample).first,0)
  assert.equal(analyze(first,sample).hits,1)
  assert.equal(findRoute(ranked,sample).id,'shotcut')
  assert.equal(analyze(ranked,sample).first,1)
  assert.equal(findRoute(removed,sample).id,'clipchamp')
  assert.equal(findRoute(unverified,{...sample,clean:false}),null)
  assert.equal(findRoute(null,sample),null)
})

test('각 답변에서 먼저 조건을 충족한 횟수가 전체 언급 수보다 우선한다', () => {
  const data = fixture([{ shotcut:1,clipchamp:2 },{ shotcut:2,clipchamp:3 },{ clipchamp:1 }])
  assert.equal(findRoute(data,sample).id,'shotcut')
  assert.equal(findRoute(data,{...sample,id:'shotcut'}).id,'clipchamp')
})

test('4K 웹 전용이면 대안이 없고 설치와 모델 준비를 허용하면 Shotcut이 남는다', () => {
  const data = fixture([{ resolve:1, clipchamp:2, shotcut:3 }])
  const p = { ...sample,quality:2160 }
  assert.equal(findRoute(data,{...p,env:'web'}),null)
  assert.equal(findRoute(data,p).id,'shotcut')
  assert.equal(findRoute(data,{...p,env:'local'}).id,'shotcut')
  assert.equal(findRoute(data,{...p,caption:false,topic:'captions'}).id,'resolve')
})

test('웹 전용 4K에서 단일 조건 조정안으로만 재검사한다',()=>{
 const {oneChange}=require('../public/policy.js')
 const p={...sample,quality:2160,env:'web'}
 const fixture=structuredClone(week)
 for (const q of Object.values(fixture.questions)) {
  q.models[0].ranks.shotcut=3
  q.models[0].ranks.clipchamp=2
 }
 const result=oneChange(fixture,p)
 assert.deepEqual(result.map(x=>x.route.id),['shotcut','clipchamp'])
 assert.equal(result[0].params.env,'any')
 assert.equal(result[1].params.quality,1080)
 for(const r of result){
  assert.equal(['env','quality','clean','caption','mb','seconds'].filter(k=>p[k]!==r.params[k]).length,1)
  assert.equal(inspect(r.route.id,r.params).status,'pass')
 }
 assert.equal(p.quality,2160)
 assert.equal(p.env,'web')
})

