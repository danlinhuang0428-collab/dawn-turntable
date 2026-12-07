/* 黎明鸟鸣唱片机 v4（30 cm 版，只有地图盘）· 3D 模型（单位 mm）
   坐标：底板局部坐标系，底板正面 z = 0，+z 朝前，+y 沿板面向上。整机绕 X 轴后仰约 45°。 */
(function(){
const T = THREE, PI = Math.PI, D2R = PI/180;

/* ===== 尺寸 ===== */
const PL  = {half:150, t:6.35};                       // 300×300，1/4" 亚克力
const MAP = {R:120,   rIn:15, z0:4,  t:3.175};         // Ø240，1/8"
const MAPC = MAP.z0+MAP.t/2;                           // 地图盘中面
const FB = {R:42, z0:10, z1:32};                       // 前盒 Ø84
const TOWER_H = 20;                                    // 唱臂塔座高度
const RB = {R:60, z0:-48, z1:-PL.t};                   // 后盒 Ø120
const ULN_C = [35.26,0];                               // ULN2003 板中心（粘在后盒前壁垫块上）
const LEGS = [[-100,128],[100,128]];
const MAG_R = 100;                                     // 地图盘磁铁 / 零点霍尔半径
const LEG_DROP = 274;                                  // 腿从底板背面伸出的长度（到橡胶脚套底）
const PIVOT = [124,84], TIP_ON = [100*Math.cos(-10*D2R),100*Math.sin(-10*D2R)];
const ARM_L = Math.hypot(TIP_ON[0]-PIVOT[0], TIP_ON[1]-PIVOT[1]);
const A_ON = Math.atan2(TIP_ON[1]-PIVOT[1], TIP_ON[0]-PIVOT[0]), A_OFF = A_ON+20*D2R;
const STYLUS = Math.atan2(TIP_ON[1], TIP_ON[0]);
const aM = 110*D2R, rM = MAP.R+10;                     // 地图盘驱动轮（28BYJ-48）
const pol = (a,r)=>[r*Math.cos(a), r*Math.sin(a)];
const ST = {plate:1, idler:2, motor:3, tower:4, rear:5, board:6, wire:7, map:8, front:10, arm:11, leg:12};
const USB_A = 252.9*D2R;                               // USB 线出后盒的角度

/* ===== 场景 ===== */
const viewer = document.getElementById('viewer');
const renderer = new T.WebGLRenderer({antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.outputEncoding = T.sRGBEncoding;
viewer.appendChild(renderer.domElement);
const scene = new T.Scene(); scene.background = new T.Color(0x0e121b);
const camera = new T.PerspectiveCamera(32,1,1,6000);
const controls = new T.OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
scene.add(new T.HemisphereLight(0xdfe6ff,0x20242e,.75));
const d1 = new T.DirectionalLight(0xffffff,.9); d1.position.set(300,700,700); scene.add(d1);
const d2 = new T.DirectionalLight(0xffd6b0,.4); d2.position.set(-500,200,-600); scene.add(d2);
const grid = new T.GridHelper(1600,32,0x2b3346,0x1c2230); scene.add(grid);

/* ===== 材质 ===== */
function M(k){
  const S=o=>new T.MeshStandardMaterial(o);
  switch(k){
    case 'acrylic': return new T.MeshPhysicalMaterial({color:0xcfe3ee,transparent:true,opacity:.16,roughness:.05,clearcoat:1,side:T.DoubleSide,depthWrite:false});
    case 'acrylicEdge': return S({color:0x9fd6e8,transparent:true,opacity:.55,roughness:.1});
    case 'alu': return S({color:0xbfc4cc,metalness:.85,roughness:.32});
    case 'steel': return S({color:0x9aa0a8,metalness:.9,roughness:.22});
    case 'brass': return S({color:0xc9a24a,metalness:.85,roughness:.3});
    case 'black': return S({color:0x1c1e23,roughness:.55,metalness:.25});
    case 'rubber': return S({color:0x101010,roughness:.95});
    case 'pla': return S({color:0xe9e5dd,roughness:.75});
    case 'plaDark': return S({color:0x3a3f4b,roughness:.7});
    case 'box': return S({color:0xf1eee8,roughness:.85,transparent:true,opacity:1});
    case 'boxTL': return new T.MeshPhysicalMaterial({color:0xf4f1ea,roughness:.55,transmission:0,transparent:true,opacity:.5,depthWrite:false,side:T.DoubleSide});   // v6.3 半透明 PLA（后盒、后盖）
    case 'nylon': return S({color:0xf3efe2,roughness:.6});
    case 'pcbBlack': return S({color:0x16181d,roughness:.6});
    case 'pcbGreen': return S({color:0x1e6b3d,roughness:.6});
    case 'pcbPurple': return S({color:0x4d2470,roughness:.6});
    case 'proto': return S({color:0x2f7a4a,roughness:.6});
    case 'chip': return S({color:0x0d0d0f,roughness:.4});
    case 'shield': return S({color:0xd5d8dc,metalness:.9,roughness:.25});
    case 'gold': return S({color:0xd4a64a,metalness:.9,roughness:.3});
    case 'blueCap': return S({color:0x2f63c9,roughness:.5});
    case 'termGreen': return S({color:0x2e9a5a,roughness:.5});
    case 'white': return S({color:0xf5f5f5,roughness:.5});
    case 'magnet': return S({color:0xb8bec8,metalness:.9,roughness:.18});
    case 'red': return S({color:0xb22a2a,roughness:.5});
    case 'cap': return S({color:0x1d3b78,roughness:.4});
    case 'resistor': return S({color:0xd8c39a,roughness:.6});
  }
}
const W = c=>new T.MeshStandardMaterial({color:c,roughness:.6});
const WC = {red:0xd2362f, black:0x26282c, orange:0xe58a1f, yellow:0xe6c229, green:0x2f9e55, blue:0x2f6fd0, white:0xeeeeee, purple:0x8a4fd0, pink:0xe07aa8, gray:0x8a8f99};

/* ===== 几何工具（沿 Z 方向） ===== */
function cylZ(r,z0,z1,m,x=0,y=0,seg=48,rTop){ const me=new T.Mesh(new T.CylinderGeometry(rTop??r,r,z1-z0,seg),m); me.rotation.x=PI/2; me.position.set(x,y,(z0+z1)/2); return me; }
function ringShape(ro,ri){ const s=new T.Shape(); s.absarc(0,0,ro,0,PI*2,false); if(ri>0){const h=new T.Path(); h.absarc(0,0,ri,0,PI*2,true); s.holes.push(h);} return s; }
function extZ(sh,z0,z1,m,x=0,y=0,seg=96){ const me=new T.Mesh(new T.ExtrudeGeometry(sh,{depth:z1-z0,bevelEnabled:false,curveSegments:seg}),m); me.position.set(x,y,z0); return me; }
function ringZ(ro,ri,z0,z1,m,x=0,y=0,seg=96){ return extZ(ringShape(ro,ri),z0,z1,m,x,y,seg); }
function boxZ(w,h,z0,z1,m,x=0,y=0,rz=0){ const me=new T.Mesh(new T.BoxGeometry(w,h,z1-z0),m); me.position.set(x,y,(z0+z1)/2); me.rotation.z=rz; return me; }
function hexZ(af,z0,z1,m,x=0,y=0){ const me=cylZ(af/Math.sqrt(3),z0,z1,m,x,y,6); me.rotation.y=PI/6; return me; }
function tube(pts,r,m){ const c=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(p[0],p[1],p[2])),false,'centripetal'); return new T.Mesh(new T.TubeGeometry(c,Math.max(40,pts.length*16),r,8,false),m); }
function spring(p0,p1,coils,r,m){ const a=new T.Vector3(...p0), b=new T.Vector3(...p1), d=b.clone().sub(a), n=d.clone().normalize();
  const e1=new T.Vector3(0,0,1), e2=new T.Vector3().crossVectors(n,e1).normalize(); const pts=[];
  for(let i=0;i<=coils*16;i++){ const t=i/(coils*16), an=t*coils*2*PI; pts.push(a.clone().add(d.clone().multiplyScalar(t)).add(e1.clone().multiplyScalar(r*Math.cos(an))).add(e2.clone().multiplyScalar(r*Math.sin(an)))); }
  return new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),coils*24,.35,6,false),m); }

/* ===== 零件登记 ===== */
const parts=[];
function part(parent,o,build){
  const g=new T.Group(); g.userData={ex:o.ex||0}; build(g); parent.add(g);
  const p=Object.assign({group:g},o); parts.push(p);
  g.traverse(m=>{ if(m.isMesh){ m.userData.part=p; const ms=Array.isArray(m.material)?m.material:[m.material];
    m.userData.o=ms.map(x=>({op:x.opacity,tr:x.transparent,dw:x.depthWrite})); }});
  return g;
}

/* ===== 元件（标称尺寸） ===== */
function feather(){ const g=new T.Group();                  // Adafruit ESP32 Feather V2，竖放，USB-C 朝 −y；z=0 为 PCB 底面，元件朝 −z
  g.add(boxZ(23,51,-1.6,0,M('pcbBlack'))); g.add(boxZ(13.2,16.6,-4.6,-1.6,M('shield'),0,10));
  g.add(boxZ(9,7.4,-4.8,-1.6,M('steel'),0,-22.3)); g.add(boxZ(6,4.5,-6.5,-1.6,M('white'),6.5,-20.5));   // USB-C、电池座
  for(let i=0;i<16;i++) g.add(cylZ(.9,-1.65,0,M('gold'),-10.16,-19.05+i*2.54,12));   // 16P（RST…）：从底板正面看在左；两排相距 0.8" = 20.32
  for(let i=4;i<16;i++) g.add(cylZ(.9,-1.65,0,M('gold'),10.16,-19.05+i*2.54,12));    // 12P（BAT…）
  return g; }
