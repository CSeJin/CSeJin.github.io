// 거북이 상태 페이지: assets/data/status.json을 읽어 그립니다.
{
const $=id=>document.getElementById(id);
const cv=$('scene'),ctx=cv.getContext('2d');
const S={commits:0,posts:0,idle:0,noBlog:true};
const A=cv.dataset.assets||'/assets';
let W=0,H=0,band={};
let berries=[],parts=[],clouds=[],specks=[],ate=0,missed=0,regrow=0;
const mkT=(name,kind)=>({name,kind,x:0,y:0,tx:0,ty:0,dir:1,ph:0,mode:'walk',wait:0,goal:null,eat:0,food:null,ok:false});
const turtles=[mkT('초록 거북','green'),mkT('레드풋 거북','red')];
let T=turtles[0];
const img=n=>{const i=new Image();i.src=n;return i};
const IM={p1:img(A+'/img/palm1.png'),p2:img(A+'/img/palm2.png'),st:img(A+'/img/strawberry.png')};
const ok=i=>i.complete&&i.naturalWidth>0;
const rnd=(a,b)=>a+Math.random()*(b-a);
// 블로그를 아직 연결하지 않았으면 성공률은 75%로 고정해요.
const rate=()=>S.noBlog?.75:[.3,.55,.75,.9][Math.min(S.posts,3)];
const MAXB=10,MAXS=3,REGROW=15;
const nStraw=()=>Math.min(S.posts,MAXS),nBlue=()=>Math.min(S.commits,MAXB);
const sleepy=()=>S.idle>=7;
const dark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches};

function layout(){
  band={sky:H*.36,shore:H*.6,sandA:H*.45,sandB:H*.545,seaA:H*.68,seaB:H*.93,s:Math.max(24,H*.09)};
}
function resize(){
  const w=cv.clientWidth,h=Math.round(Math.min(560,Math.max(340,w*.58)));
  const ox=W||w,oy=H||h;
  W=w;H=h;cv.style.height=h+'px';
  const d=devicePixelRatio||1;cv.width=W*d;cv.height=H*d;ctx.setTransform(d,0,0,d,0,0);
  layout();
  turtles.forEach(t=>{t.x*=W/ox;t.y*=H/oy;t.tx*=W/ox;t.ty*=H/oy});
  berries.forEach(b=>{b.x=b.u*W;b.y=band.sandA+b.v*(band.sandB-band.sandA)});
  specks=Array.from({length:Math.round(W/6)},()=>({x:rnd(0,W),y:rnd(band.sky+H*.03,band.shore)}));
}
function makeBerries(){
  const mk=k=>{const u=rnd(.08,.92),v=Math.random();return{k,u,v,x:u*W,y:band.sandA+v*(band.sandB-band.sandA),eaten:false,g:1,t:0}};
  berries=[...Array.from({length:nBlue()},()=>mk('b')),...Array.from({length:nStraw()},()=>mk('s'))];
  turtles.forEach(t=>{if(t.goal&&!berries.includes(t.goal))t.goal=null});
}
function pick(){
  const left=berries.filter(b=>!b.eaten&&!turtles.some(o=>o!==T&&(o.goal===b||o.food===b)));
  if(sleepy()){T.goal=null;T.tx=Math.min(Math.max(T.x,W*.1),W*.9);T.ty=rnd(band.sandA,band.sandB);return}
  if(left.length&&Math.random()<.55){
    const b=left.reduce((m,c)=>Math.hypot(c.x-T.x,c.y-T.y)<Math.hypot(m.x-T.x,m.y-T.y)?c:m);
    const side=b.x>=T.x?1:-1;T.goal=b;T.tx=b.x-side*band.s*(b.k==='s'?2.15:1.05);T.ty=b.y;return
  }
  T.goal=null;T.tx=rnd(W*.06,W*.94);
  T.ty=Math.random()<.5?rnd(band.seaA,band.seaB):rnd(band.sandA,band.sandB);
}
function burst(type,x,y,n,txt){for(let i=0;i<n;i++)parts.push({type,txt,x:x+rnd(-8,8),y,vy:rnd(14,28),vx:rnd(-6,6),age:0,life:rnd(1.4,2.2)})}

