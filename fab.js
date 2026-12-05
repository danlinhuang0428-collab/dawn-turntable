/* v4 加工文件：激光切割预览 + STL 小查看器 */
{
const LASER=[
  {f:'plate_300x300_6.35mm',t:'底板 300 × 300',m:'1/4" (6.35 mm) 透明浇铸亚克力',n:'正面朝上切。只有切穿（红），不用雕刻。四角 R3 圆角。'},
  {f:'map_disc_D240_3.175mm_MIRRORED',t:'地图盘 Ø240',m:'1/8" (3.175 mm) 透明浇铸亚克力',n:'文件已经水平镜像过：背面朝上直接雕，从正面透过亚克力看就是正的。陆地用面雕，经纬线和 UTC 字用线雕；180° 处的小圆圈是贴磁铁的位置。'},
];
const PRINT=[
  ['01_rear_box','后盒',1,'120 × 120 × 39.6','v6.3 用半透明 PLA（文件不变）；前壁朝下打印；螺丝座下面自带斜撑；侧壁有 USB 线缺口；螺丝孔都是 #6 钣金螺丝的 Ø2.9 底孔；4 根立柱顶上是插 Uno 安装孔的 Ø2.8 定位销'],
  ['02_rear_cover','后盖',1,'120 × 120 × 2','v6.3 用半透明 PLA（文件不变）；平放；中间有散热槽；3 个 Ø3.8 孔过 #6 螺丝'],
  ['front_bird_base','前盒底座 · 小鸟（v7）',1,'86 × 104 × 18.3','平放打印，不用支撑；3 根立柱 + Ø6 定位销朝上，边缘 3 片弹片和底座是一体的。代替原来的 03 前盒底座','https://github.com/danlinhuang0428-collab/dawn-turntable/raw/main/fabrication/print_v7_bird/front_bird_base_v3.stl'],
  ['front_bird_cap','前盒罩 · 小鸟（v7，波浪透声孔）',1,'96 × 108 × 21.9','敞口朝下放在打印平台上，里面开树状支撑（内顶和 3 个盲孔凸台是悬空的），外表面不用支撑；波浪孔是竖直的，不用支撑。代替原来的 04 前盒罩','https://github.com/danlinhuang0428-collab/dawn-turntable/raw/main/fabrication/print_v7_bird/front_bird_cap_v3.1_waves80.stl'],
  ['05_v_idler','V 槽托轮',2,'Ø20 × 8.2','大法兰朝下；打 2 个'],
  ['06_drive_wheel_28BYJ','驱动槽轮本体（v6.2）',1,'Ø24 × 17.1','前挡边平面朝下、轴套朝上；没有悬空，不用支撑；双切边孔配 28BYJ-48 轴'],
  ['06b_drive_flange','驱动槽轮后挡圈（v6.2）',1,'Ø24 × 3.3','平面朝下、喇叭口朝上；套在轴套上，AB 胶粘到凸台台阶'],
  ['07_bracket_28BYJ','电机摆臂支架',1,'48 × 32 × 3','平放；正反面都能用'],
  ['08_tonearm_tower','唱臂塔座（v6.1）',1,'36 × 36 × 25.6','底面朝下；底座 Ø36 → 顶部 Ø27，旁边是限位块；顶面霍尔下面有放 M3 钢螺母的六角槽（磁吸定位，从顶面放进去）；底面有 M8 螺母槽和霍尔走线槽（槽贴床打，不用支撑）'],
  ['09_arm_hub','唱臂枢轴套（v6.4）',1,'44 × 27 × 10','v6.4 顶棱和管套外端倒圆角；磁铁坑那面朝下；Ø27 + 两侧 Ø10 管套。管孔是横着的圆孔，悬空的顶部很小，一般不用支撑；磁铁坑两侧壁只有约 0.8 mm，外壁 3 圈会打成实心'],
  ['10_headshell','唱头 + 唱针 + LED 孔（v6.4）',1,'21.6 × 12 × 21.9','v6.4 圆角方形 + 后端管口圆台；已经倒过来摆好（贴床那面的圆角 R2 会有一点悬空，一般不用支撑，PETG 可以加 brim）：唱头顶面贴床，圆锥唱针（v6.3 针尖是 Ø2 圆球，离地图盘 2.5 mm）和 LED 孔朝上；不需要支撑。LED 会发热，这一件最好用 PETG'],
  ['11_counterweight','配重球',1,'Ø30（两端削平）','管孔那面朝下；上面的空腔放 M8 螺母'],
  ['12_arm_rest','唱臂托架（v6）',1,'19 × 16 × 27','底盘朝下；U 形槽朝上。托槽往一边偏了 5 mm，装的时候长的一头朝唱臂枢轴'],
  ['13_arm_bushing','唱臂轴套（代替 608ZZ）',1,'Ø20 × 11.8','法兰朝下；外圆是转动面，太紧就用砂纸打磨'],
];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LP='fabrication/laser/', WP='fabrication/web/';

const lw=document.getElementById('fabLaser');
lw.innerHTML=LASER.map(l=>`<div class="fab-card"><div class="pv" data-svg="${LP+l.f}.svg">加载预览…</div>
  <h4>${l.t}</h4><p>${l.m}</p><p>${l.n}</p>
  <div class="fab-dl"><a href="${WP+l.f}.dxf.txt" target="_blank" rel="noopener">DXF</a><a href="${LP+l.f}.svg" target="_blank" rel="noopener">SVG</a></div></div>`).join('');
lw.querySelectorAll('.pv').forEach(el=>fetch(el.dataset.svg).then(r=>r.ok?r.text():Promise.reject()).then(t=>{
  const d=new DOMParser().parseFromString(t,'image/svg+xml').documentElement;
  if(d.nodeName!=='svg') throw 0; d.removeAttribute('width'); d.removeAttribute('height'); el.textContent=''; el.appendChild(document.importNode(d,true));
}).catch(()=>{el.textContent='预览加载失败';}));

const tb=document.querySelector('#fabPrint tbody');
tb.innerHTML=PRINT.map(([f,n,q,s,o,dl])=>`<tr data-f="${f}"><td>${esc(n)}<small>${dl?`<a href="${dl}" target="_blank" rel="noopener">下载打印文件（GitHub）</a> · 网页预览为减面版`:`<a href="${WP+f}.stl.txt" target="_blank" rel="noopener">${f}.stl</a>`}</small></td><td class="n">${q}</td><td class="n">${esc(s)}</td><td>${esc(o)}</td></tr>`).join('');

let R,S,C,O,mesh,ready=false;
function init(){
  if(ready||!window.THREE||!THREE.STLLoader) return ready;
  const box=document.getElementById('fabView');
  R=new THREE.WebGLRenderer({antialias:true}); R.setPixelRatio(Math.min(devicePixelRatio,2)); box.appendChild(R.domElement);
  S=new THREE.Scene(); S.background=new THREE.Color(0x0e121b);
  C=new THREE.PerspectiveCamera(30,1,1,5000);
  S.add(new THREE.HemisphereLight(0xffffff,0x334055,.9)); const d=new THREE.DirectionalLight(0xffffff,.7); d.position.set(1,2,3); S.add(d);
  const grid=new THREE.GridHelper(200,20,0x3a4560,0x232b3d); grid.rotation.x=Math.PI/2; S.add(grid);
  O=new THREE.OrbitControls(C,R.domElement); O.enableDamping=true; O.addEventListener('change',draw);
  new ResizeObserver(size).observe(box); size();
  (function loop(){ requestAnimationFrame(loop); if(O.update()) draw(); })();
  return ready=true;
}
function size(){ const b=document.getElementById('fabView'); const w=b.clientWidth,h=b.clientHeight; if(!w) return; R.setSize(w,h,false); C.aspect=w/h; C.updateProjectionMatrix(); draw(); }
function draw(){ if(R) R.render(S,C); }
function show(f){
  if(!init()){ document.getElementById('fabCap').textContent='3D 查看器没加载成功，可以直接点文件名'; return; }
  tb.querySelectorAll('tr').forEach(tr=>tr.classList.toggle('on',tr.dataset.f===f));
  const row=PRINT.find(p=>p[0]===f); document.getElementById('fabCap').textContent=`${row[1]} · ${row[3]} mm · 加载中…`;
  new THREE.STLLoader().load(WP+f+'.stl.txt',g=>{
    if(mesh){ S.remove(mesh); mesh.geometry.dispose(); }
    g.computeBoundingBox(); const bb=g.boundingBox, c=new THREE.Vector3(); bb.getCenter(c);
    g.translate(-c.x,-c.y,-bb.min.z);
    mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:0xe9a46c,roughness:.6,metalness:.05})); S.add(mesh);
    const sz=bb.getSize(new THREE.Vector3()), r=Math.max(sz.x,sz.y,sz.z);
    C.up.set(0,0,1); C.position.set(r*1.3,-r*1.6,r*1.2); O.target.set(0,0,sz.z/2); O.update(); draw();
    document.getElementById('fabCap').textContent=`${row[1]} · ${row[3]} mm · 数量 ${row[2]} · 拖动旋转，滚轮缩放`;
  },undefined,()=>{ document.getElementById('fabCap').textContent='文件加载失败'; });
}
tb.addEventListener('click',e=>{ const tr=e.target.closest('tr[data-f]'); if(tr && !e.target.closest('a')) show(tr.dataset.f); });
const io=new IntersectionObserver(es=>{ if(es.some(e=>e.isIntersecting)){ io.disconnect(); show(PRINT[0][0]); } });
io.observe(document.getElementById('fabView'));
}