function max98357(){ const g=new T.Group();
  g.add(boxZ(17.8,19.4,0,1.6,M('pcbBlack'))); g.add(boxZ(3,3,1.6,2.5,M('chip')));
  g.add(boxZ(7.6,7,1.6,11.6,M('blueCap'),0,6.2)); g.add(boxZ(17.8,2.5,-8.5,0,M('black'),0,-8.3)); return g; }
function uln2003(){ const g=new T.Group();
  g.add(boxZ(35,32,0,1.6,M('pcbGreen'))); g.add(boxZ(19.3,6.35,1.6,4.9,M('chip'),-2,-3));
  g.add(boxZ(12.5,5.75,1.6,8.6,M('white'),4,12));
  for(let i=0;i<4;i++) g.add(cylZ(1.5,1.6,5.6,M('red'),-12+i*4,6,12));
  g.add(boxZ(2.5,15.2,1.6,10,M('black'),-15.5,-3)); return g; }
function byj48(){ const g=new T.Group();                     // 轴心在原点，机身中心在 (0,-8)
  g.add(cylZ(14,-19,0,M('alu'),0,-8,48));
  const ear=new T.Shape(); ear.moveTo(-21,-3.5); ear.lineTo(21,-3.5); ear.lineTo(21,3.5); ear.lineTo(-21,3.5); ear.closePath();
  [-17.5,17.5].forEach(x=>{const h=new T.Path(); h.absarc(x,0,2.1,0,PI*2,true); ear.holes.push(h);});
  g.add(extZ(ear,-.8,0,M('alu'),0,-8,24)); g.add(cylZ(4.5,0,1.5,M('alu'))); g.add(cylZ(2.5,1.5,11.5,M('steel'),0,0,16));
  g.add(boxZ(17.5,4,-17,-2,M('blueCap'),0,-23.5)); return g; }
function speaker(){ const g=new T.Group(); g.add(ringZ(20,17,-3,0,M('black'))); g.add(cylZ(8,-6,-1,M('black'),0,0,32,17)); g.add(cylZ(10,-12,-6,M('magnet'))); return g; }
function hall(){ const g=new T.Group(); g.add(boxZ(4,3,0,1.5,M('chip'))); return g; }
function bearing(od,id,w){ const g=new T.Group(), k=(od-id)/6; g.add(ringZ(od/2,od/2-k,0,w,M('steel'))); g.add(ringZ(id/2+k,id/2,0,w,M('steel'))); g.add(ringZ(od/2-k,id/2+k,w*.15,w*.85,M('black'))); return g; }
function vIdler(zc){ const g=new T.Group(), z0=zc-4.79;         // 624ZZ + 打印 V 槽轮 Ø20×8.2，槽底 r8，槽心对准地图盘中面
  const prof=[[6.475,0],[10,0],[10,1.09],[8,3.09],[8,6.49],[9.71,8.2],[4.6,8.2]].map(p=>new T.Vector2(p[0],p[1]));
  const lg=new T.Mesh(new T.LatheGeometry(prof,48),M('pla')); lg.rotation.x=PI/2; lg.position.z=z0; g.add(lg);
  const b=bearing(13,4,5); b.position.z=z0; g.add(b);
  g.add(cylZ(2,-PL.t-6,z0+5,M('steel'),0,0,16)); g.add(cylZ(3.8,z0+5,z0+7.2,M('steel'),0,0,24));   // M4 圆头螺栓（头沉在轮里）
  g.add(hexZ(7,-PL.t-5,-PL.t,M('steel')));
  g.add(ringZ(4.5,2.1,0,z0,M('nylon'),0,0,24));
  return g; }
function driveWheel(zc){ const g=new T.Group();                 // v6.2 驱动槽轮：前挡边 + 凸台 + O 型圈（内径 14 × 线径 3）+ 后挡圈，Ø24，槽宽 3.4 夹住地图盘上沿
  const c0=zc-1.7, c1=zc+1.7, lathe=(pts,m)=>{ const l=new T.Mesh(new T.LatheGeometry(pts.map(p=>new T.Vector2(p[0],p[1])),48),m); l.rotation.x=PI/2; g.add(l); };
  lathe([[4,9.3],[11.5,9.3],[12,8.8],[12,c1+.8],[10.6,c1],[7.2,c1],[7.2,c0],[4,c0]],M('plaDark'));     // 本体：前挡边 + 喇叭口 + 凸台
  lathe([[4.15,c0],[10.6,c0],[12,c0-.8],[12,1.1],[11.5,.6],[4.15,.6]],M('pla'));                          // 后挡圈
  g.add(cylZ(4,-PL.t-1.5,c0,M('plaDark'),0,0,24)); g.add(cylZ(4,c0,9.3,M('plaDark'),0,0,24));
  const t=new T.Mesh(new T.TorusGeometry(8.7,1.5,12,48),M('rubber')); t.position.z=zc; g.add(t);
  return g; }
// v6.4 圆角造型：lathe 轮廓（r, 轴向）+ 圆弧
const arcPts=(cx,cy,r,a0,a1,n=8)=>Array.from({length:n+1},(_,i)=>{const a=(a0+(a1-a0)*i/n)*D2R; return [cx+r*Math.cos(a),cy+r*Math.sin(a)];});
function latheZ(prof,m,z0=0,x=0,y=0){ const l=new T.Mesh(new T.LatheGeometry(prof.map(p=>new T.Vector2(p[0],p[1])),48),m); l.rotation.x=PI/2; l.position.set(x,y,z0); return l; }
function roundRodX(x0,len,rad,fil,m,z,dir=1){ const prof=[[0,0],[rad,0],[rad,len-fil],...arcPts(rad-fil,len-fil,fil,0,90).slice(1),[0,len]];
  const l=new T.Mesh(new T.LatheGeometry(prof.map(p=>new T.Vector2(p[0],p[1])),32),m); l.rotation.z=-dir*PI/2; l.position.set(x0,0,z); return l; }
function roundBox(x0,x1,y0,y1,z0,z1,R,r,m){ const s=new T.Shape(), a=x0+r,b=x1-r,c=y0+r,d=y1-r,q=R-r;
  s.moveTo(a+q,c); s.lineTo(b-q,c); s.absarc(b-q,c+q,q,-PI/2,0); s.lineTo(b,d-q); s.absarc(b-q,d-q,q,0,PI/2); s.lineTo(a+q,d); s.absarc(a+q,d-q,q,PI/2,PI); s.lineTo(a,c+q); s.absarc(a+q,c+q,q,PI,1.5*PI);
  const g=new T.ExtrudeGeometry(s,{depth:z1-z0-2*r,bevelEnabled:true,bevelThickness:r,bevelSize:r,bevelSegments:5,curveSegments:12}); const me=new T.Mesh(g,m); me.position.z=z0+r; return me; }
function screwFB(x,y,zBack,r=2.75){ const g=new T.Group(); g.add(cylZ(r,0,2,M('steel'),x,y,20)); g.add(cylZ(r*.6,zBack-2,0,M('steel'),x,y,12)); g.add(hexZ(r*2,zBack-2.4,zBack,M('steel'),x,y)); return g; }

/* ===== 贴图 ===== */
const CITIES=[['北京',116.4,39.9],['东京',139.7,35.7],['悉尼',151.2,-33.9],['新德里',77.2,28.6],['迪拜',55.3,25.2],['莫斯科',37.6,55.8],['内罗毕',36.8,-1.3],['柏林',13.4,52.5],['拉各斯',3.4,6.5],['伦敦',-0.1,51.5],['圣保罗',-46.6,-23.5],['纽约',-74,40.7],['芝加哥',-87.6,41.9],['墨西哥城',-99.1,19.4],['洛杉矶',-118.2,34.1],['檀香山',-157.8,21.3],['奥克兰',174.8,-36.8],['曼谷',100.5,13.8],['开普敦',18.4,-33.9],['布宜诺斯艾利斯',-58.4,-34.6]];
let LAND=null;
function makeMapTexture(R,rIn){
  const N=2048,c=N/2,s=c/R, cv=document.createElement('canvas'); cv.width=cv.height=N; const x=cv.getContext('2d');
  const rad=la=>rIn+(75-Math.max(-60,Math.min(75,la)))/135*(R-rIn);
  const proj=(lo,la)=>{const r=rad(la); return [c+r*Math.cos(lo*D2R)*s, c-r*Math.sin(lo*D2R)*s];};
  x.fillStyle='rgba(205,222,236,0.10)'; x.beginPath(); x.arc(c,c,R*s,0,PI*2); x.fill();
  x.save(); x.beginPath(); x.arc(c,c,R*s,0,PI*2); x.clip();
  if(LAND){ x.fillStyle='rgba(240,246,252,0.55)'; x.strokeStyle='rgba(255,255,255,0.95)'; x.lineWidth=2.2;
    LAND.features.forEach(f=>{ const polys=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
      polys.forEach(poly=>{ const ring=poly[0], ml=ring.reduce((a,p)=>a+p[1],0)/ring.length; if(ml<-55) return;
        x.beginPath(); poly.forEach(rg=>{ rg.forEach((p,i)=>{const [px,py]=proj(p[0],p[1]); i?x.lineTo(px,py):x.moveTo(px,py);}); x.closePath(); }); x.fill('evenodd'); x.stroke(); }); }); }
  x.strokeStyle='rgba(255,255,255,0.28)'; x.lineWidth=1.4;
  [-60,-23.44,0,23.44,60].forEach(la=>{ x.setLineDash(la===0?[]:[8,8]); x.beginPath(); x.arc(c,c,rad(la)*s,0,PI*2); x.stroke(); }); x.setLineDash([]);
  for(let i=0;i<24;i++){ const lon=i*15-165, a=lon*D2R; x.strokeStyle='rgba(255,255,255,0.22)';
    x.beginPath(); x.moveTo(c+rIn*Math.cos(a)*s,c-rIn*Math.sin(a)*s); x.lineTo(c+(R-9)*Math.cos(a)*s,c-(R-9)*Math.sin(a)*s); x.stroke();
    const tz=Math.round(lon/15); x.save(); x.translate(c+(R-5)*Math.cos(a)*s,c-(R-5)*Math.sin(a)*s); x.rotate(-a+PI/2);
    x.fillStyle='rgba(255,255,255,0.85)'; x.font='600 22px JetBrains Mono, monospace'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('UTC'+(tz>=0?'+':'')+tz,0,0); x.restore(); }
  x.fillStyle='rgba(255,226,200,0.95)'; x.font='500 18px Noto Sans SC, sans-serif';
  CITIES.forEach(([n,lo,la])=>{const [px,py]=proj(lo,la); x.beginPath(); x.arc(px,py,3.5,0,PI*2); x.fill(); x.fillText(n,px+6,py+6);});
  const [mx,my]=[c-MAG_R*s,c]; x.strokeStyle='rgba(255,200,160,0.9)'; x.lineWidth=2; x.beginPath(); x.arc(mx,my,3.5*s,0,PI*2); x.stroke();   // 磁铁位置标记
  x.restore(); x.strokeStyle='rgba(255,255,255,0.6)'; x.lineWidth=3; x.beginPath(); x.arc(c,c,R*s-1.5,0,PI*2); x.stroke();
  const tex=new T.CanvasTexture(cv); tex.encoding=T.sRGBEncoding; tex.anisotropy=8; tex.repeat.set(1/(2*R),1/(2*R)); tex.offset.set(.5,.5); return tex; }
