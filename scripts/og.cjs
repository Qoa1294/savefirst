
const { createCanvas }=require('@napi-rs/canvas'),vm=require('node:vm'),fs=require('node:fs');
const {editors,topics}=require('../public/policy.js');
const win={};vm.runInNewContext(fs.readFileSync('public/train.js','utf8'),{window:win,document:{createElement:()=>createCanvas(1,1)}});
const titles={
 home:['이 영상, 무료로','저장될까?','영상 길이와 목표 화질로 먼저 검사하세요'],
 editors:['영상 편집기 5종','무료 저장 조건','설치 환경부터 워터마크까지 비교하세요']
};
for(const [id,e] of Object.entries(editors))titles[id]=[e.title,'무료 저장 조건',e.summary];
for(const [id,t] of Object.entries(topics))titles[id]=[t.label,'AI 추천 다시 보기','추천 순서와 저장 조건을 비교하세요'];
const scene=createCanvas(1160,653);
let i=0;
for(const [id,[a,b,c]] of Object.entries(titles)){
 const out=createCanvas(1200,630),g=out.getContext('2d');
 win.drawCoast(scene,i++*2.1);
 g.fillStyle='#101316';g.fillRect(0,0,1200,630);g.drawImage(scene,414,-10);
 let grad=g.createLinearGradient(420,0,800,0);grad.addColorStop(0,'#101316');grad.addColorStop(1,'#10131600');g.fillStyle=grad;g.fillRect(0,0,802,630);
 function label(text,color,size,y,max){g.fillStyle=color;do{g.font=`bold ${size--}px "Noto Sans CJK KR",sans-serif`}while(g.measureText(text).width>max&&size>22);g.fillText(text,65,y)}
 label('저장부터','#70ecc4',39,105,450);label(a,'#f5f9fc',73,270,583);label(b,'#f5f9fc',74,368,615);label(c,'#d4dfe3',29,496,655);
 fs.writeFileSync('public/og/'+id+'.jpg',out.toBuffer('image/jpeg',82));
}

