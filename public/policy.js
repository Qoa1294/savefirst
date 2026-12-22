// 각 조건은 내보내기 예상치다. 요금 정책 외의 계정 상태와 기기 성능은 검사할 수 없다.
const editors = {
 kapwing: {
  title:'Kapwing',site:'https://www.kapwing.com/',
  sources:[['요금표','https://www.kapwing.com/pricing'],['무료 플랜 도움말','https://www.kapwing.com/help/is-kapwing-free/'],['자막 크레딧','https://www.kapwing.com/help/how-do-kapwing-credits-work/'],['워터마크 정책','https://www.kapwing.com/help/our-watermark-policy/'],['AI Clip Maker 예외','https://www.kapwing.com/ai/clip-maker']],
  summary:'Studio 기준 최대 4분 · 720p · 워터마크 포함',
  guide:['Kapwing Studio에서 무료 작업 공간의 월간 내보내기 잔여량을 확인하세요.','영상을 넣고 타임라인을 4분 이내로 맞추세요.','자동 자막을 사용하면 남은 크레딧을 먼저 확인하세요.','내보내기에서 720p를 고르고 워터마크와 최종 길이를 확인하세요.']
 },
 vrew: {
  title:'Vrew',site:'https://vrew.ai/ko/',webSite:'https://vrew.ai/ko/try/index.html',
  sources:[['무료·Light 요금제','https://vrew.ai/ko/payment/pricepolicy/'],['웹에서 MP4 내보내기','https://vrew.imweb.me/notice/?bmode=view&idx=166250374']],
  summary:'음성 분석 월 최대 200분 · 로고 없는 저장은 Light부터',
  guide:['PC용 브루를 실행하거나 Chrome에서 브루 홈페이지의 체험하기를 여세요.','동영상을 불러오고 남은 크레딧을 확인한 뒤 음성 분석 언어를 선택하세요.','내보내기에서 MP4를 고르고 무료로 선택할 수 있는 화질을 확인하세요.','짧게 시험 저장한 뒤 영상에 표시되는 로고와 화질을 확인하세요.'],
  webGuide:['Chrome에서 브루 웹 편집기를 열고 로그인하세요.','동영상을 불러오고 남은 크레딧을 확인한 뒤 음성 분석 언어를 선택하세요.','내보내기에서 MP4와 원하는 화질을 선택해 짧은 영상을 저장하세요.','저장된 영상의 화질과 로고를 확인하세요. 웹 프로젝트는 같은 기기와 계정에서 다시 여세요.']
 },
 clipchamp: {
  title:'Clipchamp',site:'https://clipchamp.com/ko/',
  sources:[['개인 무료 요금제','https://support.microsoft.com/en-us/clipchamp/what-are-the-clipchamp-paid-plans-and-how-do-they-work'],['자동 자막 요금','https://clipchamp.com/en/subtitle-generator/'],['자막과 Azure 음성 처리','https://support.microsoft.com/en-us/clipchamp/how-to-use-autocaptions-in-clipchamp'],['영상 길이','https://support.microsoft.com/en-us/clipchamp/is-there-a-maximum-project-length'],['파일 크기','https://support.microsoft.com/en-us/clipchamp/are-there-input-file-size-limits-on-clipchamp'],['지원 기기','https://support.microsoft.com/en-us/clipchamp/which-devices-does-clipchamp-work-on']],
  summary:'최대 1080p · 자동 자막 무료 · 워터마크 없음',
  guide:['PC의 Chrome이나 Edge에서 개인 계정으로 새 프로젝트를 여세요.','내 영상을 불러와 타임라인에 놓고 무료 소재만 사용하세요.','자동 자막을 켜면 Microsoft Azure에서 영상의 음성을 처리해요. 언어를 하나 선택하고 생성된 자막을 검토하세요.','프리미엄 효과가 없는지 확인한 뒤 내보내기에서 원하는 화질을 고르세요.']
 }
};
function durationString(seconds){
 const s=Math.max(0,Math.floor(seconds)), pad=v=>String(v).padStart(2,'0');
 return (s>=3600?pad(Math.floor(s/3600))+':':'')+pad(Math.floor(s/60)%60)+':'+pad(s%60);
}
function gapText(s){
 const micros=Math.round(s*1e6);
 const minutes=Math.floor(micros/60e6),seconds=micros%60e6/1e6;
 if(s>0&&!micros)return '0.000001초 미만';
 return [minutes&&minutes+'분',seconds&&seconds+'초'].filter(Boolean).join(' ')||'0초';
}
function inspect(id,p){
 const items=[];
 const add=(field,brief,type,label,note,change)=>items.push({field,brief,type,label,note,change});
 const {seconds,mb,quality,caption,clean}=p;
 if(id==='kapwing'){
  if(seconds>240)add('length','4분 한도','block','영상 길이 '+gapText(seconds-240).trim()+' 초과','무료로 내보낼 수 있는 영상 한 편의 최대 길이는 4분이에요.',{seconds:240});
  else add('length','4분 이내','pass','영상 길이 충족','한 편당 최대 4분, 한 달에 총 30분까지 내보낼 수 있어요.');
  if(mb>2000)add('size','2GB 초과','block','원본 파일이 2GB를 넘어요','요금표상 원본 한 개의 최대 크기는 2GB예요. 먼저 파일을 압축해 보세요.');
  else if(mb>250)add('size','한도 확인','check','업로드 한도 재확인','요금표에는 2GB, 무료 도움말에는 250MB로 안내돼요. 계정에서 원본을 열어 확인하세요.');
  else add('size','범위 안','pass','파일 크기 충족','공식 요금표와 도움말의 두 한도를 모두 충족해요.');
  if(quality>720)add('quality','720p까지','block','무료 화질은 720p까지','1080p 이상의 내보내기는 유료예요.',{quality:720});
  else add('quality','720p 가능','pass','720p로 내보내기','무료 화질 범위예요.');
  const mark='Kapwing Studio 무료판에서 내보낸 영상에는 로고가 붙어요. AI Clip Maker 채팅에서 바로 받은 클립에는 붙지 않아요.';
  if(clean)add('clean','로고 표시','block','워터마크가 붙어요',mark,{clean:false});
  else add('clean','로고 허용','pass','워터마크 허용',mark);
  if(caption){
   if(seconds>600)add('caption','10분 초과','block','자동 자막 최대 10분 초과','무료 10크레딧을 전부 써도 부족해요.',{caption:false});
   else add('caption','잔액 확인','check','자막 크레딧 잔액 확인','무료 계정의 총 10크레딧으로 최대 10분을 만들 수 있어요. 이미 쓴 크레딧은 제외돼요.');
  }
 }else if(id==='clipchamp'){
  if(quality>1080)add('quality','1080p까지','block','4K 저장은 유료예요','개인 계정의 무료 내보내기는 1080p까지예요.',{quality:1080});
  else add('quality',quality+'p 가능','pass',quality+'p 내보내기','개인 계정은 1080p까지 무료예요.');
  add('clean','로고 없음','pass','워터마크 없는 저장','내 미디어와 무료 소재만 사용하세요. 유료 효과가 있으면 저장이 막힐 수 있어요.');
  if(caption)add('caption','무료','pass','자동 자막 무료','Microsoft Azure 클라우드에서 영상의 음성을 처리해요. 영상 한 편당 한 언어를 선택할 수 있어요.');
  if(seconds>600||mb>=4000)add('length','성능 확인','check','기기 성능 확인','10분을 넘거나 4GB 이상이면 기기에 따라 느려질 수 있어요. 길이와 용량 때문에 결제할 필요는 없어요.');
  else add('length','권장 범위','pass','길이와 용량 적합','10분 이내, 4GB 미만으로 권장 범위에 들어요.');
 }else if(id==='vrew'){
  if(clean)add('clean','제거 유료','block','로고 없는 저장은 유료 기능','공식 요금표에서 워터마크 없는 저장은 Light부터 제공해요.',{clean:false});
  else add('clean','로고 허용','pass','워터마크 허용','무료 플랜의 로고 표시를 허용했어요.');
  if(caption){
   if(seconds>12000)add('caption','200분 초과','block','월간 음성 분석량 초과','월 200크레딧을 모두 사용해도 최대 200분이에요.',{caption:false});
   else add('caption','잔액 확인','check','남은 음성 분석량 확인','월 200크레딧을 음성 분석에만 쓸 때 최대 200분이에요. 다른 기능과 나눠 써요.');
  }
  if(p.env==='web')add('quality','한도 확인','check','웹에서 MP4 내보내기 확인','브루 웹에서 MP4를 저장할 수 있어요. Chrome에서 원본을 불러와 길이·용량 제한과 무료로 선택할 수 있는 화질을 확인하세요.');
  else add('quality','한도 확인','check','화질과 파일 제한 확인','요금표에 일반 영상의 무료 해상도·길이·용량 한도가 명시돼 있지 않아요. 내보내기 창에서 확인하세요.');
 }else if(id==='shotcut'){
  add('quality',quality===2160?'4K 가능':quality+'p 가능','pass',quality===2160?'UHD 4K 내보내기':quality+'p 내보내기','무료 데스크톱 편집기예요. 내보낼 해상도에 맞게 비디오 모드를 정하세요.');
  add('clean','로고 없음','pass','워터마크 없음','공식 배포판에서 직접 만든 영상에 편집기 로고가 붙지 않아요.');
  if(caption)add('caption','모델 설치','pass','기기에서 자동 자막 생성','샷컷 25.07 이상에서 다국어 Whisper 모델을 미리 내려받아야 해요. 한국어는 영어 전용 모델을 쓰지 마세요.');
  add('env','PC 설치','pass','설치 후 로컬 편집',quality===2160?'4K 편집에는 8코어 CPU와 메모리 16GB 이상을 권장해요. 기기 성능을 확인하세요.':'HD 편집은 4코어 CPU와 메모리 8GB 이상을 권장해요.');
 }else if(id==='resolve'){
  add('quality',quality===2160?'4K 가능':quality+'p 가능','pass',quality===2160?'UHD 4K까지 무료':'무료 해상도 범위','일반 8비트 영상, 최대 3840 × 2160, 60fps를 가정해요. 원본 코덱과 프레임률을 확인하세요.');
  add('clean','무료 효과만','pass','무료 효과만 사용','Studio 전용 필터를 넣으면 워터마크가 생길 수 있어요.');
  if(caption)add('caption','유료','block','음성에서 자막 자동 생성은 Studio 기능','무료판에서 직접 자막을 입력할 수 있어요.',{caption:false});
 }else throw Error('Unknown editor');
 if(p.env==='web'&&['resolve','shotcut'].includes(id))add('env','설치 필요','block','설치가 필요한 경로','이 검사에서 다루는 기능은 PC 설치 버전 기준이에요. 브라우저만 쓸 경우 다른 경로를 골라 주세요.');
 if(p.env==='local'&&['kapwing','clipchamp'].includes(id))add('env','인터넷 필요','block','오프라인 작업 조건과 달라요','이 검사는 인터넷 연결이 필요한 편집 경로를 제외해요.');
 if(p.env==='local'&&id==='vrew')add('env','연결 확인','check','오프라인 사용 확인','네트워크 없이 모든 단계를 끝낼 수 있는지 확인이 필요해요.');
 if(p.env==='local'&&id==='resolve')add('env','PC 설치','pass','설치 후 로컬 편집','설치가 완료된 PC에서 내 파일과 무료 효과만 쓰는 경우예요.');
 const blocks=items.filter(x=>x.type==='block'),checks=items.filter(x=>x.type==='check');
 return {items,blocks,checks,status:blocks.length?'block':checks.length?'check':'pass'};
}