function makeGrille(){ const N=512,c=N/2, cv=document.createElement('canvas'); cv.width=cv.height=N; const x=cv.getContext('2d');
  x.fillStyle='#f1eee8'; x.fillRect(0,0,N,N); x.fillStyle='#3a3f4b';
  for(let i=-10;i<=10;i++)for(let j=-10;j<=10;j++){ if(Math.hypot(i*11,j*11)<100){ x.beginPath(); x.arc(c+i*11,c+j*11,3.2,0,PI*2); x.fill(); } }
  x.fillStyle='#8a8f9a'; x.font='600 24px JetBrains Mono, monospace'; x.textAlign='center'; x.fillText('DAWN',c,c+150);
  const tex=new T.CanvasTexture(cv); tex.encoding=T.sRGBEncoding; return tex; }

/* ===== 整机 ===== */
const dev=new T.Group(); scene.add(dev);
const mapRotor=new T.Group(), arm=new T.Group();
dev.add(mapRotor); arm.position.set(PIVOT[0],PIVOT[1],0); dev.add(arm);

// 1 底板
part(dev,{name:'底板',cat:'结构',src:'激光切割',spec:'1/4" (6.35 mm) 透明浇铸亚克力 300 × 300，所有孔和长圆孔一次激光切出',step:ST.plate,plate:true},g=>{
  g.add(new T.Mesh(new T.BoxGeometry(2*PL.half,2*PL.half,PL.t),M('acrylic')).translateZ(-PL.t/2));
  const ln=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(2*PL.half,2*PL.half,PL.t)),new T.LineBasicMaterial({color:0x9fd6e8,transparent:true,opacity:.7})); ln.position.z=-PL.t/2; g.add(ln); });
part(dev,{name:'底边防撞粒 ×4',cat:'结构',src:'已有',spec:'Palmore 透明硅胶防撞粒 Ø8 × 3，4 颗贴在底板下沿的端面上（x = ±120、±40）；着地、防滑、防磕',step:ST.plate,plate:true},g=>{
  [-120,-40,40,120].forEach(x=>{ const b=new T.Mesh(new T.SphereGeometry(4,16,10,0,2*PI,0,PI/2),M('nylon')); b.rotation.x=PI; b.position.set(x,-PL.half,-PL.t/2); g.add(b); }); });

// 2 V 槽托轮
[[200,MAP.R+8,MAPC,'左'],[340,MAP.R+8,MAPC,'右']].forEach(([a,r,zc,n])=>{
  part(dev,{name:'V 槽托轮 · '+n,cat:'传动',src:'打印 + 购买',spec:`打印 V 槽轮 Ø20×8.2 内压 624ZZ（4×13×5）；M4×25 盘头螺丝从正面穿（头沉在轮里）→ 1 片 M4 尼龙垫圈 → 底板 → 背面弹簧垫圈 + M4 螺母；位于 ${a}°、R${r.toFixed(1)}`,step:ST.idler,ex:1.5},g=>{
    const v=vIdler(zc); const [x,y]=pol(a*D2R,r); v.position.set(x,y,0); g.add(v); }); });

// 3 电机摆臂 + 电机 + 驱动轮 + 弹簧（只有地图盘一组）
function motorStation(o){ // o:{a,r,zc,ps}
  const [wx,wy]=pol(o.a,o.r), t=[-Math.sin(o.a),Math.cos(o.a)], u=[Math.cos(o.a),Math.sin(o.a)];
  const P=[wx+o.ps*18*t[0], wy+o.ps*18*t[1]], F=[wx-o.ps*18*t[0], wy-o.ps*18*t[1]], A=[F[0]-14*u[0],F[1]-14*u[1]];
  const zb0=-PL.t-3, zb1=-PL.t;
  part(dev,{name:'电机摆臂支架',cat:'传动',src:'打印',spec:'打印（PLA 或 PETG） 48 × 32 × 3；一端 M3×16 枢轴螺丝（略松，能摆），另一端挂拉簧，把驱动轮压向地图盘边缘',step:ST.motor,ex:-1},g=>{
    g.add(boxZ(48,32,zb0,zb1,M('plaDark'),wx+4*u[0],wy+4*u[1],o.a+PI/2));
    g.add(screwFB(P[0],P[1],zb0)); g.add(screwFB(A[0],A[1],-PL.t)); });
  part(dev,{name:'拉簧',cat:'传动',src:'购买',spec:'小号拉簧（线径 0.5，外径 5，长 15–20），一头挂摆臂，一头挂锚点螺丝',step:ST.motor,ex:-1},g=>{
    g.add(spring([F[0],F[1],zb0-1.5],[A[0],A[1],-PL.t-3],7,2.2,M('steel'))); });
  part(dev,{name:'28BYJ-48 步进电机',cat:'电机',src:'购买',spec:'5 V 版，机身 Ø28 × 19，耳孔距 35，轴 Ø5 双切边；2 颗 M3×8 + 螺母固定在摆臂上；驱动地图盘，24 小时一圈',step:ST.motor,ex:-1.6},g=>{
    const n=new T.Group(); n.position.set(wx,wy,zb0); n.rotation.z=o.a+PI/2; n.add(byj48()); g.add(n); });
  let wheel;
  part(dev,{name:'地图盘驱动轮',cat:'传动',src:'打印 + 购买',spec:'v6.2 槽轮：打印本体（前挡边 + O 型圈凸台 + 长轴套 Ø8 穿过底板长圆孔，双切边孔压在电机轴上）+ 单独打印的后挡圈（套在轴套上，AB 胶粘到凸台台阶）+ O 型圈 内径 14 × 线径 3 坐在槽底 → 外径约 Ø20。挡边 Ø24、槽宽 3.4：地图盘上沿夹在两个挡边之间，前后只能动约 0.1 mm，和下面两个 V 槽托轮一起，前后方向也是三点卡住',step:ST.motor,ex:1},g=>{
    wheel=driveWheel(o.zc); wheel.position.set(wx,wy,0); g.add(wheel); });
  return {wheel, W:[wx,wy], F, A, u};
}
const stM=motorStation({a:aM,r:rM,zc:MAPC,ps:1});

// 4 唱臂塔座 + 霍尔
const A_HALL=A_ON-90*D2R, ARM_MAG_R=9.6;              // v6：唱臂霍尔 / 臂磁铁在 A_ON−90°、R9.6
const hallArmPos=[PIVOT[0]+ARM_MAG_R*Math.cos(A_HALL), PIVOT[1]+ARM_MAG_R*Math.sin(A_HALL)];
part(dev,{name:'唱臂塔座',cat:'唱臂',src:'打印 + 购买',spec:'打印（PLA 或 PETG）：底座 Ø36 → 锥 → 顶部 Ø27，高 20；旁边一块限位块（高 25.6）挡住唱臂后管套，唱臂往地图方向推到底就停在播放位置。中间 Ø8.4 螺栓孔，底面六角槽卡一颗 M8 螺母；M8-40 法兰螺栓从上往下穿过轴套和塔座拧进这颗螺母。顶面霍尔六角槽：下面先埋一颗 M3 碳钢螺母（v6.1 磁吸定位），霍尔平放在上面，脚沿旁边小槽走到 Ø3 竖孔，线从底面的槽走到底板 Ø4 孔；底座外侧 Ø5 缺口给唱针灯的线；3 颗 #6×1/2" 盘头钣金螺丝从底板背面拧进来',step:ST.tower,ex:2.5},g=>{
  const m=M('pla'), [px,py]=PIVOT;
  g.add(cylZ(18,0,4,m,px,py,48)); g.add(cylZ(18,4,10,m,px,py,48,13.5)); g.add(cylZ(13.5,10,TOWER_H,m,px,py,48));
  const c=Math.cos(A_ON), s=Math.sin(A_ON), lx=-17.25, ly=6.975;              // 限位块（唱臂局部 x −19.5…−15，y 4.95…9）
  g.add(boxZ(4.5,4.05,0,25.6,m,px+lx*c-ly*s,py+lx*s+ly*c,A_ON));
  g.add(hexZ(13,0,6.5,M('steel'),px,py)); });