let last=performance.now(),acc=0;
function step(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;acc+=dt;
  update(dt);draw(acc);requestAnimationFrame(step);
}
function update(dt){
  turtles.forEach(t=>{T=t;updT(dt)});
  const full={b:S.commits>=MAXB,s:S.posts>=MAXS};
  berries.forEach(b=>{if(b.eaten&&full[b.k]){b.t+=dt;if(b.t>REGROW){const u=rnd(.08,.92),v=Math.random();Object.assign(b,{u,v,x:u*W,y:band.sandA+v*(band.sandB-band.sandA),eaten:false,g:0,t:0})}}});
  berries.forEach(b=>{if(b.g<1&&!turtles.some(t=>t.food===b))b.g=Math.min(1,b.g+dt*1.5)});
  parts.forEach(p=>{p.age+=dt;p.y-=p.vy*dt;p.x+=p.vx*dt});
  parts=parts.filter(p=>p.age<p.life);
  clouds.forEach(c=>{c.x+=c.v*dt;if(c.x-c.r*3>W)c.x=-c.r*3});
  ui();
}
function updT(dt){
  const s=band.s,inSea=T.y>band.shore+H*.02;
  if(T.mode==='sleep'){
    if(!sleepy()){T.mode='walk';pick()}
    else if(Math.random()<dt*.8)burst('z',T.x+T.dir*s*.5,T.y-s*.5,1);
  }else if(T.eat>0){
    T.eat-=dt;if(T.ok&&T.food)T.food.g=Math.max(.12,T.eat/T.dur);
    if(T.eat<=0){
      const g=T.food;T.food=null;
      if(T.ok){g.eaten=true;g.g=1;ate++;burst('txt',T.x+T.dir*s,T.y-s*1.2,1,'꿀꺽')}
      else{missed++;g.u=Math.min(.94,Math.max(.06,g.u+T.dir*rnd(.04,.08)));g.x=g.u*W;burst('txt',T.x+T.dir*s,T.y-s*.9,1,'…')}
      T.wait=rnd(.8,1.6);
    }
  }else if(T.wait>0){
    T.wait-=dt;if(T.wait<=0)pick();
  }else{
    const dx=T.tx-T.x,dy=T.ty-T.y,d=Math.hypot(dx,dy);
    const v=H*.05*(inSea?1.5:1);
    if(d<3){
      if(sleepy()&&!inSea){T.mode='sleep'}
      else if(T.goal&&!T.goal.eaten&&!turtles.some(o=>o!==T&&o.food===T.goal)){T.dir=T.goal.x>=T.x?1:-1;T.food=T.goal;T.ok=Math.random()<rate();T.dur=T.ok?(T.goal.k==='s'?5:2.2):1.4;T.eat=T.dur;T.goal=null}
      else T.wait=rnd(.8,3);
    }else{
      T.x+=dx/d*v*dt;T.y+=dy/d*v*dt;if(Math.abs(dx)>2)T.dir=dx>0?1:-1;
      T.ph+=dt*(inSea?5:9);
      if(!sleepy()&&Math.random()<dt*.12)T.wait=rnd(1.5,4);
    }
  }
  T.mode=T.mode==='sleep'?'sleep':(T.y>band.shore+H*.02?'swim':'walk');
  if(T.mode==='swim'&&Math.random()<dt*1.5)burst('bubble',T.x+T.dir*s,T.y-s*.5,1);
}

function pal(){return dark()?{sky:'#1b2a4a',sand:'#b9a06a',sand2:'#a58c58',wet:'#8d7a52',sea:'#1f5d8f',deep:'#174a75',foam:'rgba(220,235,255,.6)',cloud:'rgba(220,228,245,.18)',line:'#0f1a14'}:{sky:'#9fd8f5',sand:'#f3d68e',sand2:'#e7c374',wet:'#d9b46a',sea:'#5ab5e8',deep:'#3b93d6',foam:'rgba(255,255,255,.85)',cloud:'#fff',line:'#2a3a2c'}}