Object.assign(editors,{
 shotcut:{
 title:'Shotcut',site:'https://shotcut.org/download/',
 summary:'설치형 · 4K · 모델 설치 후 자동 자막',
 sources:[['기기 사양','https://shotcut.org/FAQ/'],['음성 인식 모델','https://shotcut.org/blog/new-release-250726/'],['자동 자막','https://www.shotcut.org/blog/new-release-241029/'],['자막 내보내기','https://shotcut.org/blog/new-release-240829/'],['4K 설정 안내','https://forum.shotcut.org/t/4k-video-export-settings/42467/3'],['워터마크 관련 포럼','https://forum.shotcut.org/t/is-shotcut-puting-a-watermark-on-videos-made-with-free-version/24360']],
 guide:['PC에 Shotcut 25.07 이상을 설치하고 원본을 타임라인에 놓으세요.','설정의 비디오 모드에서 원하는 해상도와 원본 프레임률을 선택하세요.','자막 패널의 음성 인식에서 다국어 Whisper 모델을 미리 내려받아 자막을 만드세요. 자막이 항상 보이게 하려면 출력 트랙에 Subtitle Burn In 필터를 추가하세요.','내보내기에서 H.264 프리셋과 저장 위치를 선택하고 짧은 구간으로 먼저 확인하세요.']
 },
 resolve:{
 title:'DaVinci Resolve',site:'https://www.blackmagicdesign.com/kr/products/davinciresolve',
 summary:'설치형 · 최대 UHD 60fps · 자동 자막은 Studio',
 sources:[['무료판 지원 범위','https://www.blackmagicdesign.com/kr/products/davinciresolve'],['자막 기능 비교표','https://documents.blackmagicdesign.com/SupportNotes/DaVinci_Resolve_Studio_21_Features.pdf#page=7'],['Studio 필터 주의사항','https://documents.blackmagicdesign.com/UserManuals/DaVinci-Resolve-20-Beginners-Guide.pdf#page=146']],
 guide:['PC용 DaVinci Resolve 무료판을 설치하세요.','프로젝트 설정에서 해상도와 프레임률을 정하고 원본을 불러오세요.','필요한 자막은 직접 입력하거나 SRT를 가져오세요. 자동 전사는 Studio 기능이에요.','Studio 효과를 제외하고 Deliver에서 최대 UHD 60fps까지 설정한 다음 렌더링하세요.']
 }
});
const brandSlugs={kapwing:'kapwing-2',vrew:'브루',clipchamp:'clipchamp',resolve:'다빈치-리졸브',shotcut:'shotcut-2'};
const categoriesURL='https://www.genrank.com/ko-kr/c/software-creative-videoediting';
const topics={
 captions:{label:'자동 자막',title:'자막 자동으로 달아 주는 영상 편집 프로그램 있어?',slug:'creative-videoediting-best-general-2'},
 value:{label:'가성비',title:'가성비 좋은 영상 편집 프로그램은?',slug:'video-editing-software-offers-value-money-ko'},
 beginner:{label:'입문용',title:'초보자에게 가장 좋은 영상 편집 프로그램은?',slug:'video-editing-software-beginners-ko'},
 light:{label:'저사양 PC',title:'사양 낮은 컴퓨터에서도 잘 돌아가는 영상 편집 프로그램은?',slug:'creative-videoediting-best-general-3'}
};
const environments={any:'설치 가능',web:'웹 전용',local:'오프라인'};
function topicOf(p){return Object.hasOwn(topics,p.topic)?p.topic:(p.caption?'captions':'value')}
const questionURL=t=>'https://www.genrank.com/ko-kr/q/'+topics[t].slug;
const brandURL=id=>'https://www.genrank.com/ko-kr/e/'+encodeURIComponent(brandSlugs[id]);
function validWeek(w){
 if(!w||!['api','public'].includes(w.source)||!/^\d{4}-\d{2}-\d{2}$/.test(w.week))return false;
 return Object.keys(topics).every(t=>{
  const q=w.questions?.[t];
  return q?.slug===topics[t].slug&&Array.isArray(q.models)&&q.models.length>0&&q.models.every(m=>typeof m?.name==='string'&&m.ranks&&Object.keys(editors).every(id=>m.ranks[id]===null||(Number.isInteger(m.ranks[id])&&m.ranks[id]>0)));
 });
}
// Keep "can this editor export?" separate from "which answer leads to a suitable route?".
function analyze(w,p,topic=topicOf(p)){
 const tools=Object.keys(editors), states=Object.fromEntries(tools.map(id=>[id,inspect(id,p)]));
 const eligible=id=>states[id].status==='pass';
 const answers=(w?.questions?.[topic]?.models||[]).map(m=>{
   const listed=tools.filter(id=>m.ranks[id]).sort((a,b)=>m.ranks[a]-m.ranks[b]);
   const picked=listed.find(eligible);
   return {...m,listed,picked,firstOk:!!picked&&m.ranks[picked]===1};
 });
 const stats={};
 for(const id of tools){
  const found=answers.filter(a=>a.ranks[id]);
  stats[id]={count:found.length,first:found.filter(m=>m.ranks[id]===1).length,lead:found.filter(m=>m.picked===id).length,best:found.length?Math.min(...found.map(a=>a.ranks[id])):Infinity};
 }
 const order=(a,b)=>stats[b].lead-stats[a].lead||stats[b].count-stats[a].count||stats[a].best-stats[b].best||a.localeCompare(b,'en');
 const choices=tools.filter(id=>eligible(id)&&stats[id].count).sort(order);
 return {topic,answers,stats,states,choices,first:answers.filter(a=>a.firstOk).length,hits:answers.filter(a=>a.picked).length,sorted:tools.sort(order)};
}
function findRoute(w,p){
 if(!w)return null;
 const requested=topicOf(p),ids=Object.keys(topics);
 const matches=ids.map(t=>analyze(w,p,t)).sort((a,b)=>Number(b.topic===requested)-Number(a.topic===requested)||b.hits-a.hits);
 for(const m of matches){
  const id=m.choices.find(id=>id!==p.id);if(!id)continue;
  const proof=m.answers.filter(a=>a.ranks[id]).sort((a,b)=>a.ranks[id]-b.ranks[id])[0];
  return {id,proof,topic:m.topic,other:m.topic!==requested,count:m.stats[id].count,total:m.answers.length};
 }
 return null;
}

function oneChange(w,p){
 if(!w||inspect(p.id,p).status==='pass'||findRoute(w,p))return [];
 const options=[];
 if(p.env==='web')options.push(['설치 허용',{env:'any'}]);
 if(p.env==='local')options.push(['온라인 허용',{env:'any'}]);
 if(p.quality===2160)options.push(['1080p로 낮추기',{quality:1080}]);
 if(p.caption)options.push(['자막 직접 입력',{caption:false}]);
 if(p.clean)options.push(['워터마크 허용',{clean:false}]);
 return options.flatMap(([label,change])=>{
  const modified={...p,...change};
  const route=findRoute(w,{...modified,id:null});
  if(!route)return [];
  return [{label,route,params:{...modified,id:route.id,topic:route.topic}}];
 });
}
if(typeof module!=='undefined')module.exports={editors,topics,environments,inspect,oneChange,durationString,gapText,topicOf,analyze,findRoute,validWeek,questionURL,brandURL,categoriesURL};