part(dev,{name:'磁吸定位钢螺母（M3 碳钢）',cat:'唱臂',src:'购买',spec:'v6.1：M3 普通六角螺母（对边 5.5、厚 2.4），必须是能被磁铁吸住的碳钢。平放在塔座顶面霍尔六角槽的最底下，上面贴胶布、再放霍尔。唱臂推到播放位置时，枢轴套底面的臂磁铁正好停在它正上方（隔 3.6 mm）被轻轻吸住',step:ST.tower,ex:2.5},g=>{
  g.add(hexZ(5.5,TOWER_H-1.6-.4-2.4,TOWER_H-2,M('steel'),hallArmPos[0],hallArmPos[1])); });
part(dev,{name:'唱臂霍尔（开关）',cat:'传感',src:'购买',spec:'A3144（TO-92S 4 × 3 × 1.5），印字面朝上平放在塔座顶部六角槽里、压在钢螺母（贴了胶布）上面（A_ON − 90°、R9.6，被轴套法兰盖住一半没关系，塑料不挡磁场）；唱臂推到限位块时，枢轴套底面的磁铁正好转到它上方 → A5 读到低电平 = 播放 + 唱针灯亮；同时磁铁被下面的钢螺母轻轻吸住（磁吸定位）',step:ST.tower,ex:2.5},g=>{
  const h=hall(); h.position.set(hallArmPos[0],hallArmPos[1],TOWER_H-1.6); h.rotation.z=A_HALL; g.add(h); });
part(dev,{name:'地图盘零点霍尔',cat:'传感',src:'购买',spec:'A3144，塞进底板 180° 处 4.3 × 3.2 方孔，印字面朝前、与正面齐平，背面点胶；地图盘背面磁铁每天经过一次 → A1 校零',step:ST.tower,ex:1},g=>{
  const h=hall(); h.position.set(-MAG_R,0,-1.5); g.add(h); });

// 5 后盒 + 中心螺纹管
part(dev,{name:'中心螺纹管 + 螺母 A、B',cat:'结构',src:'购买',spec:'从腿用的 1/8 IP 灯管上切 29 mm（外径 10.3，内径约 7）；螺母 A 在底板正面、螺母 B 在后盒里，把底板和后盒夹紧；扬声器线从管内穿过',step:ST.rear,ex:0},g=>{
  g.add(ringZ(5.15,3.6,-12.8,16.2,M('brass'),0,0,32)); g.add(hexZ(14.3,0,3.2,M('brass'))); g.add(hexZ(14.3,-PL.t-3-3.2,-PL.t-3,M('brass'))); });
part(dev,{name:'后盒',cat:'结构',src:'打印',spec:'v6.3 用半透明 PLA 打印（能隐约看到里面的电路和灯）：Ø120 × 40（壁厚 2，前壁 3）；前壁贴住底板背面，靠螺母 B + 3 颗 #6×1/2" 钣金自攻螺丝防转（和底板 R40 的 3 个孔对齐，中心连接不变）；前壁内有 4 根洞洞板定位销（对准 Uno 安装孔）和 1 块 ULN2003 垫块；前壁开 3 个走线缺口，侧壁朝下开 USB 线缺口',step:ST.rear,ex:-1.2,box:true},g=>{
  const m=M('boxTL'); g.add(ringZ(RB.R,6,-PL.t-3,-PL.t,m));
  const sh=new T.Shape(), a0=USB_A+4/RB.R, a1=USB_A-4/RB.R+2*PI;            // 侧壁留出 USB 缺口（宽约 7）
  sh.absarc(0,0,RB.R,a0,a1,false); sh.absarc(0,0,RB.R-2,a1,a0,true);
  g.add(extZ(sh,-46,-29,m)); g.add(ringZ(RB.R,RB.R-2,-29,-PL.t-3,m));
  [90,210,330].forEach(a=>{const [x,y]=pol(a*D2R,40); g.add(cylZ(2.75,0,2,M('steel'),x,y,16)); g.add(cylZ(4,-PL.t-9,-PL.t-3,m,x,y,16));});
  g.add(boxZ(24,18,-18,-PL.t-3,m,ULN_C[0],ULN_C[1])); });                   // ULN2003 垫块
part(dev,{name:'后盖',cat:'结构',src:'打印',spec:'v6.3 和后盒一样用半透明 PLA 打印：Ø120 × 2，3 颗 #6×3/8" 盘头钣金螺丝拧进后盒边沿的螺丝座；随时可以打开检修电路',step:ST.wire,ex:-3,box:true},g=>{
  g.add(cylZ(RB.R,-48,-46,M('boxTL'),0,0,96)); });

// 6 电路（Arduino Uno 原型扩展板竖放，元件面朝后盖；洞洞板坐标 px,py → 底板坐标 (BC.x − px, py)）
const BC=[-16.34,0], ZB=-20, ZH=ZB-1.6-8.5;   // 洞洞板正面 z、排母顶面 z
const P2=(px,py)=>[BC[0]-px,py];
const FX=1.27, FY=7.62;                        // Feather 中心；16P 列 px = FX+10.16 = 11.43，12P 列 px = FX−10.16 = −8.89
const PB=(px,py,z)=>[BC[0]-px,py,z];
const TERM=py=>PB(23.5,py,ZB-1.6-5);           // 霍尔端子入线口（开口朝 +px）
function flip(o,x,y,z,rz=0){ const g=new T.Group(); g.position.set(x,y,z); g.rotation.x=PI; const i=new T.Group(); i.rotation.z=rz; i.add(o); g.add(i); return g; }
part(dev,{name:'洞洞板（焊好的主板）',cat:'电子',src:'购买 + 焊接',spec:'Arduino Uno 原型扩展板（ELECTRONICS SALON，约 53 × 69，20 × 26 孔）竖放，印字面（元件面）朝后盖、带字的凸出一端朝下；4 个 Uno 安装孔套在后盒前壁上打印的 4 根定位销上，销头点热熔胶固定；排母插 Feather 和功放（功放转 90°，一半伸出板边），2 个 3P 端子接霍尔，5P + 2P 排针接 ULN2003（第 5 针 IN5 = 唱针灯）；没有电阻、电容、二极管',step:ST.board,ex:-2},g=>{
  const ol=[[-24.13,31.75],[29.21,31.75],[29.21,-32.84],[25.15,-32.84],[25.15,-35.5],[23.8,-36.83],[-7.0,-36.83],[-8.38,-35.5],[-8.38,-32.84],[-24.13,-32.84]];   // Uno 外形（元件面板坐标）
  const sh=new T.Shape(); ol.forEach(([px,py],i)=>{const [x,y]=P2(px,py); i?sh.lineTo(x,y):sh.moveTo(x,y);});
  g.add(extZ(sh,ZB-1.6,ZB,M('proto')));
  [[-21.59,16.51],[26.67,17.78],[-6.35,-34.29],[21.59,-34.29]].forEach(([px,py])=>{ g.add(cylZ(3.5,ZB,-PL.t-3,M('box'),...P2(px,py),16)); g.add(cylZ(1.4,ZB-2.4,ZB,M('box'),...P2(px,py),12)); });   // 立柱 + 定位销
  g.add(boxZ(2.5,30.5,ZH,ZB-1.6,M('black'),P2(-8.89,0)[0],12.7));          // Feather 12P 排母（BAT −1.27 … SDA 26.67）
  g.add(boxZ(2.5,40.6,ZH,ZB-1.6,M('black'),P2(11.43,0)[0],7.62));          // Feather 16P 排母（RST −11.43 … 37 26.67）
  g.add(boxZ(2.5,17.8,ZH,ZB-1.6,M('black'),P2(-13.97,0)[0],8.89));         // 功放 7P 排母（竖放）
  g.add(boxZ(2.5,10.2,ZB-1.6-8.5,ZB-1.6,M('black'),P2(16.51,0)[0],20.32)); // ULN 4P 排针（竖放）
  g.add(boxZ(5.1,2.5,ZB-1.6-8.5,ZB-1.6,M('black'),P2(20.32,0)[0],-19.05)); // ULN 2P 排针
  [8.89,-1.27].forEach(y=>g.add(boxZ(6.5,7.6,ZB-1.6-10,ZB-1.6,M('termGreen'),P2(21.6,0)[0],y)));   // 霍尔端子 3P × 2（2.54 间距）
  g.add(boxZ(33.0,.8,ZB-2.4,ZB-1.6,M('red'),P2(2.54,0)[0],-24.13));        // 5V 总线 px −13.97 … 19.05
  g.add(boxZ(38.1,.8,ZB-2.4,ZB-1.6,M('black'),P2(2.54,0)[0],-26.67)); });  // GND 总线 px −16.51 … 21.59
