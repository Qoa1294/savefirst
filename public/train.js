(() => {
  'use strict';
  const W=1440,H=810,{sin,cos,floor,PI}=Math;
  let c,seed=281,cache;
  const rand=(a=1,b)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0; const u=seed/4294967296; return b===undefined?a*u:a+(b-a)*u};
  function grad(y,Y,...colors){let g=c.createLinearGradient(0,y,0,Y); colors.forEach((a,i)=>g.addColorStop(i/(colors.length-1),a));return g}
  function rect(x,y,w,h,f,r=0){
    c.fillStyle=f;if(!r)c.fillRect(x,y,w,h);else{c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
  }
  function oval(x,y,w,h,f,a=0){
    c.fillStyle=f;c.beginPath();c.ellipse(x,y,w,h,a,0,2*PI);c.fill()
  }
  function path(f,...p){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.fillStyle=f;c.fill()}
  function stroke(f,w,...p){c.beginPath();c.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);c.lineWidth=w;c.strokeStyle=f;c.stroke()}
  function group(x,y,s,fn){c.save();c.translate(x,y);c.scale(s,s);fn();c.restore()}
  function layer(width,height,scale,paint){
    let el=document.createElement('canvas');el.width=Math.ceil(width*scale);el.height=Math.ceil(height*scale);
    const prev=c;c=el.getContext('2d',{willReadFrequently:true});c.scale(el.width/width,el.height/height);paint();c=prev;
    return (x=0,y=0)=>c.drawImage(el,x,y,width,height)
  }
  function cloud(x,y,s){
    group(x,y,s,()=>{
      const shade='#97d1f3',light='#eafdff';
      const lobes=[[-236,-16,70],[-140,-46,87],[-86,-107,76],[5,-102,105],[52,-180,80],[121,-206,74],[130,-102,141],[233,-112,88],[309,-57,64],[342,-23,58],[31,-33,104]];
      function puff(x,y,r,f){
        oval(x,y,r*1.15,r,f);
        for(let k=0;k<25;k++){
          const a=rand(PI,2*PI),b=rand(.06,.35)*r;
          const X=x+cos(a)*r*1.1,Y=y+sin(a)*r*.92;
          oval(X,Y,b,b*.9,f);
          for(let i=0;i<7;i++){
            const t=rand(PI,PI*2);oval(X+b*cos(t),Y+b*.9*sin(t),rand(.03,.12)*r,rand(.03,.13)*r,f)
          }
        }
      }
      c.save();c.beginPath();c.rect(-420,-420,920,460);c.clip();
      for(const [X,Y,R] of lobes)puff(X,Y,R,'#fffef3');
      for(const [X,Y,R] of lobes)puff(X+17,Y+17,R*.94,light);
      for(const [X,Y,R] of lobes)puff(X+37,Y+46,R*.83,'#c1e7ff');
      for(const [X,Y,R] of lobes)puff(X+24,Y+79,R*.75,shade);
      for(let i=0;i<27;i++){
        let X=rand(-230,370),Y=-rand(100)*(.93+.5*sin(X/110)),R=rand(9,46);
        puff(X,Y,R,'#f9fffc');puff(X+R*.28,Y+R*.33,R*.89,'#ccecff');
      }
      c.restore();
      for(let i=0;i<38;i++){const X=rand(-416,455),Y=rand(-20,57);oval(X,Y,rand(10,106),rand(.8,4.5),i%4?'#ddf5ff':'#fff')}
    })
  }
  function sky(){
    rect(0,0,1700,510,grad(0,471,'#1453a2','#088ad0','#34b5ed','#89dfff','#d7fcff'));
    for(let j=0;j<47;j++){
      let x=rand(1740),y=rand(20,440),k=rand(16,320);
      path('#ffffff14',x,y,x+k,y-k*.3,x+k*.5,y-k*.111)
    }
    for(let i=0;i<10;i++)cloud(i*213,410+rand(24),rand(.13,.32));
    cloud(480,350,.38);cloud(175,322,.77);cloud(1215,336,1.03);cloud(1570,293,.59);cloud(910,372,.42);
    for(let i=0;i<24;i++){let x=rand(1600),y=rand(190,364);oval(x,y,rand(10,111),rand(.4,2.9),'#f7ffff92',-.046)}
    path('#f5ffffb0',-20,223,635,11,26,204);
    path('#ddf5ff63',-40,241,568,36,100,196);
  }
  function mountain(points,colors,bottom,rugged){
    const rim=[];
    for(let i=0;i<points.length-1;i++){
      let [x,y]=points[i],[X,Y]=points[i+1];
      for(let j=x;j<X;j+=3){
        const z=y+(Y-y)*(j-x)/(X-x)+rugged*(sin(j/18)*3+sin(j/7)*1.6+rand(4));rim.push(j,z);
      }
    }
    path(colors[0],...rim,rim.at(-2),bottom,rim[0],bottom);
    for(let i=0;i<rim.length;i+=2){
      let x=rim[i],y=rim[i+1],d=(bottom-y)*rand(.07,.84);
      if(d<=0)continue;
      if(rand()>.72)path(colors[1],x,y,x+rand(18),y+rand(12),x+d*1.2,y+d,x+d*.4,y+d*.67);
      for(let k=0;k<6;k++){
        let X=x+rand(9),Y=y+rand(d),s=rand(1,6)*rugged;
        oval(X,Y,s*1.75,s,colors[floor(rand(colors.length))],rand(-.4,.4))
      }
    }
  }
  function landscape(){
    rect(0,457,1730,360,grad(457,810,'#459ac8','#038dbb','#01b8ca','#12d6cf','#8ef6dd'));
    mountain([[-10,357],[231,298],[446,377],[531,358],[654,404],[740,383],[914,444],[1020,456],[1204,418],[1340,416],[1440,366],[1731,291]],['#76b5d3','#99cedd','#75b4d2'],458,1);
    mountain([[940,459],[1088,444],[1260,439],[1340,411],[1400,419],[1510,360],[1730,366]],['#478cb2','#6fb6c9','#5397b8'],464,1);
    mountain([[-10,222],[115,243],[207,281],[330,275],[442,345],[534,350],[679,414],[821,445],[851,470]],['#296e91','#4a989a','#64b19d','#3e8792'],470,1.4);
    mountain([[-10,264],[96,318],[210,320],[355,393],[510,409],[666,456],[730,478]],['#185e79','#328982','#5fb28c','#2a7676'],481,1.7);
    for(let i=0;i<540;i++){
      let x=rand(729),y=rand(337+.18*x,479),w=rand(4,17),h=rand(4,12);
      rect(x,y-h,w,h,i%3?'#e9ecda':'#9dc6ce');rect(x+w*.72,y-h,w*.34,h,'#6d9fb4');
      path(['#39708b','#c17851','#51949e','#426585'][i%4],x-2,y-h,x+w*.3,y-h-3,x+w*.8,y-h-3,x+w+2,y-h);
      for(let z=2;z<w*.75;z+=4)rect(x+z,y-h+2,2,3,'#43788d')
    }
    rect(0,479,721,3,'#f2eed4');
    for(let i=0;i<3900;i++){
      let y=rand(463,813),x=rand(1720),s=rand(.1,1.55)*(y-325)/360;
      let k=sin(x*.009+y*.063)+sin(y*.053);
      path(k>1?'#d3ffef70':i%4?'#c2ffff44':'#0c578f33',x,y,x+21*s,y-.8*s,x+rand(33,99)*s,y+.1*s,x+rand(15,51)*s,y+2*s)
    }
    for(let j=0;j<5;j++){
      let x=rand(700,1650),y=rand(471,547),s=(y-425)/89;
      group(x,y,s,()=>{path('#fffef4',0,-34,1,-4,12,-4);path('#efffff',-3,-26,-4,-3,-15,-3);path('#244e72',-17,0,16,0,9,5,-11,5);rect(-3,-35,1,34,'#566b8a')})
    }
  }
  const dark='#142f43',ink='#264551';
  function train(){
    // The far ends of the cars sit higher on screen as the viaduct recedes.
    [ -611,0,611 ].forEach((x,i)=>group(x+619,119,1,()=>car(i===2)))
  }
  function pane(x,y,w,h){
    rect(x,y,w,h,'#fff6ce',5);rect(x-1,y-1,w,h,'#815b47',5);rect(x+1,y+1,w-4,h-4,'#17303d',4);
    rect(x+4,y+4,w-10,h-11,grad(y,y+h,'#06273f','#0b4460','#54a9b3'),3);
    c.save();c.beginPath();c.rect(x+4,y+4,w-10,h-11);c.clip();
    rect(x+6,y+13,w,5,'#10374594');
    path('#54aac14a',x,y+7,x+w,y+19,x+w,y+31,x,y+18);
    path('#0c3c50a1',x,y+h-15,x+w*.4,y+h-24,x+w,y+h-12,x+w,y+h,x,y+h);
    if(w>60){
      rect(x+w/2-1,y,3,h,ink);rect(x+w/2-2,y,1,h,'#c2dfcf');
      rect(x,y+h*.65,w,3,'#123e4e');rect(x,y+h*.65,w,1,'#93babc');
    }
    path('#b4f5ff36',x+w*.43,y,x+w*.8,y,x+w*.35,y+h,x,y+h);
    c.restore();
  }
  function car(lead){
    rect(-9,21,15,144,dark);rect(-7,22,2,144,'#637778');
    rect(6,129,590,49,dark,6);
    for(const x of [58,474]){
      [x,x+66].forEach(X=>{oval(X,178,16,17,'#11283c');oval(X,178,11,12,'#56686c');oval(X,178,8,8,ink)});
      rect(x-16,165,98,17,'#384f56',3);
      for(let i=0;i<5;i++)rect(x-10,164+i*3,78,1.5,'#122939');
      for(let j=0;j<2;j++){rect(x+j*66-8,171,15,11,'#758380',2);rect(x+j*66-6,173,11,8,ink,1)}
    }
    for(let x=158;x<454;x+=64){rect(x,157,60,31,'#213e4f',2);rect(x,164,54,20,'#405960');for(let i=0;i<6;i++)rect(x+3,165+i*3,31,1,dark)}
    rect(5,-12,588,36,grad(-12,19,'#fcf0d0','#acb9ae','#647e7b','#394d53'),11);
    [48,222,391].forEach(x=>{
      rect(x,-27,127,18,'#788a87',3);rect(x,-28,126,3,'#faf1d8',2);rect(x+5,-22,104,9,'#384f56');
      for(let i=0;i<21;i++)rect(x+6+5*i,-22,2,9,'#8f9e93');
      rect(x+110,-23,14,6,'#aeb2a1')
    });
    if(lead){
      stroke(dark,4,101,-27,35,-64,103,-106);stroke('#344f5e',3,151,-27,64,-64,104,-106);
      stroke(dark,4,66,-106,145,-106);stroke('#e4e4c9',1.5,67,-108,145,-108);
      stroke(ink,2,66,-64,92,-34,34,-34);rect(32,-31,127,4,ink)
    }
    rect(0,0,601,158,'#7b422d',6);
    rect(1,1,599,154,grad(0,156,'#ef8a26','#ff8c20','#fc6713','#ed5015','#a83118'),5);
    rect(1,15,598,74,grad(15,90,'#e8c698','#fff1cd','#ffedc7'));
    rect(1,3,599,2,'#ffbd4f');rect(1,12,599,3,'#ca5118');rect(1,88,598,3,'#fff6d3');
    rect(0,130,599,4,'#ffcc81');rect(0,136,599,1,'#f4a454');rect(0,151,599,3,'#fe7626');
    for(const x of [26,254,482]){
      rect(x-3,12,87,5,'#a5592a');rect(x-3,10,87,3,'#ffe1a7');
      rect(x,16,81,138,'#84432a',2);rect(x+1,17,79,135,'#ffe6b8');
      rect(x+1,90,79,62,grad(90,153,'#fc671c','#e34b19'));
      rect(x+1,130,79,4,'#fbe4af');rect(x+40,16,2,136,'#663929');
      pane(x+6,23,30,60);pane(x+47,23,30,60);
      for(let k=0;k<2;k++){rect(x+33+11*k,91,4,15,'#b63e14',2);rect(x+33+11*k,93,2,11,'#ffb05c')}
      rect(x-1,149,84,6,'#644738');rect(x,150,84,2,'#f2c99a')
    }
    for(const x of [119,347]){
      pane(x,23,122,59);rect(x-1,20,124,2,'#a57757');
      rect(x+9,5,49,7,dark,2);rect(x+13,7,33,2,'#e4be7f');
      rect(x+97,96,16,5,'#f1e7be');rect(x+97,103,16,1,'#fff');
      for(let j=0;j<7;j++)rect(x+6,137+j*1.6,33,1,'#903418')
    }
    pane(5,23,16,59);pane(571,23,24,59);
    rect(584,94,4,39,'#8f4828');rect(585,94,2,39,'#ecd4a8');
    for(let i=0;i<64;i++)rect(rand(0,598),rand(112,146),rand(1,5),.7,'#ffcb7e63');
    if(!lead)return;
    c.save();c.translate(599,0);c.transform(1,-.225,0,1,0,0);
    rect(0,3,118,170,'#142934',11);rect(8,146,102,36,'#3a505c',4);
    rect(-3,-13,120,38,grad(-13,12,'#fbf6da','#a8ada1','#677c80'),13);
    rect(-3,0,122,157,grad(0,157,'#ef620e','#ff7613','#ff8010','#f6510c','#d3420d'),8);
    rect(-2,4,119,2,'#ffca61');rect(-1,13,117,78,'#ffefcc',3);rect(-1,87,117,5,'#fff3cc');
    rect(4,18,108,64,'#644232',6);
    for(const [x,w] of [[6,35],[43,29],[74,36]]){
      rect(x,19,w,61,'#0a2334',4);
      rect(x+2,22,w-4,55,grad(20,78,'#0c324a','#176182','#378492'),3);
      path('#a7e7ed42',x+6,23,x+w-4,23,x+w-18,58,x+3,58);
      path('#0b2d41',x,71,x+7,67,x+w-4,68,x+w,78,x+1,78);
      stroke('#071e2e',1.4,x+4,78,x+w*.7,53,x+w*.47,63);
    }
    rect(41,3,34,12,ink,3);rect(44,5,28,8,'#162c38',2);rect(47,7,22,3,'#ffd891');
    rect(42,82,32,62,'#be4414');rect(43,82,30,61,'#ff8417');rect(43,82,30,10,'#fff2ca');
    rect(45,88,2,12,ink);rect(19,127,78,5,'#fff3c3');
    for(const x of [21,94]){
      rect(x-12,4,25,6,'#782e13',3);rect(x-9,5,18,3,'#ffcd73',1);
      rect(x-14,96,28,24,'#f4b259',8);rect(x-13,96,26,22,'#693622',7);
      oval(x,107,9,9,'#e8cc8a');oval(x,107,7,7,'#ffffe5');
      let g=c.createRadialGradient(x,107,3,x,107,25);g.addColorStop(0,'#fffcbfa3');g.addColorStop(1,'#ff9b3000');rect(x-25,82,50,50,g);
      rect(x-7,135,15,6,'#822a1c',3);rect(x-5,136,10,3,'#ff5a24')
    }
    rect(4,150,109,5,'#85391f');rect(7,155,102,20,'#c1b597',3);rect(38,154,42,24,dark);
    rect(47,158,24,14,'#57616a');rect(49,162,20,9,'#112f41');
    for(const x of [14,88])for(let i=0;i<4;i++)rect(x,158+3*i,16,2,'#324652');
    stroke('#f4d6aa',1.6,113,19,113,87);c.restore();
  }
  function bridge(){
    path('#234959',130,45,278,45,250,93,240,418,140,418,153,91);
    path('#87a69a',164,59,266,59,249,95,241,418,157,418,168,95);
    path('#537581',164,59,266,59,249,95,220,145,164,191);
    for(let i=0;i<260;i++)rect(rand(168,242),rand(96,309),rand(.6,2),rand(4,27),'#0640591e');
    rect(124,58,150,22,'#123643');rect(141,59,136,14,'#5f8080');rect(147,58,134,3,'#9bb4a2');
    rect(-.5,0,421,62,dark);rect(0,16,420,35,'#235565');
    rect(0,10,420,6,'#629283');rect(0,51,420,6,'#528787');
    rect(0,1,420,2,'#e3bc78');
    for(let i=0;i<420;i+=60){
      rect(i+3,15,8,37,dark);rect(i+3,15,4,37,'#689d90');rect(i+3,-4,36,5,'#293a3a');
      stroke('#366c74',5,i+11,48,i+57,19);stroke('#193e50',2,i+11,51,i+57,22);
      for(let j=0;j<4;j++)rect(i+4,21+j*8,2,2,'#a4b895')
    }
  }
  function pole(){
    rect(70,0,12,396,ink);rect(79,0,4,396,'#85a39e');
    stroke(ink,5,80,5,219,27,83,80);
    stroke(ink,3,80,29,243,29);stroke(ink,2,137,27,183,6,254,6);
    for(let i=0;i<7;i++)rect(93+i*4,19,2,20,'#527075');
    rect(63,106,23,53,'#45626a');rect(60,106,31,4,ink);
  }
  function foliage(){
    for(let i=0;i<44;i++){
      let x=rand(420),y=97+x*.65+rand(-60,136);
      oval(x,y,rand(40,72),rand(25,55),'#094e55');
      for(let k=0;k<126;k++){
        const a=rand(PI*2),d=rand(73),t=sin(a)*d;
        oval(x+cos(a)*d,y+t*.81,rand(2,11),rand(1,4.6),t<-44?(rand()<.55?'#aed64a':'#7dbe44'):t<-22?'#389248':rand()<.55?'#0f6553':'#116353',a+rand(1));
      }
    }
  }
  function init(){
    seed=485;
    const l=(w,h,f,s=1)=>layer(w,h,s,f);
    return {sky:l(1680,490,sky),land:l(1700,810,landscape),car:l(1958,317,train,1.25),b:l(420,420,bridge),p:l(265,400,pole),green:l(510,390,foliage)}
  }
  window.drawCoast=function(canvas,seconds=0,thumbnail=false){
    if(!cache)cache=init();
    const t=seconds,{sky,land,car,b,p,green}=cache;
    c=canvas.getContext('2d',{willReadFrequently:true}); c.save();c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    const z=(thumbnail?1.12:1)+.06*(1-cos(t*.47));
    c.translate(760,430);c.scale(z,z);c.translate(-760,-430);
    sky(-87+75*cos(t*.071));land(-119+105*cos(.133*t+.8));
    seed=345;
    for(let i=0;i<(thumbnail?45:240);i++){
      let x=(rand(1500)+15000-t*12)%1500,y=rand(465,810),v=Math.max(0,sin(t*3+20*i));
      c.globalAlpha=v*.89;rect(x,y,rand(1,15)*v,1+v,'#fffef0');
      if(i%11===0&&v>.85){const a=(v-.85)*44;path('#fff',x-a,y,x-1,y-1,x,y-a*1.4,x+1,y-1,x+a,y,x+1,y+1,x,y+a*1.4,x-1,y+1)}
    }
    c.globalAlpha=1;
    for(let i=0;i<8;i++){
      let x=364+rand(460)+sin(t*.23+i*.17)*65,y=rand(71,213)+sin(t*.78+i*2)*9,s=rand(.36,1.19),h=sin(t*4+i)*4-3;
      group(x,y,s,()=>path('#204d68',-11,h,-5,h*.91,0,-1,4,h-1,10,h-3,4,h+1,0,2,-5,h+1))
    }
    c.save();c.transform(1,.062,0,1,0,34);
    stroke('#143449',2,0,154,1440,154);stroke('#254552',1,0,151,1440,151);
    for(let x=86-(t*136)%883;x<2400;x+=883){
      c.beginPath();c.moveTo(x-883,114);c.quadraticCurveTo(x-442,166,x,114);c.lineWidth=1.4;c.strokeStyle=ink;c.stroke();
      for(let i=0;i<7;i++){let u=i/7;stroke('#244654',.8,x-u*883,114+104*u*(1-u),x-u*883,154)}
      p(x-76,110);
    }
    let trainX=-818+112*sin(t*.32)+33*sin(t*.74);
    car(trainX,141);
    for(let x=-(t*136)%420;x<1440;x+=420)b(Math.floor(x),455);
    c.restore();
    green(-70+46*sin(t*1.4),562);
    c.translate(1440,0);c.scale(-1,1);green(-134+58*sin(t*1.1),620);
    c.restore();
  }
})();