function draw(t){
  const P=pal(),s=band.s;
  ctx.fillStyle=P.sky;ctx.fillRect(0,0,W,band.sky+H*.06);
  if(dark()){
    ctx.fillStyle='#fff';for(let i=0;i<40;i++){const x=(i*97.3)%W,y=(i*53.7)%(band.sky*.9);ctx.globalAlpha=.4+.4*Math.sin(t*2+i);ctx.fillRect(x,y,2,2)}ctx.globalAlpha=1;
    ctx.fillStyle='#f4efd0';ctx.beginPath();ctx.arc(W*.14,H*.12,s*.8,0,7);ctx.fill();
    ctx.fillStyle=P.sky;ctx.beginPath();ctx.arc(W*.14+s*.35,H*.12-s*.15,s*.7,0,7);ctx.fill();
  }else{
    const cx=W*.13,cy=H*.13,r=s*.85;ctx.strokeStyle='#f6c431';ctx.lineWidth=3;ctx.lineCap='round';
    for(let i=0;i<10;i++){const a=i/10*Math.PI*2+t*.15;ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*r*1.3,cy+Math.sin(a)*r*1.3);ctx.lineTo(cx+Math.cos(a)*r*1.75,cy+Math.sin(a)*r*1.75);ctx.stroke()}
    ctx.fillStyle='#ffd84d';ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();
  }
  ctx.fillStyle=P.cloud;clouds.forEach(c=>{ctx.beginPath();ctx.arc(c.x,c.y,c.r,0,7);ctx.arc(c.x+c.r*1.1,c.y-c.r*.4,c.r*1.25,0,7);ctx.arc(c.x+c.r*2.2,c.y,c.r*.95,0,7);ctx.rect(c.x,c.y,c.r*2.2,c.r*.9);ctx.fill()});
  ctx.strokeStyle=dark()?'#c9d3e6':'#2a3a4a';ctx.lineWidth=1.6;
  for(let i=0;i<3;i++){const bx=((t*18+i*W*.37)%(W+60))-30,by=H*(.08+i*.06)+Math.sin(t+i)*4,w=7+Math.sin(t*6+i)*2;ctx.beginPath();ctx.moveTo(bx-8,by-w*.5);ctx.quadraticCurveTo(bx-4,by-w,bx,by);ctx.quadraticCurveTo(bx+4,by-w,bx+8,by-w*.5);ctx.stroke()}

  ctx.fillStyle=P.sand;ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(0,band.sky+H*.02);
  for(let x=0;x<=W;x+=12)ctx.lineTo(x,band.sky+H*.02-Math.sin(x/W*Math.PI*2.2+.6)*H*.025);
  ctx.lineTo(W,H);ctx.fill();
  ctx.fillStyle=P.sand2;specks.forEach(p=>ctx.fillRect(p.x,p.y,2,2));
  if(ok(IM.p1)){const h=s*4.6,w=h*IM.p1.naturalWidth/IM.p1.naturalHeight;ctx.drawImage(IM.p1,W*.88-w/2,band.sandA-h+s*.15,w,h)}
  if(ok(IM.p2)){const h=s*3.4,w=h*IM.p2.naturalWidth/IM.p2.naturalHeight;ctx.drawImage(IM.p2,W*.1-w/2,band.sandA-h+s*.35,w,h)}

  const shore=band.shore,sw=Math.sin(t*.9)*H*.012;
  ctx.fillStyle=P.wet;wave(shore-H*.015+sw,6,t*.6);
  const items=[...berries.map(b=>({y:b.y,f:()=>berry(b,s)}))];
  turtles.forEach(t=>{if(t.mode!=='swim')items.push({y:t.y,f:()=>{T=t;turtle(s,P)}})});
  items.sort((a,b)=>a.y-b.y).forEach(i=>i.f());

  ctx.fillStyle=P.sea;wave(shore+sw,8,t);
  ctx.fillStyle=P.foam;ctx.globalAlpha=.9;
  ctx.beginPath();for(let x=0;x<=W;x+=8){const y=shore+sw+Math.sin(x/38+t)*3;x?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.lineWidth=3;ctx.strokeStyle=P.foam;ctx.stroke();ctx.globalAlpha=1;
  ctx.fillStyle=P.deep;wave(H*.8,10,t*.7+2);
  turtles.forEach(t=>{if(t.mode==='swim'){T=t;turtle(s,P)}});
  ctx.strokeStyle=P.foam;ctx.lineWidth=2;ctx.globalAlpha=.55;
  for(let i=0;i<7;i++){const y=shore+H*.06+i*H*.05,o=(t*14*(i%2?1:-1)+i*90)%W;ctx.beginPath();for(let k=0;k<3;k++){const x=(o+k*W/3+W)%W;ctx.moveTo(x,y);ctx.quadraticCurveTo(x+14,y-6,x+28,y)}ctx.stroke()}
  ctx.globalAlpha=1;
  parts.forEach(p=>{const a=1-p.age/p.life;ctx.globalAlpha=a;
    if(p.type==='txt'){ctx.fillStyle=dark()?'#e9ece8':'#2a3a4a';ctx.font=`700 ${Math.round(s*.32)}px Pretendard,sans-serif`;ctx.textAlign='center';ctx.fillText(p.txt,p.x,p.y);ctx.textAlign='start'}
    else if(p.type==='z'){ctx.fillStyle=dark()?'#e9ece8':'#2a3a4a';ctx.font=`700 ${Math.round(s*.35+p.age*6)}px Pretendard,sans-serif`;ctx.fillText('z',p.x,p.y)}
    else{ctx.strokeStyle='rgba(255,255,255,.9)';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(p.x,p.y,3+p.age*2,0,7);ctx.stroke()}
  });ctx.globalAlpha=1;
  turtles.forEach(u=>{if(u.eat>0&&u.food)bubble(u,s)});
}
function bubble(u,s){
  const dots='.'.repeat(1+Math.floor(acc*3)%3),txt=u.ok?'냠냠 먹는 중'+dots:'냠'+dots;
  ctx.font=`700 ${Math.round(Math.max(12,s*.3))}px Pretendard,sans-serif`;
  const pw=ctx.measureText(u.ok?'냠냠 먹는 중...':'냠...').width,bw=pw+s*.5,bh=s*(u.ok?.72:.55);
  const bx=Math.min(W-bw-4,Math.max(4,u.x-bw/2)),by=u.y-s*1.8-bh;
  ctx.fillStyle=dark()?'#1a201e':'#fff';ctx.strokeStyle=dark()?'#e9ece8':'#2a3a4a';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.roundRect(bx,by,bw,bh,bh*.35);ctx.moveTo(u.x-5,by+bh);ctx.lineTo(u.x,by+bh+7);ctx.lineTo(u.x+5,by+bh);ctx.fill();ctx.stroke();
  ctx.fillStyle=dark()?'#e9ece8':'#2a3a4a';ctx.textBaseline='middle';ctx.fillText(txt,bx+s*.25,by+(u.ok?bh*.38:bh/2));ctx.textBaseline='alphabetic';
  if(u.ok){const px=bx+s*.25,pw2=bw-s*.5,py=by+bh*.72;ctx.fillStyle=dark()?'#2a322f':'#e7e4dc';ctx.fillRect(px,py,pw2,4);ctx.fillStyle=u.food.k==='s'?'#e8394a':'#3b3f9f';ctx.fillRect(px,py,pw2*(1-u.eat/u.dur),4)}
}
function wave(y,amp,ph){ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(0,y);for(let x=0;x<=W;x+=10)ctx.lineTo(x,y+Math.sin(x/60+ph)*amp*.6+Math.sin(x/23+ph*1.3)*amp*.25);ctx.lineTo(W,H);ctx.fill()}
function palm(x,y,s,P,t){
  ctx.strokeStyle='#8a5a32';ctx.lineWidth=s*.28;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x-s*.5,y-s*1.6,x+s*.2,y-s*3);ctx.stroke();
  const tx=x+s*.2,ty=y-s*3;ctx.strokeStyle=dark()?'#3f7a4a':'#3fa55a';ctx.lineWidth=s*.22;
  for(let i=0;i<6;i++){const a=-Math.PI/2+(i-2.5)*.55+Math.sin(t*1.2+i)*.04;ctx.beginPath();ctx.moveTo(tx,ty);ctx.quadraticCurveTo(tx+Math.cos(a)*s*1.2,ty+Math.sin(a)*s*1.2-s*.3,tx+Math.cos(a)*s*1.9,ty+Math.sin(a)*s*1.4+s*.6);ctx.stroke()}
  ctx.fillStyle='#7a4a26';ctx.beginPath();ctx.arc(tx-s*.12,ty+s*.15,s*.16,0,7);ctx.arc(tx+s*.15,ty+s*.18,s*.16,0,7);ctx.fill();
}
function berry(b,s){
  if(b.eaten)return;
  if(b.k==='s')return straw(b,s);
  const r=s*.2*b.g;
  ctx.fillStyle='rgba(0,0,0,.12)';ctx.beginPath();ctx.ellipse(b.x,b.y+r*.9,r*1.1,r*.35,0,0,7);ctx.fill();
  ctx.fillStyle='#3b3f9f';ctx.beginPath();ctx.arc(b.x,b.y,r,0,7);ctx.fill();
  ctx.fillStyle='rgba(255,255,255,.45)';ctx.beginPath();ctx.arc(b.x-r*.35,b.y-r*.35,r*.3,0,7);ctx.fill();
  ctx.fillStyle='#4caf50';ctx.beginPath();ctx.ellipse(b.x+r*.3,b.y-r*1.05,r*.45,r*.2,-.5,0,7);ctx.fill();
  ctx.strokeStyle='#23255e';ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(b.x-r*.25,b.y-r*.75);ctx.lineTo(b.x,b.y-r*.5);ctx.lineTo(b.x+r*.25,b.y-r*.75);ctx.stroke();
}
function straw(b,s){
  const r=s*1.0*b.g;
  if(r<1)return;
  ctx.fillStyle='rgba(0,0,0,.13)';ctx.beginPath();ctx.ellipse(b.x,b.y+r*.45,r*.9,r*.22,0,0,7);ctx.fill();
  const im=IM.st;if(!ok(im))return;
  const h=r*2.3,w=h*im.naturalWidth/im.naturalHeight;
  ctx.drawImage(im,b.x-w/2,b.y+r*.5-h,w,h);
}
function heart(x,y,r){ctx.fillStyle='#ff6f9f';ctx.beginPath();ctx.moveTo(x,y+r);ctx.bezierCurveTo(x-r*1.6,y,x-r*.8,y-r*1.2,x,y-r*.4);ctx.bezierCurveTo(x+r*.8,y-r*1.2,x+r*1.6,y,x,y+r);ctx.fill()}
const LOOK={
  green:{skin:'#9fd17d',skin2:'#83b866',rim:'#c9b26b',shell:'#5f9a45',shellN:'#4d7a3a',seam:'rgba(30,50,25,.55)',dome:.66,lid:.85,smile:false},
  red:{skin:'#c48570',skin2:'#a86c58',rim:'#5f4c46',shell:'#78625b',shellN:'#62504a',seam:'#3e302b',scute:'#e2a63c',spot:'#e2492e',dome:.76,happy:true,smile:true}
};
function turtle(s,P){
  const C=LOOK[T.kind],swim=T.mode==='swim',sleep=T.mode==='sleep',ph=T.ph;
  ctx.save();ctx.translate(T.x,T.y);
  if(!swim){ctx.fillStyle='rgba(0,0,0,.14)';ctx.beginPath();ctx.ellipse(0,s*.32,s*1.05,s*.16,0,0,7);ctx.fill()}
  ctx.scale(T.dir,1);
  if(sleep)ctx.translate(0,s*.24);
  if(swim)ctx.rotate(Math.sin(ph*.5)*.07);
  ctx.lineWidth=Math.max(1.5,s*.05);ctx.strokeStyle=P.line;ctx.lineJoin='round';ctx.lineCap='round';
  const leg=(lx,off,far)=>{
    ctx.save();ctx.fillStyle=far?C.skin2:C.skin;
    if(swim){ctx.translate(lx,0);ctx.rotate(Math.sin(ph+off)*.6+(lx>0?-.5:.5));ctx.beginPath();ctx.ellipse(0,s*.12,s*.14,s*.36,0,0,7);ctx.fill();ctx.stroke()}
    else{const lift=Math.max(0,Math.sin(ph+off))*s*.08,sw=Math.cos(ph+off)*s*.08,x0=lx-s*.13+sw,y0=-s*.05-lift;ctx.beginPath();ctx.roundRect(x0,y0,s*.26,s*.36,s*.1);ctx.fill();ctx.stroke();
      if(C.spot&&!far){ctx.fillStyle=C.spot;[[.07,.1],[.17,.17],[.08,.24]].forEach(([a,b])=>{ctx.beginPath();ctx.arc(x0+s*a,y0+s*b,s*.04,0,7);ctx.fill()})}}
    ctx.restore();
  };
  if(!sleep){
    leg(-s*.45,Math.PI,1);leg(s*.5,0,1);
    ctx.fillStyle=C.skin;ctx.beginPath();ctx.moveTo(-s*.85,-s*.12);ctx.lineTo(-s*1.12,-s*.02);ctx.lineTo(-s*.82,s*.02);ctx.fill();ctx.stroke();
    const hb=Math.sin(ph*1.2)*s*.015,hx=s*1.04,hy=-s*.36+hb,chew=T.eat>0&&T.ok;
    ctx.fillStyle=C.skin;ctx.beginPath();ctx.ellipse(s*.8,-s*.22,s*.3,s*.16,-.5,0,7);ctx.fill();
    ctx.beginPath();ctx.ellipse(hx,hy,s*.27,s*.3,0,0,7);ctx.fill();ctx.stroke();
    if(C.spot){ctx.save();ctx.beginPath();ctx.ellipse(hx,hy,s*.27,s*.3,0,0,7);ctx.clip();ctx.fillStyle=C.spot;
      ctx.beginPath();ctx.ellipse(hx-s*.16,hy-s*.2,s*.12,s*.08,-.3,0,7);ctx.fill();
      ctx.beginPath();ctx.ellipse(hx-s*.14,hy+s*.06,s*.06,s*.045,0,0,7);ctx.fill();
      ctx.restore()}
    const ex=hx+s*.06,ey=hy-s*.06,er=s*.11,blink=((acc+(T.kind==='red'?2:0))%4.3)<.15,lid=blink?er*2:er*C.lid;
    if(C.happy){ctx.beginPath();ctx.arc(ex,ey+er*.4,er*.75,Math.PI*1.15,Math.PI*1.85);ctx.stroke()}
    else{
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(ex,ey,er,0,7);ctx.fill();ctx.stroke();
    ctx.fillStyle=P.line;ctx.beginPath();ctx.arc(ex+s*.02,ey+s*.02,s*.03,0,7);ctx.fill();
    ctx.save();ctx.beginPath();ctx.arc(ex,ey,er,0,7);ctx.clip();
    ctx.fillStyle=C.skin2;ctx.fillRect(ex-er,ey-er,er*2,lid);ctx.restore();
    ctx.beginPath();ctx.moveTo(ex-er*1.05,ey-er+lid);ctx.lineTo(ex+er*1.05,ey-er+lid);ctx.stroke();
    }
    ctx.beginPath();
    if(chew&&Math.sin(acc*14)>0){ctx.ellipse(hx+s*.18,hy+s*.15,s*.05,s*.035,0,0,7)}
    else if(C.smile){ctx.moveTo(hx+s*.04,hy+s*.13);ctx.quadraticCurveTo(hx+s*.15,hy+s*.2,hx+s*.25,hy+s*.12)}
    else{ctx.moveTo(hx+s*.04,hy+s*.16);ctx.lineTo(hx+s*.25,hy+s*.15)}
    ctx.stroke();
  }
  ctx.fillStyle=C.rim;ctx.beginPath();ctx.roundRect(-s*.95,-s*.2,s*1.9,s*.2,s*.1);ctx.fill();ctx.stroke();
  ctx.fillStyle=dark()?C.shellN:C.shell;ctx.beginPath();ctx.ellipse(0,-s*.18,s*.88,s*C.dome,0,Math.PI,0);ctx.closePath();ctx.fill();ctx.stroke();
  const d=C.dome/.66;
  const hex=(cx,cy,r,fill)=>{ctx.beginPath();for(let i=0;i<6;i++){const a=i/6*Math.PI*2;ctx.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.8)}ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}else ctx.stroke()};
  const cells=[[0,-s*.5*d,s*.22],[-s*.47,-s*.36*d,s*.17],[s*.47,-s*.36*d,s*.17]];
  ctx.strokeStyle=C.seam;ctx.lineWidth=Math.max(1,s*.035);
  cells.forEach(([x,y,r])=>{hex(x,y,r);if(C.scute)hex(x,y,r*.55,C.scute)});
  if(C.scute){ctx.fillStyle=C.scute;[[-s*.78,-s*.24],[s*.78,-s*.24],[-s*.2,-s*.25],[s*.22,-s*.25]].forEach(([x,y])=>{ctx.beginPath();ctx.arc(x,y,s*.05,0,7);ctx.fill()})}
  ctx.strokeStyle=P.line;ctx.lineWidth=Math.max(1.5,s*.05);
  if(!sleep){leg(-s*.55,0,0);leg(s*.4,Math.PI,0)}
  ctx.restore();
}