const E=(name,spec,obj,src='购买')=>part(dev,{name,cat:'电子',src,spec,step:ST.board,ex:-2.6},g=>g.add(obj));
E('Adafruit ESP32 Feather V2（主控）','52 × 23 mm，ESP32 双核 240 MHz + 8 MB Flash + 2 MB PSRAM + Wi-Fi；插在洞洞板排母上（两排相距 0.8″ = 20.32 mm），USB-C 朝下，充电宝 / 电脑的线直接插这里',(()=>{const g=new T.Group(); const f=feather(); f.position.set(...P2(FX,FY),ZH); g.add(f); return g;})(),'已有');
E('MAX98357A 功放','19.4 × 17.8，I²S 3 W D 类功放；转 90° 插在竖放的 7P 排母上，板体朝底板 +x 方向伸出洞洞板边约 7 mm（悬空没关系），喇叭端子在最外侧',flip(max98357(),P2(-13.97,0)[0]+8.3,8.89,ZH,-PI/2));
E('ULN2003 驱动板','35 × 32，28BYJ-48 套装自带；用 2 mm 泡棉胶（或两层 1 mm）粘在后盒前壁的打印垫块上，在洞洞板右边（从正面看）；白色插座接电机，7 根 20 cm 杜邦线接洞洞板（第 7 根焊在背面芯片第 5 脚 IN5，驱动唱针灯）；背面芯片第 12 脚（OUT5）焊 10 Ω 电阻 → 唱针灯黑线，“+”排针背面焊唱针灯红线',flip(uln2003(),ULN_C[0],ULN_C[1],ZB,PI/2));

// 7 走线
function wires(name,spec,list){ part(dev,{name,cat:'线缆',src:'购买',spec,step:ST.wire,ex:-2.3},g=>{ list.forEach(([pts,c,r])=>g.add(tube(pts,r||.75,W(c)))); }); }
const off=(pts,dx,dy)=>pts.map(p=>[p[0]+dx,p[1]+dy,p[2]]);
{ const [wx,wy]=stM.W; const u=stM.u; const s=[wx+u[0]*28,wy+u[1]*28,-PL.t-14];
  wires('线 · 28BYJ-48 → ULN2003（5 根）','电机自带 5 线 XH 插头，从后盒 90° 缺口进，直接插 ULN2003 板上的白色插座',
    [0,1,2,3,4].map(i=>[off([s,[-20,92,-PL.t-3],[0,57,-8],[14,40,-24],[22,12,-28],[ULN_C[0]-12,ULN_C[1]-4,ZB-8]],(i-2)*1.4,0),[WC.blue,WC.pink,WC.yellow,WC.orange,WC.red][i]])); }
{ const ux=k=>ULN_C[0]+3-6.35+k*2.54, uy=ULN_C[1]+15.5, uz=ZB-11;
  wires('杜邦线 · ULN2003 ↔ 洞洞板（7 根 20 cm）','母对母杜邦线 20 cm：IN1–IN4 插 5P 排针的前 4 针，+ − 插 2P 排针；第 7 根（紫）剪掉一头焊在 ULN 芯片第 5 脚背面，另一头插 5P 排针的 IN5（唱针灯，Feather SCK 控制）',
    [24.13,21.59,19.05,16.51].map((py,i)=>[[[ux(i),uy,uz],[ux(i),32,-40],[-10,32+i,-43],PB(16.51,py,ZH-4)],[WC.orange,WC.yellow,WC.green,WC.blue][i]]).concat(
    [19.05,21.59].map((px,i)=>[[[ux(4+i),uy,uz],[ux(4+i)+4,-10,-38],[20,-30,-42],[-20,-32,-43],PB(px,-19.05,ZH-4)],[WC.red,WC.black][i]])).concat(
    [[[[ULN_C[0]-4,ULN_C[1]+2,ZB-2],[ULN_C[0]-6,ULN_C[1]+10,uz],[ux(0)-3,30,-40],[-10,28,-43],PB(16.51,13.97,ZH-4)],WC.purple]])); }
wires('线 · 唱臂霍尔（3 根）','26 AWG 三芯，从塔座中孔穿到底板背面，理线扣固定，从后盒 45° 缺口进盒，绕到洞洞板左边（从正面看），拧进“唱臂”3P 端子：OUT / VCC / GND',
  [0,1,2].map(i=>[[[PIVOT[0],PIVOT[1],-PL.t-1],[96,64,-PL.t-3],[40,40,-8],[14,44,-26],[-24,44,-36],[-49,20,-30],[-48,[11.43,8.89,6.35][i],ZB-6],TERM([11.43,8.89,6.35][i])],[WC.yellow,WC.red,WC.black][i]]));
{ const [hx,hy]=[PIVOT[0]+15.5*Math.cos(A_ON), PIVOT[1]+15.5*Math.sin(A_ON)];
  wires('线 · 唱针灯（2 根）','30 AWG 硅胶线红黑各约 45 cm：LED 引脚 → 唱头里的通道 → 前段碳管内 → 枢轴套线腔 → 前管套底面竖孔垂下 → 塔座底座 Ø5 缺口 → 底板 Ø4 孔（和唱臂霍尔共用）→ 后盒 45° 缺口 → ULN2003 板：红 → +5V，黑 → 10 Ω 电阻 → OUT5（芯片第 12 脚）',
    [0,1].map(i=>[[[hx,hy,8],[hx,hy,-PL.t-1],[96+i,64,-PL.t-3],[40+i,40,-8],[30,18+i,-14],[ULN_C[0]-2+i*2,ULN_C[1]-3,ZB+3]],[WC.red,WC.black][i],.5])); }
wires('线 · 零点霍尔（3 根）','26 AWG 三芯，沿底板背面走到后盒 180° 缺口，拧进“零点”3P 端子：OUT / VCC / GND',
  [0,1,2].map(i=>[[[-MAG_R,0,-PL.t-1],[-80,0,-PL.t-3],[-57,0,-8],[-50,[1.27,-1.27,-3.81][i],-20],[-47,[1.27,-1.27,-3.81][i],ZB-6],TERM([1.27,-1.27,-3.81][i])],[WC.white,WC.red,WC.black][i]]));
{ const tx=P2(-13.97,0)[0]+8.3+6.2;
  wires('线 · 扬声器（穿过螺纹管）','22 AWG 红黑两根，各 20 cm：从前盒里的扬声器出发，穿过螺纹管内孔，从洞洞板和后盒前壁之间绕过洞洞板右边缘（从正面看），拧进功放自带的端子',
    [0,1].map(i=>[[[7,(i-.5)*4,20],[2,(i-.5)*2,17],[(i-.5)*2,0,0],[(i-.5)*2,0,-13],[8,4+(i-.5)*2,-15],[13,8,-22],[17,8.89+(i-.5)*3.5,-34],[tx+3,8.89+(i-.5)*3.5,ZH-7],[tx,8.89+(i-.5)*3.5,ZH-7]],[WC.red,WC.black][i]])); }
{ const ex=pol(USB_A,RB.R+2); const [ux,uy]=P2(FX,FY-25.5);
  wires('USB-C 线 → 充电宝','1–1.5 m USB-C 线（充电宝是 USB-A 口就用 A→C，是 C 口就用 C→C）。插进 Feather，从后盒朝下的缺口穿出，垂到桌面接充电宝',
    [[[[ux,uy+2,ZH-5],[ux,uy-12,ZH-5],[ex[0],ex[1]+8,ZH-5],[ex[0],ex[1],ZH-5],[ex[0],ex[1]-25,ZH-20],[ex[0],ex[1]-60,ZH-60]],WC.gray,1.8]]); }

// 8 地图盘
const mapTex0=makeMapTexture(MAP.R,FB.R+4);
part(mapRotor,{name:'地图盘',cat:'唱片',src:'激光切割 + 雕刻',spec:'1/8" 透明浇铸亚克力 Ø240，中孔 Ø30；背面镜像雕刻环形世界地图（从正面透过亚克力看）；背面 180° 经线 R100 处用 AB 胶贴 Ø6×2 磁铁；24 小时转一圈',step:ST.map,ex:1,disc:true,mapTex:true},g=>{
  const fm=new T.MeshStandardMaterial({map:mapTex0,transparent:true,roughness:.5,depthWrite:false,side:T.DoubleSide});
  const m=ringZ(MAP.R,MAP.rIn,MAP.z0,MAP.z0+MAP.t,[fm,M('acrylicEdge')],0,0,160); m.renderOrder=2; g.add(m);
  });
part(mapRotor,{name:'地图盘磁铁 Ø6×2（钕磁铁）',cat:'唱片',src:'已有',spec:'N52 Ø6 × 2，AB 胶粘在地图盘背面 180° 经线、离中心 100 mm 的小圆圈上（记号点朝底板）。跟着地图盘转，每天经过一次底板上的零点霍尔 → 校零',step:ST.map,ex:1,disc:true},g=>{
  g.add(cylZ(3,MAP.z0-2,MAP.z0,M('magnet'),-MAG_R,0,24)); });
// 10 前盒
part(dev,{name:'螺母 C、D',cat:'结构',src:'购买 + 打印',spec:'螺母 C 拧在地图盘中孔里（不碰地图盘），前盒底座（v7 小鸟底座；旧的圆形版是 PETG Ø84 × 2.5 + 3 根螺丝柱）套上，螺母 D 锁紧；底座离地图盘 2.8 mm',step:ST.front,ex:3,box:true},g=>{
  g.add(hexZ(14.3,FB.z0-3.2,FB.z0,M('brass'))); { const r=ringZ(FB.R,5.4,FB.z0,FB.z0+2.5,M('box')); r.userData.capOnly=true; g.add(r); } g.add(hexZ(14.3,FB.z0+2.5,FB.z0+5.7,M('brass'))); });
part(dev,{alt:'cap',name:'前盒罩（扬声器网罩）',cat:'结构',src:'打印',spec:'打印（PLA 或 PETG） Ø84 × 19.5，前面打网孔，内有扬声器定位圈；扬声器放进定位圈点热熔胶，3 颗 #6×3/4" 沉头钣金螺丝从正面穿过网罩，拧进底座的螺丝柱',step:ST.front,ex:4.5,box:true},g=>{
  const bm=M('box'); g.add(ringZ(FB.R,FB.R-2,FB.z0+2.5,FB.z1-2,bm));
  g.add(cylZ(FB.R,FB.z1-2,FB.z1,[bm,new T.MeshStandardMaterial({map:makeGrille(),roughness:.85,transparent:true}),bm],0,0,96)); });
