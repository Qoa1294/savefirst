
(function(){
 'use strict';
 // 단일 파일 검사는 마이크로초와 바이트 단위, 편집 리허설은 프로젝트 프레임 단위로 유지한다.
 const fps=30, micro=1e6;
 const parts=s=>{
  const n=Math.round(s*micro);
  return {min:Math.floor(n/(60*micro)),sec:(n%(60*micro))/micro};
 };
 const combine=(min,sec)=>(Number(min)*60*micro+Math.round(Number(sec)*micro))/micro;
 const filesize=mb=>String(Number(mb.toFixed(6)))+' MB';
 const clock=value=>{
  const units=Math.round(value*micro),whole=Math.floor(units/micro);
  const two=n=>String(n).padStart(2,'0');
  const fraction=String(units%micro).padStart(6,'0').replace(/0+$/,'');
  return (whole>=3600?two(Math.floor(whole/3600))+':':'')+two(Math.floor(whole/60)%60)+':'+two(whole%60)+(fraction?'.'+fraction:'');
 };
 const frames=clip=>Math.round(clip.end*fps)-Math.round(clip.start*fps);
 const duration=items=>items.reduce((a,c)=>a+frames(c),0);
 const stamp=n=>clock(Math.round(n/fps*1000)/1000);
 function stats(items){
  let total=0,mb=0,maxIndex=0,combined=0;
  const spans=items.map((c,i)=>{
   const count=frames(c);
   if(!Number.isFinite(count)||count<1||!(c.mb>0))throw new Error('구간 길이와 용량을 확인해 주세요.');
   const offset=total;
   total+=count;
   combined+=Math.round(c.mb*micro);
   if(c.mb>mb){mb=c.mb;maxIndex=i}
   return {offset,count,end:total};
  });
  return {spans,frames:total,seconds:total/fps,mb,maxIndex,combined:combined/micro};
 }
 // Listen to both sides of each join. Short middle clips play once.
 function joins(items){
  if(items.length<2)return [];
  const spans=[];
  for(const [i,c] of items.entries()){
   const start=c.start,end=c.end;
   if(!i)spans.push({i,start:Math.max(start,end-1.5),end});
   else if(i===items.length-1)spans.push({i,start,end:Math.min(end,start+1.5)});
   else if(end-start<=3)spans.push({i,start,end});
   else spans.push({i,start,end:start+1.5},{i,start:end-1.5,end});
  }
  return spans;
 }
 // Tail trimming uses integer frames. The largest remainders get any residual frames.
 function fit(items,target){
  const total=duration(items);
  if(!Number.isSafeInteger(target)||target<=0)throw Error('목표 길이를 0초보다 길게 입력하세요.');
  if(target>=total)return items.map(c=>({...c}));
  const weights=items.map(c=>c.locked?0:frames(c)-1);
  const available=weights.reduce((a,b)=>a+b,0),needed=total-target;
  if(needed>available)throw Error(`잠근 구간과 각 영상의 한 프레임을 남기려면 최소 ${stamp(total-available)}가 필요해요. 잠금을 풀거나 목표를 늘려 주세요.`);
  const shares=weights.map((count,i)=>{
   const raw=needed*count/available;
   return {i,take:Math.floor(raw),rest:raw%1};
  });
  const extra=needed-shares.reduce((a,s)=>a+s.take,0);
  const ordered=shares.filter(s=>weights[s.i]>0).sort((a,b)=>b.rest-a.rest||a.i-b.i);
  for(let i=0;i<extra;i++)ordered[i].take++;
  return items.map((c,i)=>shares[i].take?{...c,end:(Math.round(c.end*fps)-shares[i].take)/fps}:{...c});
 }
 // Store-only ZIP with UTF-8 file names. Only generated files and our three sample clips enter it.
 function pack(files){
  const enc=new TextEncoder(),header=[],directory=[];
  let cursor=0,central=0;
  function view(n){return new DataView(new ArrayBuffer(n))}
  for(const [key,raw] of Object.entries(files)){
   const name=enc.encode(key),data=typeof raw==='string'?enc.encode(raw):raw;
   let crc=-1;
   for(const byte of data){
    crc^=byte;
    for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);
   }
   const local=view(30),dir=view(46);
   local.setUint32(0,0x04034b50,true);
   dir.setUint32(0,0x02014b50,true);dir.setUint16(4,20,true);
   for(const [v,o] of [[local,0],[dir,2]]){
    v.setUint16(o+4,20,true);v.setUint16(o+6,0x0800,true);
    v.setUint16(o+12,((2026-1980)<<9)|(12<<5)|22,true);
    v.setUint32(o+14,~crc,true);v.setUint32(o+18,data.length,true);v.setUint32(o+22,data.length,true);
    v.setUint16(o+26,name.length,true);
   }
   dir.setUint32(42,cursor,true);
   header.push(local,name,data);directory.push(dir,name);
   cursor+=30+name.length+data.length;central+=46+name.length;
  }
  const end=view(22);end.setUint32(0,0x06054b50,true);
  end.setUint16(8,directory.length/2,true);end.setUint16(10,directory.length/2,true);
  end.setUint32(12,central,true);end.setUint32(16,cursor,true);
  return new Blob([...header,...directory,end],{type:'application/zip'});
 }
 const api={fps,parts,combine,filesize,clock,frames,duration,stamp,stats,fit,joins,pack};
 if(typeof module!=='undefined')module.exports=api;
 else window.CutPlan=api;
})();