const pills=$('pills');
let prev='';
function ui(){
  const nb=berries.filter(b=>b.k==='b'),ns=berries.filter(b=>b.k==='s');
  const left=a=>a.filter(b=>!b.eaten).length;
  const st=t=>t.mode==='sleep'?'등딱지 속에서 자는 중':t.eat>0?'먹는 중':t.wait>0?'멍때리는 중':t.mode==='swim'?'헤엄 중':'걷는 중';
  const html=[['블루베리',`${left(nb)} / ${nb.length}`],['딸기',`${left(ns)} / ${ns.length}`],['먹이 성공률',Math.round(rate()*100)+'%'],['먹음 / 놓침',`${ate} / ${missed}`],...turtles.map(t=>[t.name,st(t)])].map(([k,v])=>`<span class="pill">${k}<b>${v}</b></span>`).join('');
  if(html!==prev){pills.innerHTML=html;prev=html}
}
const hoursSince=t=>t?Math.max(0,(Date.now()-Date.parse(t))/36e5):Infinity;
function daysSince(d){
  if(!d)return Infinity;
  const [y,m,dd]=String(d).split('-').map(Number),n=new Date();
  return Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(y,m-1,dd))/864e5);
}
function chip(label,value){const e=document.createElement('span'),b=document.createElement('b');b.className='mono';b.textContent=value;e.append(label+' ',b);return e}
function status(data){
  const dot=$('sDot'),txt=$('sText'),src=$('sSrc');src.replaceChildren();
  if(!data){dot.style.background='var(--mute)';txt.textContent='상태를 확인하지 못했어요';src.textContent='status.json을 불러오지 못했어요';return}
  const on=[data.github,data.tistory].filter(x=>x&&x.enabled!==false);
  if(!on.length){txt.textContent='수집 설정 전이에요';src.textContent='Actions에서 status.json을 만들면 거북이가 움직여요';return}
  const age=Math.max(...on.map(x=>hoursSince(x.fetched_at)),0);
  const stale=age>36||on.some(x=>!x.fetched_at);
  dot.style.background=stale?'var(--warn)':'var(--ok)';
  txt.textContent=stale?'갱신 지연: 데이터가 오래됐을 수 있어요':'정상 운영 중';
  if(data.github)src.append(chip('GitHub 커밋 7일',S.commits));
  if(data.tistory&&data.tistory.enabled!==false)src.append(chip('티스토리 글 30일',S.posts));
  src.append(chip('마지막 갱신',isFinite(age)?(age<1?'1시간 이내':Math.floor(age)+'시간 전'):'기록 없음'));
}
async function load(){
  let data=null;
  try{const r=await fetch((cv.dataset.status||A+'/data/status.json')+'?t='+Date.now(),{cache:'no-store'});if(r.ok)data=await r.json()}catch(e){}
  if(data){
    const g=data.github||{},b=data.tistory||{};
    S.noBlog=!data.tistory||data.tistory.enabled===false;
    S.commits=Math.max(0,+g.commits_7d||0);S.posts=Math.max(0,+b.posts_30d||0);
    const idle=Math.min(daysSince(g.last_active),b.enabled===false?Infinity:daysSince(b.last_post));
    S.idle=isFinite(idle)?idle:0;
  }
  status(data);makeBerries();turtles.forEach(t=>{T=t;pick()});
}

const ro=new ResizeObserver(resize);ro.observe(cv);
resize();
clouds=[{x:W*.3,y:H*.09,r:H*.035,v:6},{x:W*.62,y:H*.17,r:H*.028,v:4},{x:W*.85,y:H*.07,r:H*.032,v:5}];
turtles.forEach((t,i)=>{t.x=W*(.35+i*.3);t.y=i?band.seaA:band.sandB;t.tx=t.x;t.ty=t.y});
load();
if(matchMedia('(prefers-reduced-motion: reduce)').matches){setTimeout(()=>{update(.016);draw(0)},500)}else requestAnimationFrame(step);
}