part(dev,{alt:'cap',name:'扬声器',cat:'电子',src:'购买',spec:'Ø40 × 12，4 Ω 3 W；朝前卡在网罩后面，两根线穿螺纹管去后盒',step:ST.front,ex:3.8},g=>{
  const s=speaker(); s.position.z=FB.z1-2; g.add(s); });
part(dev,{alt:'bird',name:'扬声器',cat:'电子',src:'购买',spec:'Ø40 × 12，4 Ω 3 W；朝前贴在小鸟罩子的波浪孔后面（v7：喇叭正面离底座背面约 18.4 mm，磁铁离螺纹管口只剩约 0.2–0.3 mm，下一步做定位圈时会把喇叭上方的内顶削平一点），两根线穿螺纹管去后盒',step:ST.front,ex:3.8},g=>{
  const s=speaker(); s.position.z=FB.z0+18.4; g.add(s); });
// 10b 前盒 · 小鸟造型（v7 定稿：罩子 + 底座，波浪透声孔，定位销 + 弹片卡扣，正面没有螺丝）
function loadSmoothSTL(url,mesh,crease=40){                               // 合并顶点 + 按折角算法线（波浪孔、卡槽的棱保持清楚）
  new T.STLLoader().load(url,geo=>{
    const pos=geo.attributes.position, n=pos.count/3, key=new Map(), vid=new Int32Array(pos.count), vs=[];
    for(let i=0;i<pos.count;i++){ const k=pos.getX(i).toFixed(2)+','+pos.getY(i).toFixed(2)+','+pos.getZ(i).toFixed(2);
      let j=key.get(k); if(j===undefined){ j=vs.length/3; key.set(k,j); vs.push(pos.getX(i),pos.getY(i),pos.getZ(i)); } vid[i]=j; }
    const fn=new Float32Array(n*3), adj=Array.from({length:vs.length/3},()=>[]), A=new T.Vector3(), B=new T.Vector3(), C=new T.Vector3();
    for(let f=0;f<n;f++){ A.fromArray(vs,vid[3*f]*3); B.fromArray(vs,vid[3*f+1]*3); C.fromArray(vs,vid[3*f+2]*3);
      B.sub(A); C.sub(A); B.cross(C); fn[3*f]=B.x; fn[3*f+1]=B.y; fn[3*f+2]=B.z; for(let c=0;c<3;c++) adj[vid[3*f+c]].push(f); }
    const cosT=Math.cos(crease*D2R), out=new Float32Array(n*9), nor=new Float32Array(n*9), u=new T.Vector3(), w=new T.Vector3(), acc=new T.Vector3();
    for(let f=0;f<n;f++){ u.fromArray(fn,3*f).normalize();
      for(let c=0;c<3;c++){ const v=vid[3*f+c]; acc.set(0,0,0);
        for(const g2 of adj[v]){ w.fromArray(fn,3*g2); if(w.clone().normalize().dot(u)>=cosT) acc.add(w); }
        acc.normalize(); out.set([vs[3*v],vs[3*v+1],vs[3*v+2]],9*f+3*c); nor.set([acc.x,acc.y,acc.z],9*f+3*c); } }
    const g2=new T.BufferGeometry(); g2.setAttribute('position',new T.BufferAttribute(out,3)); g2.setAttribute('normal',new T.BufferAttribute(nor,3));
    mesh.geometry.dispose(); mesh.geometry=g2; });
}
part(dev,{alt:'bird',name:'前盒底座 · 小鸟（v7）',cat:'结构',src:'打印',spec:'fabrication/print_v7_bird/front_bird_base_v3.stl：2.5 mm 厚的鸟形底板，嵌在小鸟罩子里面（四周离内壁 0.25 mm），中心 Ø10.8 孔套在螺纹管上，被螺母 C、D 夹住。上面 3 根 Ø8 立柱，顶端 Ø6 定位销插进罩子的盲孔；边缘 3 片 14 mm 长的弹片，外侧 0.85 mm 凸点（45° 导入），罩子压上去时“咔”一声卡住。平放打印，不用支撑',step:ST.front,ex:3,box:true},g=>{
  const m=new T.Mesh(new T.BufferGeometry(),M('box')); m.position.z=FB.z0; g.add(m); loadSmoothSTL('fabrication/web/front_bird_base.stl.txt',m); });
part(dev,{alt:'bird',name:'前盒罩 · 小鸟（v7，波浪透声孔）',cat:'结构',src:'打印',spec:'fabrication/print_v7_bird/front_bird_cap_v3.1_waves80.stl：约 96 × 108 × 22，壁厚 2，背面敞开。鸟背上 7 条波浪形透声孔（槽宽 2，竖直切穿，约 338 mm²），全部在喇叭正上方；正面没有任何螺丝孔。里面 3 个 Ø6.4 盲孔接底座的定位销，内壁底部 3 处卡槽接底座弹片；装的时候销孔里点热熔胶，对准压下去就卡住。敞口朝下打印，里面开树状支撑',step:ST.front,ex:4.5,box:true},g=>{
  const m=new T.Mesh(new T.BufferGeometry(),M('box')); m.position.z=FB.z0; g.add(m); loadSmoothSTL('fabrication/web/front_bird_cap.stl.txt',m); });

// 11 唱臂
let ledGlow=[];
part(arm,{name:'唱臂',cat:'唱臂',src:'打印 + 购买',spec:`唱臂只在板面内转动，不上下抬。臂管：碳纤维管 Ø6/Ø4 切成两段：前段 86.9 mm（枢轴套 → 唱头），后段 36.5 mm（枢轴套 → 配重球），AB 胶固定；枢轴套 Ø27 × 10 + 两侧 Ø10 管套（内孔 Ø11.2），套在打印轴套外面转，底面嵌 Ø6×2 磁铁（在侧面，不在管子下面）；配重球 Ø30，空腔放 M8 螺母，调到略偏后重，唱臂会自己轻轻靠在限位块上；唱针和唱头一起打印（圆锥，v6.3 针尖改成 Ø2 圆球），针尖离地图盘 2.5 mm 不接触；唱针前 5.5 mm 埋一颗 5 mm 草帽白光 LED 朝下照，两根线从前段碳管里穿到枢轴套，再从前管套底面垂到底板穿线孔；顶上 M8 尼龙垫圈（外径 25）+ M8-40 法兰螺栓压住轴套`,step:ST.arm,ex:3},g=>{
  const zh=TOWER_H+1.6, zt=zh+5;                                                   // 枢轴套底面（轴套法兰之上）与臂管中心
  g.add(ringZ(10,4.2,TOWER_H,zh,M('plaDark'))); g.add(ringZ(5.5,4.2,zh,zh+10.2,M('plaDark')));      // 打印轴套
  const xcyl=(x0,x1,r,m,seg=24)=>{const t=new T.Mesh(new T.CylinderGeometry(r,r,x1-x0,seg),m); t.rotation.z=PI/2; t.position.set((x0+x1)/2,0,zt); return t;};
  g.add(latheZ([[5.6,0],[12.9,0],...arcPts(12.9,.6,.6,-90,0,4).slice(1),[13.5,7.5],...arcPts(11,7.5,2.5,0,90,8).slice(1),[5.6,10]],M('pla'),zh));   // v6.4 枢轴套：顶棱 R2.5、底棱 R0.6
  g.add(roundRodX(0,24,5,1.5,M('pla'),zt,1)); g.add(roundRodX(0,20,5,1.5,M('pla'),zt,-1));   // 两侧管套，外端 R1.5
  g.add(ringZ(12.5,4.2,zh+10.2,zh+12.2,M('nylon'))); g.add(cylZ(8.5,zh+12.2,zh+13.7,M('steel'),0,0,32)); g.add(hexZ(12,zh+13.7,zh+20.2,M('steel')));
  g.add(xcyl(16.6,ARM_L-1,3,M('black'),16)); g.add(xcyl(-43,-6.6,3,M('black'),16));
  const ball=new T.Mesh(new T.SphereGeometry(15,32,20),M('pla')); ball.scale.x=26/30; ball.position.set(-46,0,zt); g.add(ball);
  { const hb=roundBox(-8,10.6,-6,6,zh,zh+10,4,2,M('pla')); hb.position.x=ARM_L; g.add(hb); g.add(roundRodX(ARM_L-5,6,4.5,1.5,M('pla'),zt,-1)); }   // v6.4 唱头：圆角方形（角 R4、棱 R2）+ 后端 Ø9 管口圆台 { const zt=MAP.z0+MAP.t+2.5; g.add(cylZ(1,zt+1,zh,M('pla'),ARM_L,0,16,2)); const b=new T.Mesh(new T.SphereGeometry(1,16,10),M('pla')); b.position.set(ARM_L,0,zt+1); g.add(b); }   // v6.3 唱针：根部 Ø4 → Ø2 圆球针尖，离地图盘 2.5
  const lx=ARM_L+5.5, zMap=MAP.z0+MAP.t;
  g.add(cylZ(2.5,zh-.4,zh+1,new T.MeshBasicMaterial({color:0xfff6dc}),lx,0,20));                       // LED 头
  const cone=cylZ(22,zMap+.2,zh-.4,new T.MeshBasicMaterial({color:0xfff1c8,transparent:true,opacity:.10,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),lx,0,40,2.5);
  const spot=cylZ(22,zMap+.05,zMap+.25,new T.MeshBasicMaterial({color:0xfff1c8,transparent:true,opacity:.22,depthWrite:false,blending:T.AdditiveBlending}),lx,0,48);
  cone.userData.base=.10; spot.userData.base=.22; g.add(cone); g.add(spot); ledGlow=[cone,spot];
  const lw=new T.Mesh(new T.CylinderGeometry(.5,.5,zh-8,8),W(WC.red)); lw.rotation.x=PI/2; lw.position.set(15,0,(zh+8)/2); g.add(lw); });   // 灯线从前管套底面垂下
part(arm,{name:'臂磁铁 Ø6×2（钕磁铁）',cat:'唱臂',src:'已有',spec:'N52 Ø6 × 2，AB 胶嵌在唱臂枢轴套底面侧边的小坑里（离转轴 9.6 mm，在管子侧面、不在管子下面），记号点朝下，和底面齐平。它跟着唱臂一起转：唱臂推到播放位置时正好停在塔座里的唱臂霍尔和钢螺母正上方 → 霍尔触发 = 播放；钢螺母把它轻轻吸住 = 磁吸定位',step:ST.arm,ex:3},g=>{
  const zh=TOWER_H+1.6; g.add(cylZ(3,zh-.01,zh+2,M('magnet'),0,-ARM_MAG_R,24)); });
part(dev,{name:'唱臂托架',cat:'唱臂',src:'打印',spec:'打印（PLA 或 PETG）：底盘 Ø16 + 立柱 Ø8 + U 形托槽（高 27）；一颗 #6×1/2" 盘头钣金螺丝从背面拧进底部，托槽顺着唱臂方向；唱臂抬起后搁在这里 = 关机',step:ST.arm,ex:3},g=>{
  const [x,y]=[PIVOT[0]+(ARM_L-14)*Math.cos(A_OFF), PIVOT[1]+(ARM_L-14)*Math.sin(A_OFF)], [bx,by]=[PIVOT[0]+(ARM_L-19)*Math.cos(A_OFF), PIVOT[1]+(ARM_L-19)*Math.sin(A_OFF)];
  g.add(cylZ(8,0,2,M('pla'),x,y,24)); g.add(cylZ(4,2,TOWER_H,M('pla'),x,y,24)); g.add(boxZ(12,9,TOWER_H,TOWER_H+3.6,M('pla'),bx,by,A_OFF)); });

// 12 腿
part(dev,{name:'螺纹管腿 ×2',cat:'结构',src:'购买',spec:'1/8 IP 全螺纹灯管（外径 10.3）切成 283 mm，直接穿过底板 Ø10.8 孔：正面 = 灯管螺母 + M10 大垫圈 + M10 尼龙垫圈，背面同样一套，两颗螺母把亚克力夹紧；管底套 10 mm 橡胶脚套。管长决定倾角：283 mm ≈ 44°',step:ST.leg,ex:-1},g=>{
  LEGS.forEach(([x,y])=>{
    g.add(ringZ(15,5.3,0,1.5,M('steel'),x,y,32)); g.add(hexZ(14.3,1.5,4.7,M('brass'),x,y));                  // 正面：大垫圈 + 螺母
    g.add(ringZ(15,5.3,-PL.t-1.5,-PL.t,M('steel'),x,y,32)); g.add(hexZ(14.3,-PL.t-4.7,-PL.t-1.5,M('brass'),x,y)); // 背面
    g.add(ringZ(5.15,3.6,-PL.t-1.5-LEG_DROP+4.3,4.7,M('brass'),x,y,24));                                       // 灯管
    g.add(cylZ(6.6,-PL.t-1.5-LEG_DROP,-PL.t-1.5-LEG_DROP+7,M('rubber'),x,y,24)); }); });

/* ===== 倾斜摆放（由着地点反算角度） ===== */
const yB=-PL.half-4, zB=-PL.t/2, yL=LEGS[0][1], zL=-PL.t-1.5-LEG_DROP;
const PHI=Math.atan2(yL-yB, zB-zL);                     // 板面法线与竖直方向夹角
dev.rotation.x=-PHI;
const cP=Math.cos(PHI), sP=Math.sin(PHI);
dev.position.y=-(yB*cP+zB*sP);
const TILT_DEG = 90-PHI/D2R;                            // 板面与桌面夹角
const NRM=new T.Vector3(0,sP,cP), CEN=new T.Vector3(0,dev.position.y,0);
const loc=(x,y,z)=>new T.Vector3(x,y*cP+z*sP+dev.position.y,-y*sP+z*cP);

/* ===== 视角 ===== */
const VIEWS={
  iso:  ()=>[CEN.clone().add(new T.Vector3(600,370,690)), CEN],
  front:()=>[CEN.clone().add(NRM.clone().multiplyScalar(770)), CEN],
  back: ()=>[CEN.clone().add(new T.Vector3(-230,125,-630)), CEN],
  rear: ()=>{const t=loc(0,0,-28); return [t.clone().add(new T.Vector3(-150,40,-300)), t];},
  motors:()=>{const t=loc(-40,125,-15); return [t.clone().add(new T.Vector3(-120,260,-260)), t];},
  arm:  ()=>{const t=loc(PIVOT[0]-15,PIVOT[1]-40,20); return [t.clone().add(NRM.clone().multiplyScalar(260)).add(new T.Vector3(130,30,0)), t];},
  edge: ()=>{const t=loc(-110,-60,5); return [t.clone().add(new T.Vector3(-260,120,180)), t];},
  side: ()=>[CEN.clone().add(new T.Vector3(850,40,0)), CEN.clone().add(new T.Vector3(0,-10,-60))]
};
let camAnim=null;
function view(k,instant){ const [p,t]=VIEWS[k](); if(instant){ camera.position.copy(p); controls.target.copy(t); controls.update(); return; }
  camAnim={p0:camera.position.clone(),t0:controls.target.clone(),p1:p,t1:t.clone(),k:0}; }
view('iso',true);

/* ===== 地图数据 ===== */
fetch('land.json').then(r=>r.json()).then(topo=>{
  LAND=topojson.feature(topo,topo.objects.land); const tex=makeMapTexture(MAP.R,FB.R+4);
  parts.filter(p=>p.mapTex).forEach(p=>p.group.traverse(o=>{ if(o.isMesh&&Array.isArray(o.material)){ o.material[0].map=tex; o.material[0].needsUpdate=true; }}));
}).catch(()=>{});

/* ===== 状态与显示 ===== */
const st={snap:false,spec:null,bird:true,on:true,armK:1,live:true,ff:false,sim:new Date(),sel:null,xray:false,hidePlate:false,hideDiscs:false,exp:0,mode:'explore',step:99};
function applyVis(){
  parts.forEach(p=>{
    const sp=st.mode==='guide'?st.spec:null, inHl=sp&&sp._hl.has(p);
    const inStage=!sp?p.step<=st.step:(sp._solo?(sp._solo.has(p)||inHl):(p.step<=st.step||inHl))&&!sp._hide.has(p);
    const show=!(p.alt==='bird'&&!st.bird)&&!(p.alt==='cap'&&st.bird)&&!(st.hidePlate&&p.plate)&&!(st.hideDiscs&&p.disc)&&(st.mode!=='guide'||inStage);
    p.group.visible=show;
    const hl=(st.mode==='guide'&&(sp&&sp._hl.size?inHl:p.step===st.step))||st.sel===p;
    const ghost=sp&&sp._hl.size&&!inHl&&!p.plate&&sp.ghost!==false;
    p.group.traverse(o=>{ if(!o.isMesh)return; if(o.userData.capOnly) o.visible=!st.bird; const ms=Array.isArray(o.material)?o.material:[o.material];
      ms.forEach((m,i)=>{ const og=o.userData.o[i]; let op=og.op,tr=og.tr,dw=og.dw;
        if(st.sel&&st.sel!==p){op=Math.min(op,.06);tr=true;dw=false;}
        else if(st.xray&&p.box){op=.12;tr=true;dw=false;}
        else if(ghost){op=Math.min(op,st.snap?.3:.22);tr=true;dw=false;}
        if(st.snap&&p.plate&&op<.2){op=.22;}
        m.opacity=op; m.transparent=tr; m.depthWrite=dw; if(m.emissive) m.emissive.setHex(hl?(st.snap?0xc25a10:0x5a2a08):0); m.needsUpdate=true; }); });
  });
}

/* ===== 悬停提示 ===== */
const ray=new T.Raycaster(), mouse=new T.Vector2(), tip=document.getElementById('tip');
renderer.domElement.addEventListener('pointermove',e=>{
  const r=renderer.domElement.getBoundingClientRect(); mouse.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
  ray.setFromCamera(mouse,camera);
  const hits=ray.intersectObject(dev,true).filter(h=>{ const p=h.object.userData.part; if(!p||p.name==='底板')return false; let o=h.object; while(o){ if(!o.visible)return false; o=o.parent;}
    const m=Array.isArray(h.object.material)?h.object.material[0]:h.object.material; return m.opacity>.1; });
  if(hits.length){ const p=hits[0].object.userData.part; tip.innerHTML=`<b>${p.name}</b><i>${p.src}</i>${p.spec}`; tip.hidden=false;
    tip.style.left=Math.min(e.clientX-r.left+14,r.width-300)+'px'; tip.style.top=Math.min(e.clientY-r.top+14,r.height-120)+'px'; } else tip.hidden=true; });
renderer.domElement.addEventListener('pointerleave',()=>tip.hidden=true);

/* ===== 黎明计算 ===== */
function dawnLon(d){ const N=Math.floor((d-Date.UTC(d.getUTCFullYear(),0,0))/864e5); const B=2*PI*(N-81)/364;
  const eot=9.87*Math.sin(2*B)-7.53*Math.cos(B)-1.5*Math.sin(B); const h=d.getUTCHours()+d.getUTCMinutes()/60+d.getUTCSeconds()/3600;
  let lon=(6-h-eot/60)*15; while(lon<=-180)lon+=360; while(lon>180)lon-=360; return lon; }
const fmtLon=l=>Math.abs(l).toFixed(1)+'°'+(l>=0?'E':'W');
function nearCity(l){ let b=null,bd=1e9; CITIES.forEach(c=>{const d=Math.abs(((c[1]-l+540)%360)-180); if(d<bd){bd=d;b=c;}}); return bd<12?b[0]:null; }

/* ===== 主循环 ===== */
const hud=document.getElementById('hud'); let last=performance.now(), hudT=0;
function resize(){ const w=viewer.clientWidth,h=viewer.clientHeight; if(!w||!h)return; renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe(viewer); resize();
function tick(t){
  const dt=Math.min(.1,(t-last)/1000); last=t;
  if(st.live) st.sim=new Date(); else if(st.ff) st.sim=new Date(st.sim.getTime()+dt*3600e3);
  const ld=dawnLon(st.sim), running=st.mode!=='guide'||st.step>=ST.leg;
  st.armK+=((st.on?1:0)-st.armK)*Math.min(1,dt*4);
  const mapA=STYLUS-ld*D2R;
  mapRotor.rotation.z=mapA; arm.rotation.z=A_OFF+(A_ON-A_OFF)*st.armK;
  ledGlow.forEach(m=>{ m.material.opacity=m.userData.base*Math.max(0,st.armK*1.25-.25); m.visible=st.armK>.25; });
  if(stM.wheel) stM.wheel.rotation.z=-mapA*MAP.R/10;
  parts.forEach(p=>{ p.group.position.z=p.group.userData.ex*st.exp*30; });
  if(camAnim){ camAnim.k=Math.min(1,camAnim.k+dt*2.2); const e=1-Math.pow(1-camAnim.k,3);
    camera.position.lerpVectors(camAnim.p0,camAnim.p1,e); controls.target.lerpVectors(camAnim.t0,camAnim.t1,e); if(camAnim.k>=1) camAnim=null; }
  controls.update(); renderer.render(scene,camera);
  if(hud&&t-hudT>200){ hudT=t; const c=nearCity(ld);
    hud.innerHTML=`UTC ${st.sim.toISOString().slice(11,16)} ${st.live?'· 实时':''}<br><span class="big">黎明经线 ${fmtLon(ld)}</span><br>${c?'附近：'+c+'<br>':''}${st.on&&running?'唱针放下 · 播放中':'唱针在托架上 · 静音'} · 倾角 ${TILT_DEG.toFixed(0)}°`;
    window.dispatchEvent(new CustomEvent('dawn-tick',{detail:{hour:st.sim.getUTCHours()+st.sim.getUTCMinutes()/60}})); }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);


/* ===== 指南：按步骤只看 / 高亮相关零件，自动对焦；生成静态示意图 ===== */
const byName=n=>parts.filter(p=>p.name===n||p.name.startsWith(n));
const resolve=l=>[...new Set((l||[]).flatMap(byName))];
function prep(spec){ if(!spec||spec._hl) return spec; spec._hl=new Set(resolve(spec.hl)); spec._solo=spec.solo?new Set(resolve(spec.solo)):null; spec._hide=new Set(resolve(spec.hide)); return spec; }
function boxOf(ps){ dev.updateMatrixWorld(true); const b=new T.Box3(); ps.forEach(p=>p.group.traverse(o=>{ if(o.isMesh&&o.geometry.attributes.position&&o.material.blending!==T.AdditiveBlending) b.expandByObject(o); })); return b; }
function dirOf(k){ if(Array.isArray(k)) return loc(...k).sub(loc(0,0,0)).normalize();
  if(k==='frontn') return NRM.clone(); if(k==='backn') return NRM.clone().negate();
  const [p,t]=VIEWS[k||'iso'](); return p.clone().sub(t).normalize(); }
function anchor(a){ if(typeof a==='string'){ const b=boxOf(resolve([a.replace(/^@/,'')])); return b.isEmpty()?CEN.clone():b.getCenter(new T.Vector3()); } return loc(a[0],a[1],a[2]); }
function camFor(spec,aspect){
  let c,r; const ps=resolve(spec.fit||(spec.hl&&spec.hl.length?spec.hl:spec.solo));
  if(spec.at){ c=loc(spec.at[0],spec.at[1],spec.at[2]); r=spec.at[3]; }
  else if(ps.length){ const b=boxOf(ps); if(b.isEmpty()) return VIEWS[typeof spec.dir==='string'&&VIEWS[spec.dir]?spec.dir:'iso'](); c=b.getCenter(new T.Vector3()); r=Math.max(14,b.getSize(new T.Vector3()).length()/2); }
  else return VIEWS[typeof spec.dir==='string'&&VIEWS[spec.dir]?spec.dir:'iso']();
  const fv=32*D2R, f=Math.min(fv,2*Math.atan(Math.tan(fv/2)*aspect)), dist=r/Math.sin(f/2)*(spec.zoom||1);
  return [c.clone().add(dirOf(spec.dir).multiplyScalar(dist)), c];
}
function focus(spec){ st.spec=prep(spec); st.step=spec.m??99; st.sel=null; applyVis();
  const [p,t]=camFor(spec,camera.aspect||1.3); camAnim={p0:camera.position.clone(),t0:controls.target.clone(),p1:p,t1:t.clone(),k:0}; }
let snapR=null;
function getSnapR(){ if(!snapR){ snapR=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}); snapR.outputEncoding=T.sRGBEncoding; snapR.setPixelRatio(1); } return snapR; }
function snapshot(spec,W=960,H=560){
  prep(spec); const R=getSnapR(); R.setSize(W,H,false);
  const keep={mode:st.mode,spec:st.spec,step:st.step,sel:st.sel,bg:scene.background,grid:grid.visible};
  st.mode='guide'; st.spec=spec; st.step=spec.m??99; st.sel=null; st.snap=true; applyVis();
  let ready=true; dev.traverse(o=>{ if(o.isMesh&&!o.geometry.attributes.position){ let v=o; while(v){ if(!v.visible) return; v=v.parent; } ready=false; } });
  if(spec.disc!==false&&parts.some(p=>p.mapTex&&p.group.visible)&&!LAND) ready=false;
  const glow=ledGlow.map(m=>m.visible); ledGlow.forEach(m=>m.visible=false);
  scene.background=new T.Color(0x232a36); grid.visible=false;
  const cam=new T.PerspectiveCamera(32,W/H,1,6000), [p,t]=camFor(Object.assign({},spec,{zoom:spec.szoom??(spec.zoom||1)*.8}),W/H); cam.position.copy(p); cam.lookAt(t); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  R.render(scene,cam); const url=R.domElement.toDataURL('image/jpeg',.9);
  const labs=(spec.lab||[]).map(([txt,a])=>{ const v=anchor(a).project(cam); return {txt,x:(v.x+1)/2*W,y:(1-v.y)/2*H}; });
  st.snap=false; st.mode=keep.mode; st.spec=keep.spec; st.step=keep.step; st.sel=keep.sel; scene.background=keep.bg; grid.visible=keep.grid; ledGlow.forEach((m,i)=>m.visible=glow[i]); applyVis();
  return {url,labs,W,H,ready};
}
/* 打印件缩略图：直接读 STL */
const thumbCache={}, tScene=new T.Scene(); tScene.background=new T.Color(0xffffff);
tScene.add(new T.HemisphereLight(0xffffff,0x8a8f99,.85)); { const l=new T.DirectionalLight(0xffffff,.75); l.position.set(-1,-2,3); tScene.add(l); }
function thumb(file){ if(thumbCache[file]) return thumbCache[file];
  return thumbCache[file]=new Promise((res,rej)=>new T.STLLoader().load('fabrication/web/'+file+'.stl.txt',geo=>{
    geo.computeBoundingBox(); const b=geo.boundingBox, c=b.getCenter(new T.Vector3()), r=b.getSize(new T.Vector3()).length()/2;
    const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:0xd8cdb8,roughness:.7,flatShading:true})); m.position.copy(c).negate(); tScene.add(m);
    const e=new T.LineSegments(new T.EdgesGeometry(geo,35),new T.LineBasicMaterial({color:0x6b6250,transparent:true,opacity:.55})); e.position.copy(m.position); tScene.add(e);
    const R=getSnapR(); R.setSize(360,260,false); const cam=new T.PerspectiveCamera(30,360/260,.1,5000); cam.up.set(0,0,1);
    cam.position.set(.9,-1.5,1.25).normalize().multiplyScalar(r/Math.sin(15*D2R)*1.02); cam.lookAt(0,0,0);
    R.render(tScene,cam); const url=R.domElement.toDataURL('image/png'); tScene.remove(m); tScene.remove(e); geo.dispose(); res(url); },undefined,rej)); }
/* ===== 对外接口 ===== */
window.Dawn={
  parts, st, ST, view, applyVis, TILT_DEG,
  setMode(m){ st.mode=m; st.sel=null; if(m!=='guide'){ st.step=99; st.spec=null; } applyVis(); },
  setStep(s,cam){ st.step=s; st.spec=null; st.sel=null; applyVis(); if(cam) view(cam); },
  focus, snapshot, thumb,
  setBird(b){ st.bird=b; if(st.sel&&st.sel.alt) st.sel=null; applyVis(); },
  select(p){ st.sel=(st.sel===p?null:p); applyVis(); return st.sel; },
  setArm(on){ st.on=on; }, setTimeHour(h){ st.live=false; st.ff=false; const d=new Date(st.sim); d.setUTCHours(Math.floor(h),Math.floor((h%1)*60),0,0); st.sim=d; },
  fastForward(on){ st.ff=on; st.live=false; }, now(){ st.live=true; st.ff=false; },
  resize
};
applyVis();
})();
