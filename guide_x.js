/* 黎明鸟鸣唱片机 · 安装指南的图示补充
   PART  = 零件图鉴（每个零件长什么样 + 一句话认出它）
   FIGX  = 手画的分解 / 剖面 / 局部细节图
   EX    = 每一步要用的零件、要配的图、3D 里只看哪些零件
   尺寸都按实物：底板孔位直接取自激光切割 DXF。 */
(function(){
const PI=Math.PI;
/* ---------- 画零件的小工具（零件图 viewBox 0 0 120 72） ---------- */
const th=(x0,x1,y0,y1,s=3)=>{let d='';for(let x=x0;x<=x1;x+=s)d+=`M${x} ${y0}l1.6 ${y1-y0}`;return `<path d="${d}" class="g-th"/>`;};
const hexP=(cx,cy,r,rot=0)=>[0,1,2,3,4,5].map(i=>{const a=PI/3*i+rot;return (cx+r*Math.cos(a)).toFixed(1)+','+(cy+r*Math.sin(a)).toFixed(1);}).join(' ');
const hex=(cx,cy,r,cls,rot=0)=>`<polygon points="${hexP(cx,cy,r,rot)}" class="${cls}"/>`;
const T=(x,y,s,a='middle',c='g-t')=>`<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${s}</text>`;
/* 螺丝侧视图：head = pan | csk | hexf | cap；len 像素；pt 尖头（钣金自攻） */
function screw(len,head='pan',pt=true,d=9,lab=''){
  const x0=14,y=36,h=d/2; let s='';
  if(head==='pan') s+=`<path d="M${x0} ${y-h-4} h-6 q-5 0 -5 ${h+4} q0 ${h+4} 5 ${h+4} h6 z" class="f-steel"/>`;
  if(head==='csk') s+=`<path d="M${x0} ${y-h} L${x0-7} ${y-h-6} v${2*h+12} L${x0} ${y+h} z" class="f-steel"/>`;
  if(head==='hexf') s+=`<rect x="${x0-6}" y="${y-h-7}" width="2.5" height="${2*h+14}" class="f-steel"/><rect x="${x0-12}" y="${y-h-4}" width="6.5" height="${2*h+8}" class="f-steel"/>`;
  if(head==='mach') s+=`<rect x="${x0-6}" y="${y-h-3}" width="6" height="${2*h+6}" rx="2" class="f-steel"/>`;
  const L=pt?len-6:len; s+=`<rect x="${x0}" y="${y-h}" width="${L}" height="${2*h}" class="f-steel"/>`+th(x0+2,x0+L-2,y-h,y+h,pt?3.4:2.2);
  if(pt) s+=`<path d="M${x0+L} ${y-h} L${x0+len} ${y} L${x0+L} ${y+h} z" class="f-steel"/>`;
  return s+(lab?T(x0+len/2,66,lab):'');
}
const nut=(r=16,cls='f-steel',lab='',side=true)=>hex(36,34,r,cls)+`<circle cx="36" cy="34" r="${r*.45}" class="g-hole"/>`+(side?`<rect x="72" y="${34-r*.87}" width="${r*.55}" height="${r*1.74}" class="${cls}"/>`+T(84,66,'侧面','middle','g-ts'):'')+(lab?T(36,66,lab):'');
const board=(w,h,cls)=>`<rect x="${60-w/2}" y="${36-h/2}" width="${w}" height="${h}" rx="2" class="${cls}"/>`;
const pins=(x,y,n,dx=4.2,dy=0,cls='g-pin')=>Array.from({length:n},(_,i)=>`<rect x="${x+i*dx-1}" y="${y+i*dy-1}" width="2.2" height="2.2" class="${cls}"/>`).join('');

/* ---------- 零件图鉴：key → [名字, 怎么认, 图（SVG 或 stl:文件名）] ---------- */
const PART={
 lamppipe:['灯管（1/8 IP 全螺纹）','黄铜色空心管，全身是螺纹，外径 10.3 mm',`<rect x="4" y="29" width="112" height="14" rx="1.5" class="f-brass"/>${th(6,114,29,43,3)}<ellipse cx="5" cy="36" rx="3" ry="7" class="f-brass"/><ellipse cx="5" cy="36" rx="1.7" ry="4.6" class="g-hole"/>`],
 pipe30:['中心管（灯管切的 30 mm 段）','就是上一步切下来的那一小截',`<rect x="38" y="29" width="44" height="14" rx="1.5" class="f-brass"/>${th(40,80,29,43,3)}<ellipse cx="38" cy="36" rx="3" ry="7" class="f-brass"/><ellipse cx="38" cy="36" rx="1.7" ry="4.6" class="g-hole"/>${T(60,62,'30 mm')}`],
 leg283:['腿（灯管切的 283 mm 段）','上一步切好的两根长段',`<rect x="4" y="29" width="112" height="14" rx="1.5" class="f-brass"/>${th(6,114,29,43,3)}${T(60,62,'283 mm')}`],
 lampnut:['灯管螺母（1/8 IP）','黄铜六角螺母，中间的螺纹孔正好拧在灯管上；约 3 mm 厚，比普通螺母扁',nut(19,'f-brass','正面')],
 fender:['M10 大垫圈','薄钢片圆环，外径 30 mm，中孔 10.5（刚好套灯管）',`<circle cx="36" cy="34" r="27" class="f-steel"/><circle cx="36" cy="34" r="9.5" class="g-hole"/><rect x="80" y="7" width="3" height="54" class="f-steel"/>${T(82,68,'侧面','middle','g-ts')}`],
 nylwash:['M10 尼龙垫圈','白色塑料圆环，中孔 ≥ 10.3；贴着亚克力，防裂',`<circle cx="36" cy="34" r="20" class="f-nyl"/><circle cx="36" cy="34" r="9.5" class="g-hole"/><rect x="80" y="14" width="4" height="40" class="f-nyl"/>${T(82,68,'侧面','middle','g-ts')}`],
 rubcap:['橡胶脚套','黑色软胶帽，内径 10 mm，套在腿的下端',`<path d="M24 22 h62 a14 14 0 0 1 0 28 h-62 z" class="f-rub"/><ellipse cx="24" cy="36" rx="4" ry="14" fill="#555"/><ellipse cx="24" cy="36" rx="2.2" ry="8" class="g-hole"/>`],
 bumper:['防撞粒（透明硅胶）','一片背胶纸上的透明小半球，Ø8 × 3 mm',`<rect x="10" y="44" width="100" height="10" rx="2" fill="#f4efe2" stroke="#b8ae96"/>${[30,60,90].map(x=>`<path d="M${x-11} 44 a11 9 0 0 1 22 0 z" class="g-clear"/>`).join('')}`],
 bearing:['624ZZ 轴承','小钢圈：外径 13、内孔 4、厚 5；两面有金属防尘盖',`<circle cx="36" cy="34" r="26" class="f-steel"/><circle cx="36" cy="34" r="19" fill="#3b3f46"/><circle cx="36" cy="34" r="11" class="f-steel"/><circle cx="36" cy="34" r="6" class="g-hole"/><rect x="80" y="8" width="13" height="52" class="f-steel"/>${T(86,68,'侧面','middle','g-ts')}`],
 oring:['O 型圈','黑色橡胶圈，内径 14、线径 3（外径约 20）',`<circle cx="60" cy="34" r="21" fill="none" stroke="#1d1d1d" stroke-width="8"/>`],
 spring:['小拉簧（这里唯一真正的弹簧）','细钢丝绕成的小弹簧，两头各一个钩；套装里挑小号的',`<path d="M12 36 q-6 -10 4 -10 h6 ${Array.from({length:12},()=> 'l3 -8 l3 16 l1 -8').join(' ')} h6 q10 0 4 10" fill="none" stroke="#6c727c" stroke-width="2"/>`],
 magnet:['钕磁铁 Ø6×2','很小的银色圆片，吸力很强；用记号笔在“会触发霍尔”那面点了一个点',`<path d="M42 30 v8 a18 7 0 0 0 36 0 v-8" class="f-steel"/><ellipse cx="60" cy="30" rx="18" ry="7" fill="#c8ced6" stroke="#555" stroke-width=".8"/><circle cx="60" cy="30" r="2.2" fill="#111"/>${T(60,62,'黑点 = 记号')}`],
 hall:['霍尔传感器 A3144','黑色小方块（4 × 3 mm），一面斜切、印着 3144，下面 3 只脚',`<path d="M46 8 h28 v20 l-3 4 h-22 l-3 -4 z" fill="#151515"/><text x="60" y="22" text-anchor="middle" class="g-tw">3144</text>${[52,60,68].map(x=>`<line x1="${x}" y1="32" x2="${x}" y2="64" stroke="#9aa0a8" stroke-width="1.6"/>`).join('')}`],
 led:['唱针灯 LED（5 mm 草帽）','平顶白色小灯，底下一圈法兰；长脚 = +，短脚 = −',`<rect x="46" y="10" width="28" height="13" rx="6" fill="#fffbe6" stroke="#999"/><rect x="40" y="23" width="40" height="5" fill="#f4f1e8" stroke="#999"/><line x1="54" y1="28" x2="54" y2="68" stroke="#9aa0a8" stroke-width="1.6"/><line x1="66" y1="28" x2="66" y2="56" stroke="#9aa0a8" stroke-width="1.6"/>${T(40,66,'长 +','end','g-ts')}${T(72,60,'短 −','start','g-ts')}`],
 resistor:['10 Ω 电阻','米色小柱，色环：棕 黑 黑 金',`<line x1="6" y1="36" x2="114" y2="36" stroke="#9aa0a8" stroke-width="1.6"/><rect x="38" y="28" width="44" height="16" rx="7" class="f-res"/>${[['#7a4a1e',46],['#111',54],['#111',62],['#c9a24a',72]].map(([c,x])=>`<rect x="${x}" y="28" width="4" height="16" fill="${c}"/>`).join('')}`],
 s6_38:['#6 × 3/8″ 盘头自攻螺丝','圆头、尖尾、螺纹很粗；长 9.5 mm（套装里最短的）',screw(42,'pan',true,9,'3/8″ ≈ 9.5 mm')],
 s6_12:['#6 × 1/2″ 盘头自攻螺丝','圆头、尖尾、螺纹很粗；长 12.7 mm',screw(56,'pan',true,9,'1/2″ ≈ 12.7 mm')],
 s6_34:['#6 × 3/4″ 沉头自攻螺丝','平头（锥形）、尖尾；长 19 mm',screw(84,'csk',true,9,'3/4″ ≈ 19 mm')],
 m4x25:['M4 × 25 盘头螺丝','圆头、平尾、细螺纹；长 25 mm',screw(92,'pan',false,10,'25 mm')],
 m4nut:['M4 螺母','小六角螺母，对边 7 mm',nut(13,'f-steel','')],
 m4spring:['M4 弹簧垫圈（不是弹簧）','开口的小钢圈，开口两端一高一低；拧紧螺母时被压平，起防松作用',`<path d="M60 12 a22 22 0 1 1 -6 0.8" fill="none" stroke="#9aa0a8" stroke-width="7"/><line x1="54" y1="6" x2="60" y2="18" stroke="#fff" stroke-width="3"/>`],
 m4nyl:['M4 尼龙垫圈','白色小塑料圈，中孔 4',`<circle cx="60" cy="34" r="16" class="f-nyl"/><circle cx="60" cy="34" r="5" class="g-hole"/>`],
 m3x8:['M3 × 8 螺丝 + 螺母','细小的机械螺丝（平尾），配 M3 螺母',screw(34,'mach',false,7,'8 mm')+hex(96,34,10,'f-steel')+`<circle cx="96" cy="34" r="4" class="g-hole"/>`],
 m3x16:['M3 × 16 螺丝 + 防松螺母','防松螺母里面有一圈白色尼龙',screw(64,'mach',false,7,'16 mm')+hex(100,34,10,'f-steel')+`<circle cx="100" cy="34" r="6" fill="#f3efe2"/><circle cx="100" cy="34" r="3.6" class="g-hole"/>`],
 m3x10:['M3 × 10 螺丝 + 螺母','弹簧锚点用',screw(42,'mach',false,7,'10 mm')+hex(96,34,10,'f-steel')+`<circle cx="96" cy="34" r="4" class="g-hole"/>`],
 m3steel:['M3 碳钢螺母','普通 M3 小螺母（对边 5.5）；拿磁铁试：吸得住才能用',nut(12,'f-steel','')+`<path d="M100 10 v14 a8 8 0 0 1 -16 0 v-14 h5 v14 a3 3 0 0 0 6 0 v-14 z" fill="#c43" />`],
 m8bolt:['M8-40 法兰螺栓','六角头下面带一圈“裙边”（法兰），长 40 mm',screw(96,'hexf',false,14,'40 mm')],
 m8nut:['M8 螺母','大六角螺母，对边 13 mm',nut(17,'f-steel','')],
 m8nyl:['M8 尼龙垫圈（外径 25）','白色塑料圈，中孔 8',`<circle cx="36" cy="34" r="25" class="f-nyl"/><circle cx="36" cy="34" r="8" class="g-hole"/>`],
 carbon:['碳纤维管 Ø6/Ø4','黑色细管，表面有编织纹，很轻',`<rect x="4" y="30" width="112" height="12" rx="1" fill="#1e1f22"/>${th(6,114,30,42,5)}<ellipse cx="5" cy="36" rx="2.5" ry="6" fill="#1e1f22"/><ellipse cx="5" cy="36" rx="1.4" ry="4" class="g-hole"/>`],
 dupont:['母对母杜邦线（20 cm）','彩色软线，两头是黑色塑料插头',`<rect x="6" y="28" width="12" height="16" fill="#1d1d1d"/><path d="M18 36 C 50 10, 70 62, 102 36" fill="none" stroke="#8a4fd0" stroke-width="3"/><rect x="102" y="28" width="12" height="16" fill="#1d1d1d"/>`],
 wire3:['三芯线（26 AWG）','红 / 黑 / 黄（或白）三根细线',`${[['#d2362f',28],['#26282c',36],['#e6c229',44]].map(([c,y])=>`<path d="M8 ${y} C 40 ${y-14}, 80 ${y+14}, 112 ${y}" fill="none" stroke="${c}" stroke-width="3"/>`).join('')}`],
 wire2:['红黑线（22 AWG，各 20 cm）','两根较粗的软线',`${[['#d2362f',30],['#26282c',42]].map(([c,y])=>`<path d="M8 ${y} C 40 ${y-14}, 80 ${y+14}, 112 ${y}" fill="none" stroke="${c}" stroke-width="4"/>`).join('')}`],
 shrink:['热缩管','细塑料软管，用热风 / 烙铁侧面烤一下就缩紧',`<rect x="14" y="24" width="40" height="8" rx="3" fill="#2b2b2b"/><rect x="62" y="40" width="44" height="8" rx="3" fill="#c33"/>`],
 foam:['双面泡棉胶','白色软胶条，厚 1 mm（贴两层）',`<rect x="20" y="24" width="80" height="24" rx="2" fill="#fafafa" stroke="#bbb"/><rect x="20" y="24" width="80" height="6" fill="#d9534f" opacity=".7"/>`],
 epoxy:['AB 胶（5 分钟环氧）','两管挤等量，混匀后 5 分钟开始变硬',`<rect x="14" y="24" width="70" height="10" rx="4" fill="#ddd" stroke="#888"/><rect x="14" y="38" width="70" height="10" rx="4" fill="#ddd" stroke="#888"/><path d="M84 24 h20 l8 12 l-8 12 h-20 z" fill="#555"/>`],
 hotglue:['热熔胶枪','小号胶枪 + 透明胶棒',`<path d="M20 22 h56 l20 8 v10 l-20 4 h-30 l-6 22 h-14 l4 -22 h-10 z" fill="#4a6fb0"/><rect x="76" y="34" width="34" height="4" fill="#e8e8e8"/>`],
 eltape:['电工胶布','黑色 PVC 胶带，剪一小块垫在螺母上绝缘',`<circle cx="60" cy="36" r="24" fill="#202020"/><circle cx="60" cy="36" r="11" fill="#f0ede6"/>`],
 mtape:['纸胶带','米色可撕的胶带，做标记 / 临时固定',`<circle cx="60" cy="36" r="24" fill="#e7d9b4"/><circle cx="60" cy="36" r="13" fill="#fff"/>`],
 motor:['28BYJ-48 步进电机','银色圆罐 Ø28，两边两个带孔的“耳朵”，侧面蓝色线盒，5 根彩线',`<rect x="14" y="30" width="92" height="12" rx="6" fill="#c3c8cf" stroke="#777"/><circle cx="21" cy="36" r="2.8" class="g-hole"/><circle cx="99" cy="36" r="2.8" class="g-hole"/><circle cx="60" cy="36" r="24" fill="#c3c8cf" stroke="#777"/><circle cx="60" cy="24" r="6" fill="#b0b5bc" stroke="#777"/><rect x="58" y="21" width="4" height="6" fill="#8a8f99"/><rect x="48" y="58" width="24" height="10" fill="#2f63c9"/>`],
 uln:['ULN2003 驱动板','绿色小板（35 × 32）：一颗黑色长芯片、一个白色插座、4 颗红色小灯',`${board(66,58,'g-pcbg')}<rect x="34" y="40" width="34" height="10" fill="#111"/><rect x="62" y="12" width="22" height="12" fill="#f5f5f5" stroke="#999"/>${[36,42,48,54].map(x=>`<circle cx="${x}" cy="26" r="2.4" fill="#c33"/>`).join('')}${pins(89,14,7,0,4.6)}`],
 feather:['Adafruit ESP32 Feather V2','黑色长条小板（52 × 23），一头 USB-C 口，中间一个银色金属壳',`<rect x="8" y="22" width="104" height="30" rx="3" fill="#16181d"/><rect x="44" y="27" width="28" height="20" fill="#d5d8dc"/><rect x="8" y="30" width="9" height="14" fill="#9aa0a8"/>${pins(22,24,22,4.2,0,'g-pinG')}${pins(22,48,22,4.2,0,'g-pinG')}`],
 amp:['MAX98357A 功放','黑 / 紫色小方板（19 × 18），一侧蓝色或绿色两孔端子',`${board(40,40,'g-pcbp')}<rect x="50" y="26" width="6" height="6" fill="#111"/><rect x="66" y="22" width="16" height="22" fill="#2f63c9"/>${pins(44,52,7,3.4,0,'g-pinG')}`],
 perf:['洞洞板（Uno 原型扩展板）','绿色板子，满是小孔；印着 ELECTRONICS SALON',`${board(86,62,'g-pcbg')}${Array.from({length:8},(_,j)=>pins(22,10+j*7,18,4.4,0,'g-pinG')).join('')}`],
 speaker:['扬声器 Ø40','黑色圆形小喇叭，背面一块银色磁铁，两个焊片',`<circle cx="60" cy="36" r="27" fill="#1c1e23"/><circle cx="60" cy="36" r="20" fill="#2c2f36"/><circle cx="60" cy="36" r="7" fill="#444"/>`],
 hdrF:['排母（2.54 mm）','黑色塑料长条，上面一排方孔（模块插在里面）',`<rect x="6" y="28" width="108" height="14" fill="#1d1d1d"/>${pins(9,33,25,4.2,0,'g-holeS')}`],
 hdrM:['排针（2.54 mm）','黑色塑料条上一排金色针',`<rect x="6" y="32" width="108" height="8" fill="#1d1d1d"/>${Array.from({length:9},(_,i)=>`<rect x="${10+i*12}" y="14" width="2.4" height="44" fill="#d4a64a"/>`).join('')}`],
 term:['3P 接线端子','绿色小块，上面 3 颗小螺丝，侧面 3 个入线口',`<rect x="30" y="18" width="60" height="38" fill="#2e9a5a"/>${[42,60,78].map(x=>`<circle cx="${x}" cy="30" r="5.5" fill="#cfd3d8" stroke="#555"/><line x1="${x-4}" y1="30" x2="${x+4}" y2="30" stroke="#555"/><rect x="${x-4}" y="44" width="8" height="8" fill="#123"/>`).join('')}`],
 usb:['USB-C 数据线','一头 USB-C 插 Feather，一头插充电宝 / 电脑',`<rect x="6" y="30" width="20" height="12" rx="4" fill="#bbb"/><path d="M26 36 C 50 10, 70 62, 94 36" fill="none" stroke="#666" stroke-width="4"/><rect x="94" y="29" width="20" height="14" rx="2" fill="#bbb"/>`],
 plate:['底板（1/4″ 透明亚克力）','300 × 300 × 6.35 mm 的厚透明方板，满是孔',`<rect x="26" y="4" width="64" height="64" rx="2" class="f-acr"/><circle cx="58" cy="36" r="2.4" class="g-hole"/><circle cx="37" cy="10" r="2.4" class="g-hole"/><circle cx="79" cy="10" r="2.4" class="g-hole"/>`],
 disc:['地图盘（1/8″ 透明亚克力）','Ø240 薄透明圆盘，背面雕着地图',`<circle cx="60" cy="36" r="31" class="f-acr2"/><circle cx="60" cy="36" r="4" class="g-hole"/><path d="M45 26 q8 -6 14 0 t12 6 M42 44 q10 4 18 -2" fill="none" stroke="#5fb4cf"/>`],
 /* 工具 */
 hacksaw:['钢锯（换金属锯条）','细齿锯条装在弓形锯架上',`<path d="M10 50 h96 v-26 h-80 v26" fill="none" stroke="#555" stroke-width="3"/><path d="M10 50 h96" stroke="#999" stroke-width="2"/>${Array.from({length:24},(_,i)=>`<path d="M${12+i*4} 50 l2 3 l2 -3" fill="none" stroke="#777"/>`).join('')}<rect x="102" y="40" width="14" height="22" rx="3" fill="#c33"/>`],
 file:['锉刀 / 砂纸','锉掉锯口毛刺',`<path d="M10 32 h72 l8 4 l-8 4 h-72 z" fill="#8a8f99"/>${th(12,80,32,40,3)}<rect x="90" y="31" width="24" height="10" rx="3" fill="#7a4a1e"/>`],
 wrench:['小活动扳手','拧灯管螺母',`<path d="M8 42 h70 v-12 h-70 z" fill="#9aa0a8" stroke="#555"/><path d="M78 22 h18 a14 14 0 0 1 0 28 h-18 z" fill="#9aa0a8" stroke="#555"/><rect x="90" y="31" width="20" height="10" fill="#fff"/>`],
 driver:['十字螺丝刀','#2 十字头',`<rect x="6" y="28" width="40" height="16" rx="6" fill="#c33"/><rect x="46" y="33" width="58" height="6" fill="#9aa0a8"/><path d="M104 33 l10 3 l-10 3 z" fill="#777"/>`],
 gloves:['手套','切钢管、碳管都要戴',`<path d="M40 64 v-26 l-8 -12 a4 4 0 0 1 7 -4 l7 8 v-20 a4 4 0 0 1 8 0 v16 v-20 a4 4 0 0 1 8 0 v20 v-16 a4 4 0 0 1 8 0 v18 v-12 a4 4 0 0 1 8 0 v30 q0 8 -8 8 h-26 z" fill="#e4b54a" stroke="#8a6a22"/>`],
 mask:['口罩','切碳纤维管时戴',`<path d="M24 26 q36 -10 72 0 v18 q-36 20 -72 0 z" fill="#e8eef5" stroke="#89a"/><path d="M24 30 q-14 6 0 14 M96 30 q14 6 0 14" fill="none" stroke="#89a"/>`],
 ruler:['卷尺 / 直尺','量长度、做标记',`<rect x="10" y="26" width="100" height="20" fill="#f3d34a" stroke="#8a6a22"/>${Array.from({length:20},(_,i)=>`<line x1="${14+i*5}" y1="26" x2="${14+i*5}" y2="${i%2?32:36}" stroke="#333"/>`).join('')}`],
 /* 3D 打印件：直接读 STL 渲染 */
 p_rear:['后盒（打印件）','Ø120 的半透明圆盒',`stl:01_rear_box`],
 p_cover:['后盖（打印件）','Ø120 的薄圆片',`stl:02_rear_cover`],
 p_idler:['V 槽轮（打印件）','Ø20 小轮，外圈一道 V 形槽',`stl:05_v_idler`],
 p_wheel:['驱动槽轮本体（打印件）','前面一圈挡边 + 中间一段凸台 + 后面一根长轴套',`stl:06_drive_wheel_28BYJ`],
 p_flange:['驱动轮后挡圈（打印件）','Ø24 的薄圆环，一面是喇叭口',`stl:06b_drive_flange`],
 p_bracket:['电机摆臂支架（打印件）','48 × 32 的扁平板，一个大孔 + 几个小孔',`stl:07_bracket_28BYJ`],
 p_tower:['唱臂塔座（打印件）','圆锥形小塔，旁边一块小方柱（限位块）',`stl:08_tonearm_tower`],
 p_hub:['唱臂枢轴套（打印件）','中间一个圆环，两侧各伸出一根短管套',`stl:09_arm_hub`],
 p_head:['唱头（打印件）','圆角小方块，下面一根针，前面一个 LED 孔',`stl:10_headshell`],
 p_weight:['配重球（打印件）','Ø30 的空心球，一侧开口',`stl:11_counterweight`],
 p_rest:['唱臂托架（打印件）','细立柱 + 顶上 U 形槽',`stl:12_arm_rest`],
 p_bush:['唱臂轴套（打印件）','一个圆片（法兰）+ 一根短套筒',`stl:13_arm_bushing`],
 p_bbase:['小鸟底座（打印件）','鸟形薄板，上面 3 根立柱，边上 3 片细长弹片',`stl:front_bird_base`],
 p_bcap:['小鸟罩子（打印件）','鸟形外壳，背上 7 条波浪孔，背面敞开',`stl:front_bird_cap`],
};

/* ---------- 手画的图（大图） ---------- */
const AR=id=>`<defs><marker id="${id}" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="f-arrow"/></marker></defs>`;
const L=(x,y,s,a='start')=>`<text x="${x}" y="${y}" text-anchor="${a}" class="f-ms">${s}</text>`;
const B=(x,y,s,a='start')=>`<text x="${x}" y="${y}" text-anchor="${a}" class="f-ml">${s}</text>`;
const tag=(x,y,n)=>`<circle cx="${x}" cy="${y}" r="10" class="g-step"/><text x="${x}" y="${y+4}" text-anchor="middle" class="g-stepn">${n}</text>`;
const pipeH=(x,y,w,h=14)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5" class="f-brass"/>`+th(x+2,x+w-2,y,y+h,4);
const nutSide=(x,y,w=10,h=30)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1" class="f-nut"/><line x1="${x}" y1="${y+h/3}" x2="${x+w}" y2="${y+h/3}" stroke="#8a6a22"/><line x1="${x}" y1="${y+2*h/3}" x2="${x+w}" y2="${y+2*h/3}" stroke="#8a6a22"/>`;

/* 底板孔位（数据取自 plate_300x300_6.35mm.dxf，正面朝你看） */
const PX=x=>(330+x*1.1).toFixed(1), PY=y=>(190-y*1.1).toFixed(1);
const plateSVG=(()=>{ let s=`<svg viewBox="0 0 660 395" class="fig" role="img" aria-label="底板孔位（正面）"><rect x="165" y="25" width="330" height="330" rx="3" class="f-acr"/>`;
  const C=(x,y,r,cls='g-holeC')=>`<circle cx="${PX(x)}" cy="${PY(y)}" r="${(r*1.1).toFixed(1)}" class="${cls}"/>`;
  s+=C(0,0,5.4)+[[0,40],[-34.64,-20],[34.64,-20]].map(([x,y])=>C(x,y,1.9)).join('')+C(-100,128,5.4)+C(100,128,5.4)+C(-120.28,-43.78,2.15)+C(120.28,-43.78,2.15)
   +C(-61.38,116.0,1.7)+C(-22.76,115.16,1.7)+[[135,84],[118.5,93.53],[118.5,74.47]].map(([x,y])=>C(x,y,1.9)).join('')+C(124,84,4.5)+C(120.22,68.97,2.0)+C(133.26,-6.05,1.9);
  s+=`<path d="M${PX(-41.09)} ${PY(126.05)} L${PX(-49.55)} ${PY(122.97)} A5 5 0 0 1 ${PX(-47.84)} ${PY(118.27)} L${PX(-39.38)} ${PY(121.35)} A5 5 0 0 1 ${PX(-41.09)} ${PY(126.05)} Z" class="g-holeC"/>`;
  s+=`<rect x="${PX(-102.15)}" y="${PY(1.6)}" width="4.7" height="3.5" class="g-holeC"/>`;
  const lab=(x,y,tx,ty,t,a='start')=>`<line x1="${PX(x)}" y1="${PY(y)}" x2="${tx}" y2="${ty}" class="g-lead"/><circle cx="${PX(x)}" cy="${PY(y)}" r="2" class="g-dot"/>${L(tx+(a==='start'?3:-3),ty+4,t,a)}`;
  s+=lab(0,0,352,172,'中心孔 Ø10.8（中心管）')+[[0,40],[-34.64,-20],[34.64,-20]].map(([x,y],k)=>lab(x,y,150,236,k?'':'后盒螺丝孔 ×3','end')).join('')
   +lab(-100,128,150,34,'腿孔 Ø10.8','end')+lab(100,128,510,34,'腿孔 Ø10.8')
   +lab(-120.28,-43.78,150,290,'托轮孔 M4','end')+lab(120.28,-43.78,510,290,'托轮孔 M4')
   +lab(-44.5,122.2,150,62,'长圆孔（驱动轮轴）','end')+lab(-61.38,116,150,88,'摆臂枢轴','end')+lab(-22.76,115.16,150,112,'弹簧锚点','end')
   +lab(124,84,510,82,'唱臂塔座（中孔 Ø9 + 3 个螺丝孔）')+lab(120.22,68.97,510,112,'穿线孔 Ø4')+lab(133.26,-6.05,510,200,'唱臂托架螺丝孔')
   +lab(-100,0,150,190,'零点霍尔方孔','end');
  s+=`<line x1="165" y1="370" x2="495" y2="370" class="f-acc"/>${B(330,388,'下边 = 离两个腿孔最远的边（贴防撞粒、着地）','middle')}</svg>`; return s; })();

const FIGX={
 idlerx:{cap:'托轮的穿法（拆开看，从左到右 = 从正面穿到背面）。“弹簧垫圈”不是弹簧，是一个开口的小钢圈',svg:`<svg viewBox="0 0 700 300" class="fig" role="img" aria-label="托轮安装顺序">${AR('ix1')}
  <line x1="10" y1="120" x2="420" y2="120" stroke="#999" stroke-dasharray="6 4"/>
  ${B(20,24,'正面（地图盘这一侧）')}${B(410,24,'背面','end')}
  <path d="M30 98 h10 v44 h-10 q-8 0 -8 -22 q0 -22 8 -22 z" class="f-steel"/><rect x="40" y="114" width="118" height="12" class="f-steel"/>${th(42,156,114,126,3)}
  <path d="M184 70 h44 v6 l-12 14 v30 v30 l12 14 v6 h-44 v-6 l12 -14 v-60 l-12 -14 z" class="f-pla"/><rect x="198" y="88" width="16" height="64" fill="#3b3f46"/><rect x="202" y="113" width="8" height="14" class="g-hole"/>
  <rect x="246" y="108" width="6" height="24" class="f-nyl"/>
  <rect x="270" y="40" width="32" height="160" class="f-acr"/><rect x="270" y="113" width="32" height="14" fill="#fff" stroke="#5fb4cf"/>
  <rect x="326" y="104" width="5" height="16" class="f-steel"/><rect x="329" y="120" width="5" height="16" class="f-steel"/>
  <rect x="356" y="100" width="18" height="40" class="f-steel"/><line x1="356" y1="113" x2="374" y2="113" stroke="#555"/><line x1="356" y1="127" x2="374" y2="127" stroke="#555"/>
  ${tag(30,62,1)}${tag(206,50,2)}${tag(249,90,3)}${tag(286,28,4)}${tag(330,84,5)}${tag(365,80,6)}
  ${L(20,172,'① M4×25 螺丝')}${L(20,188,'（从正面往里穿）')}${L(178,184,'② V 槽轮')}${L(178,200,'（螺丝头沉进轮里）')}
  ${L(228,236,'③ 尼龙垫圈')}${L(308,214,'④ 底板')}${L(318,160,'⑤ 弹簧垫圈')}${L(352,186,'⑥ M4 螺母')}
  <path d="M60 280 h300" class="f-acc" marker-end="url(#ix1)"/>${L(60,274,'全部套在同一根螺丝上，按这个顺序')}
  <line x1="450" y1="10" x2="450" y2="290" stroke="#ddd"/>
  ${B(575,30,'⑤ 弹簧垫圈长这样','middle')}
  <g transform="translate(520 90)"><path d="M0 -30 a30 30 0 1 1 -7 0.8" fill="none" stroke="#9aa0a8" stroke-width="10"/></g>${L(520,140,'正面看：有一道开口','middle')}
  <g transform="translate(630 70)"><path d="M-22 6 L-2 6 L-2 -2 L22 -2" fill="none" stroke="#9aa0a8" stroke-width="6"/></g>${L(630,96,'侧面：开口处翘起','middle')}
  <g transform="translate(575 190)"><rect x="-60" y="-20" width="120" height="14" class="f-acr"/><rect x="-14" y="-6" width="28" height="5" class="f-steel"/><rect x="-16" y="-1" width="32" height="14" class="f-steel"/><rect x="-3" y="-30" width="6" height="56" class="f-steel"/></g>
  ${L(575,230,'背面：先套弹簧垫圈，再拧螺母','middle')}${L(575,248,'拧到垫圈被压平就到位','middle')}${L(575,266,'（再松一点点：托轮能自由转）','middle')}</svg>`},
 bracketx:{cap:'底板背面朝你时看到的样子（按实物 1:1 比例放大 3 倍）：拉簧把摆臂末端往中心拉，驱动轮就被压在地图盘边上',svg:(()=>{
  const a=110*PI/180, t=[-Math.sin(a),Math.cos(a)], u=[Math.cos(a),Math.sin(a)], Wf=[130*Math.cos(a),130*Math.sin(a)], k=3.2;
  const V=(x,y)=>[270-(x-Wf[0])*k, 175-(y-Wf[1])*k], at=(dt,du)=>V(Wf[0]+dt*t[0]+du*u[0], Wf[1]+dt*t[1]+du*u[1]);
  const pt=p=>p.map(v=>v.toFixed(1)).join(','), rect=(ct,cu,wt,wu)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>pt(at(ct+i*wt/2,cu+j*wu/2))).join(' ');
  const W=at(0,0), P=at(18,0), F=at(-18,0), A=at(-18,-14), M=at(0,8);
  let g=`<svg viewBox="0 0 720 410" class="fig" role="img" aria-label="摆臂、电机和拉簧（背面看）">${AR('bx1')}<rect x="0" y="${V(0,150)[1]}" width="440" height="${310-V(0,150)[1]}" class="f-acr"/>`;
  g+=`<path d="${Array.from({length:41},(_,i)=>{const b=(88+i*1.1)*PI/180; const q=V(120*Math.cos(b),120*Math.sin(b)); return (i?'L':'M')+pt(q);}).join(' ')}" fill="none" stroke="#5fb4cf" stroke-width="2" stroke-dasharray="7 5"/>`;
  g+=`<polygon points="${rect(0,0,9,14)}" class="g-holeC"/>`;
  g+=`<polygon points="${rect(0,4,48,32)}" fill="#3a3f4b" stroke="#1d1d1d" opacity=".92"/>`;
  g+=`<circle cx="${M[0]}" cy="${M[1]}" r="${14*k}" fill="#c3c8cf" stroke="#666" opacity=".55"/><polygon points="${rect(0,23.5,17.5,4)}" fill="#2f63c9" opacity=".8"/>`;
  [[-17.5,8],[17.5,8]].forEach(([x,y])=>{const q=at(x,y); g+=`<circle cx="${q[0]}" cy="${q[1]}" r="5" class="f-steel"/>`;});
  g+=`<circle cx="${W[0]}" cy="${W[1]}" r="8" fill="#f0a040" stroke="#a0521a" stroke-width="1.5"/>`;
  g+=`${hex(P[0],P[1],9,'f-steel')}<circle cx="${P[0]}" cy="${P[1]}" r="5" fill="#f3efe2"/><circle cx="${P[0]}" cy="${P[1]}" r="3" fill="#777"/>`;
  g+=`<circle cx="${F[0]}" cy="${F[1]}" r="4" fill="#fff" stroke="#111"/>${hex(A[0],A[1],9,'f-steel')}<circle cx="${A[0]}" cy="${A[1]}" r="3" fill="#777"/>`;
  const n=7, sp=Array.from({length:n*2+1},(_,i)=>{const f=.18+.64*i/(n*2), q=[F[0]+(A[0]-F[0])*f, F[1]+(A[1]-F[1])*f], d=[A[0]-F[0],A[1]-F[1]], L=Math.hypot(...d), w=(i%2?7:-7); return pt([q[0]-d[1]/L*w, q[1]+d[0]/L*w]);}).join(' L');
  g+=`<path d="M${pt(F)} L${pt([F[0]+(A[0]-F[0])*.18,F[1]+(A[1]-F[1])*.18])} L${sp} L${pt([F[0]+(A[0]-F[0])*.82,F[1]+(A[1]-F[1])*.82])} L${pt(A)}" fill="none" stroke="#c33" stroke-width="2.4"/>`;
  const W2=at(0,-11); g+=`<path d="M${pt(at(0,-2.5))} L${pt(W2)}" class="f-acc" marker-end="url(#bx1)"/>`;
  const lead=(q,x,y,txt,anc='start')=>`<line x1="${q[0]}" y1="${q[1]}" x2="${x}" y2="${y}" class="g-lead"/><circle cx="${q[0]}" cy="${q[1]}" r="2.5" class="g-dot"/>${L(x+(anc==='start'?4:-4),y+4,txt,anc)}`;
  g+=lead(P,455,190,'① 枢轴：M3×16 从正面穿，背面防松螺母')+lead(A,455,250,'② 锚点：M3×10 从正面穿，背面螺母')+lead([(F[0]+A[0])/2,(F[1]+A[1])/2],455,220,'③ 拉簧（红）')
   +lead(F,455,160,'摆臂末端的小孔（挂簧）')+lead(M,455,110,'28BYJ-48（在摆臂后面）')+lead(at(0,23.5),455,80,'蓝色线盒朝外')+lead(W,455,135,'电机轴 / 驱动轮（橙）')
   +lead(at(0,-24),455,290,'地图盘边缘（在底板另一面）');
  g+=`${L(150,300,'橙色箭头：弹簧一拉，轮子就压向地图盘')}${B(10,22,'底板正面朝下架在盒子上，背面朝你')}${L(10,40,'底板上边',)}`;
  /* 挂钩细节 */
  g+=`<line x1="10" y1="320" x2="710" y2="320" stroke="#ddd"/>${B(10,344,'挂钩细节（侧面看）')}
   <g transform="translate(110 380)"><rect x="-70" y="0" width="140" height="18" class="f-acr"/><rect x="-3" y="-26" width="6" height="44" class="f-steel"/><rect x="-11" y="-26" width="22" height="8" class="f-steel"/>
   <ellipse cx="0" cy="-6" rx="9" ry="3" fill="none" stroke="#c33" stroke-width="2"/><path d="M9 -6 h50" stroke="#c33" stroke-width="2"/><text x="-16" y="-20" text-anchor="end" class="f-ms">螺母</text><text x="-74" y="13" text-anchor="end" class="f-ms">底板</text><text x="62" y="-2" class="f-ms">→ 弹簧</text></g>
   ${L(230,350,'锚点：弹簧钩套在螺丝杆上，夹在底板和螺母之间，再拧紧螺母')}
   ${L(230,370,'摆臂那头：钩子直接钩进摆臂末端的小孔')}${L(230,390,'挂好后弹簧要被拉长（圈和圈之间看得到缝）才有力')}`;
  return g+'</svg>'; })()},
 plate:{cap:'底板正面：所有孔的位置（按切割文件 1:1 比例缩小）',svg:plateSVG},
 pipecut:{cap:'切灯管：先量、再拧螺母、再锯、最后把螺母拧出来修螺纹',svg:`<svg viewBox="0 0 660 400" class="fig" role="img" aria-label="切灯管步骤">${AR('pc1')}
  ${tag(16,28,1)}${B(34,33,'量好、缠胶带（按比例：整根 36″ ≈ 914 mm）')}
  ${pipeH(20,48,600)}${[206,391,411].map(x=>`<rect x="${x-3}" y="44" width="6" height="22" fill="#e7d9b4" stroke="#8a6a22"/>`).join('')}
  ${L(113,84,'283 mm','middle')}${L(298,84,'283 mm','middle')}${L(401,98,'30','middle')}${L(515,84,'剩下约 30 cm 备用','middle')}
  <line x1="20" y1="76" x2="203" y2="76" class="g-dim"/><line x1="209" y1="76" x2="388" y2="76" class="g-dim"/>
  ${tag(16,128,2)}${B(34,133,'胶带旁约 1 cm 拧上灯管螺母，再沿胶带锯')}
  ${pipeH(20,172,420,22)}<rect x="296" y="166" width="8" height="34" fill="#e7d9b4" stroke="#8a6a22"/>${nutSide(250,163,14,40)}
  ${L(257,222,'灯管螺母','middle')}${L(306,222,'胶带 = 锯的位置','start')}
  <path d="M290 150 l40 0 M294 150 l3 8 l3 -8 l3 8 l3 -8 l3 8 l3 -8 l3 8 l3 -8 l3 8" fill="none" stroke="#555" stroke-width="1.6"/>${L(338,156,'钢锯')}
  ${tag(16,248,3)}${B(34,253,'锯断、锉掉毛刺，再把螺母朝切口方向拧出去')}
  ${pipeH(20,280,280,22)}<path d="M300 280 l3 4 l-3 4 l3 4 l-3 4 l3 4 l-3 2" fill="none" stroke="#8a6a22"/>${nutSide(270,271,14,40)}
  <path d="M290 262 C 320 252, 350 252, 370 262" class="f-acc" marker-end="url(#pc1)"/>${L(380,266,'一直拧，直到从切口那头掉出来：')}${L(380,282,'切口处被锯坏的螺纹就顺便修好了')}
  ${tag(16,338,4)}${B(34,343,'结果：3 段（同一比例）')}
  ${pipeH(20,358,185,12)}${pipeH(220,358,185,12)}${pipeH(420,358,20,12)}${L(112,392,'腿 283','middle')}${L(312,392,'腿 283（和上一根差 ≤ 1 mm）','middle')}${L(430,392,'中心管 30','middle')}</svg>`},
 tap:{cap:'预攻螺丝孔：拧进去、拧到头贴住就停、再退出来',svg:`<svg viewBox="0 0 600 210" class="fig" role="img" aria-label="预攻螺丝孔">
  ${[0,1,2].map(i=>{const x=20+i*200; return `<rect x="${x+50}" y="90" width="80" height="100" class="f-pla"/><rect x="${x+84}" y="90" width="12" height="80" class="g-holeC"/>`;}).join('')}
  ${tag(30,24,1)}${B(46,29,'对准 Ø2.9 小孔')}<g transform="translate(110 36)"><rect x="-10" y="0" width="20" height="8" rx="3" class="f-steel"/><rect x="-5" y="8" width="10" height="40" class="f-steel"/><path d="M-5 48 l5 10 l5 -10 z" class="f-steel"/></g>
  ${tag(230,24,2)}${B(246,29,'拧到螺丝头刚贴住 → 停')}<g transform="translate(310 72)"><rect x="-10" y="10" width="20" height="8" rx="3" class="f-steel"/><rect x="-5" y="18" width="10" height="44" class="f-steel"/><path d="M-5 62 l5 10 l5 -10 z" class="f-steel"/></g><line x1="290" y1="90" x2="330" y2="90" class="f-acc"/>
  ${tag(430,24,3)}${B(446,29,'退出来：螺纹已经攻好')}<g transform="translate(510 40)"><rect x="-10" y="0" width="20" height="8" rx="3" class="f-steel"/><rect x="-5" y="8" width="10" height="40" class="f-steel"/><path d="M-5 48 l5 10 l5 -10 z" class="f-steel"/></g>${th(505,513,92,165,5)}
  ${L(90,206,'打印件（剖开看）','middle')}</svg>`},
 bearing:{cap:'左：轴承压进 V 槽轮（压到和轮面齐平）；右：M8 螺母放进塔座底面的六角槽',svg:`<svg viewBox="0 0 640 250" class="fig" role="img" aria-label="压轴承与放螺母">${AR('br1')}
  <g transform="translate(150 140)"><path d="M-70 -30 h140 v8 l-14 14 v16 l14 14 v8 h-140 v-8 l14 -14 v-16 l-14 -14 z" class="f-pla"/>
   <rect x="-45" y="-30" width="90" height="60" class="g-holeC"/><rect x="-45" y="-104" width="90" height="34" class="f-steel"/><rect x="-14" y="-104" width="28" height="34" class="g-hole"/>
   <path d="M0 -128 v18" class="f-acc" marker-end="url(#br1)"/></g>
  ${L(160,16,'用掌心往下压（或台钳慢慢夹）','start')}${L(230,50,'624ZZ 轴承')}${L(230,140,'V 槽轮（剖开看）')}${L(150,200,'压到底：轴承和轮的上表面齐平，','middle')}${L(150,216,'手指拨一下能顺滑转','middle')}
  <g transform="translate(480 120)"><circle r="78" class="f-pla"/>${hex(0,0,28,'g-holeC',PI/6)}${hex(0,0,24,'f-steel',PI/6)}<circle r="9" class="g-hole"/><rect x="-40" y="-10" width="80" height="20" fill="#e7d9b4" opacity=".85" stroke="#8a6a22"/></g>
  ${L(480,26,'塔座底面（翻过来朝上）','middle')}${L(480,226,'M8 螺母放进六角槽 → 贴一小条纸胶带','middle')}${L(480,242,'（装好以后它被夹住，就掉不出来了）','middle')}</svg>`},
 oring:{cap:'驱动槽轮（剖开看，地图盘的上沿夹在中间的槽里）',svg:`<svg viewBox="0 0 680 230" class="fig" role="img" aria-label="驱动轮 O 型圈">
  ${[0,1,2].map(i=>{const x=40+i*210; let g=`<g transform="translate(${x} 30)"><path d="M10 10 h18 v140 h-18 z" class="g-dark"/><rect x="28" y="50" width="20" height="60" class="g-dark"/><rect x="48" y="66" width="110" height="28" class="g-dark"/>`;
    if(i>0) g+=`<circle cx="38" cy="44" r="7" fill="#1d1d1d"/><circle cx="38" cy="116" r="7" fill="#1d1d1d"/>`;
    if(i>1) g+=`<path d="M52 12 h12 v136 h-12 v-38 h-4 v-60 h4 z" class="f-pla"/><circle cx="50" cy="58" r="2.5" fill="#e6c229"/><circle cx="50" cy="102" r="2.5" fill="#e6c229"/>`;
    return g+'</g>';}).join('')}
  ${tag(40,18,1)}${B(56,23,'槽轮本体')}${tag(250,18,2)}${B(266,23,'套 O 型圈')}${tag(460,18,3)}${B(476,23,'粘后挡圈')}
  ${L(42,200,'前挡边')}${L(80,128,'凸台')}${L(100,150,'长轴套 Ø8 →')}${L(252,200,'推到贴住前挡边，别扭成麻花')}${L(462,200,'喇叭口朝 O 型圈')}${L(462,216,'黄点 = 抹 AB 胶，别碰 O 型圈')}</svg>`},
 headers:{cap:'焊排针：先把排针插在洞洞板上当“夹具”，模块放上去，只焊模块上面的点',svg:`<svg viewBox="0 0 600 200" class="fig" role="img" aria-label="给模块焊排针">
  <rect x="40" y="150" width="520" height="14" class="g-pcbg"/>${L(560,186,'洞洞板（只是用来扶正，不焊）','end')}
  ${Array.from({length:16},(_,i)=>`<rect x="${110+i*18}" y="104" width="4" height="70" fill="#d4a64a"/>`).join('')}<rect x="100" y="134" width="300" height="10" fill="#1d1d1d"/>
  <rect x="96" y="92" width="310" height="12" fill="#16181d"/>${Array.from({length:16},(_,i)=>`<circle cx="${112+i*18}" cy="98" r="4.5" fill="#bfc4cc" stroke="#555"/>`).join('')}
  ${L(96,82,'Feather（板子面朝上）')}${L(420,138,'排针：塑料条在下，长脚插进洞洞板')}${L(420,100,'这一排焊点要焊：每个都焊成小圆锥')}
  ${L(40,30,'先焊两头各一个点 → 看看排针直不直 → 再焊其余的')}</svg>`},
 uln:{cap:'ULN2003 芯片认脚：正面缺口朝左；翻到背面左右会反过来',svg:`<svg viewBox="0 0 660 260" class="fig" role="img" aria-label="ULN2003 第 5 脚与第 12 脚">
  ${[0,1].map(k=>{const x0=k?360:30, back=!!k; let g=`<rect x="${x0}" y="40" width="270" height="150" rx="6" class="g-pcbg"/>`;
    g+= back?'':`<rect x="${x0+40}" y="86" width="190" height="58" rx="3" fill="#111"/><path d="M${x0+40} 106 a9 9 0 0 1 0 18" fill="#3a3a3a"/>`;
    for(let i=0;i<8;i++){ const pos=back?7-i:i, cx=x0+52+pos*24; const n1=i+1, n2=16-i;
      g+=`<circle cx="${cx}" cy="164" r="${n1===5?8:5}" class="${n1===5?'g-hi':'g-pad'}"/>${T(cx,182,n1,'middle','g-ts')}<circle cx="${cx}" cy="66" r="${n2===12?8:5}" class="${n2===12?'g-hi':'g-pad'}"/>${T(cx,56,n2,'middle','g-ts')}`; }
    return g+B(x0+135,24,back?'背面（焊点在这里焊）':'正面（芯片缺口朝左）','middle');}).join('')}
  ${L(30,220,'橙色两个：下排第 5 脚 = IN5（焊剪掉一头的杜邦线），它正对面上排 = 第 12 脚 OUT5（焊 10 Ω 电阻 → 黑线）')}
  ${L(30,240,'焊之前先用万用表：第 5 脚和 GND 不通才对。“+”排针的背面再焊一根 10 cm 红线。')}</svg>`},
 bumpers:{cap:'底板下边的端面（横着看那条 6 mm 厚的边）：4 颗防撞粒的位置',svg:`<svg viewBox="0 0 620 170" class="fig" role="img" aria-label="防撞粒位置">
  <rect x="60" y="60" width="500" height="18" class="f-acr"/>${[-120,-40,40,120].map(x=>{const cx=310+x*1.667;return `<path d="M${cx-7} 78 a7 6 0 0 0 14 0 z" class="g-clear"/><circle cx="${cx}" cy="69" r="2" class="g-dot"/>`;}).join('')}
  <line x1="60" y1="108" x2="110" y2="108" class="g-dim"/>${L(85,124,'30 mm','middle')}<line x1="110" y1="108" x2="243" y2="108" class="g-dim"/>${L(177,124,'80','middle')}<line x1="243" y1="108" x2="377" y2="108" class="g-dim"/>${L(310,124,'80','middle')}<line x1="377" y1="108" x2="510" y2="108" class="g-dim"/>${L(443,124,'80','middle')}<line x1="510" y1="108" x2="560" y2="108" class="g-dim"/>${L(535,124,'30','middle')}
  ${L(60,46,'底板下边的端面（正面在上）')}${L(310,154,'防撞粒的平面贴在端面正中间，圆头朝下 = 着地的那一面','middle')}</svg>`},
 tower:{cap:'唱臂塔座顶面的“三明治”：M3 钢螺母 → 胶布 → 霍尔（顶面不能高出塔座）',svg:`<svg viewBox="0 0 680 310" class="fig" role="img" aria-label="塔座里的钢螺母与霍尔">
  <g transform="translate(160 160)"><circle r="100" class="f-pla"/><circle r="31" class="g-hole"/>
   <g transform="translate(-62 34)">${hex(0,0,22,'g-holeC',0)}${hex(0,0,18,'f-steel',0)}<rect x="-13" y="-9" width="26" height="18" fill="#151515"/></g>
   <path d="M-49 34 h44" stroke="#9aa0a8" stroke-width="8"/><circle cx="2" cy="34" r="9" class="g-hole"/>
   <rect x="54" y="-74" width="34" height="28" class="f-pla" transform="rotate(14)"/></g>
  ${B(160,30,'顶面（从上往下看，示意）','middle')}
  <line x1="98" y1="194" x2="60" y2="270" class="g-lead"/>${L(20,282,'① 六角槽：先放钢螺母 → 贴胶布 → 霍尔')}
  <line x1="162" y1="194" x2="250" y2="290" class="g-lead"/>${L(20,300,'② 3 只脚沿小槽 → Ø3 竖孔往下穿')}
  ${L(160,164,'Ø8.4 螺栓孔','middle')}<line x1="226" y1="86" x2="270" y2="60" class="g-lead"/>${L(274,58,'限位块')}
  <g transform="translate(500 92)"><rect x="-80" y="0" width="160" height="130" class="f-pla"/><rect x="-30" y="0" width="60" height="36" class="g-holeC"/>
   <rect x="-24" y="20" width="48" height="14" class="f-steel"/><rect x="-24" y="16" width="48" height="4" fill="#222"/><rect x="-22" y="3" width="44" height="13" fill="#151515"/>
   <line x1="-100" y1="0" x2="100" y2="0" stroke="#d9822b" stroke-dasharray="4 3"/></g>
  ${B(500,56,'剖开看（侧面）','middle')}${L(500,80,'虚线 = 塔座顶面，霍尔不能高出它','middle')}
  <line x1="522" y1="101" x2="590" y2="132" class="g-lead"/>${L(594,136,'霍尔，印字面朝上')}
  <line x1="524" y1="110" x2="590" y2="152" class="g-lead"/>${L(594,156,'电工胶布')}
  <line x1="524" y1="119" x2="590" y2="172" class="g-lead"/>${L(594,176,'M3 碳钢螺母')}
  ${L(500,246,'钢螺母会被唱臂上的磁铁轻轻吸住 = 磁吸定位','middle')}</svg>`},
 discmag:{cap:'地图盘背面（雕刻面）：磁铁粘在雕刻的小圆圈上',svg:`<svg viewBox="0 0 640 260" class="fig" role="img" aria-label="地图盘粘磁铁">
  <g transform="translate(150 130)"><circle r="110" class="f-acr2"/><circle r="14" class="g-hole"/><line x1="0" y1="0" x2="0" y2="-110" stroke="#5fb4cf" stroke-dasharray="4 3"/><circle cx="0" cy="-92" r="7" fill="none" stroke="#5fb4cf" stroke-width="1.5"/><circle cx="0" cy="-92" r="5" class="f-steel"/></g>
  ${L(170,40,'雕刻的小圆圈（离中心 100 mm）')}${L(150,256,'背面 = 刻着地图、摸起来粗糙的一面','middle')}
  <g transform="translate(450 140)"><rect x="-140" y="-8" width="280" height="16" class="f-acr2"/><rect x="-14" y="8" width="28" height="9" class="f-steel"/><circle cx="0" cy="17" r="2" fill="#111"/><rect x="-140" y="60" width="280" height="22" class="f-acr"/></g>
  ${B(450,60,'侧面看','middle')}${L(600,138,'地图盘','end')}${L(472,168,'磁铁（AB 胶）：有黑点的一面朝外 = 朝底板')}${L(600,230,'底板（装好后在这一侧）','end')}</svg>`},
 carbon:{cap:'碳纤维管切成两段（同一比例）',svg:`<svg viewBox="0 0 620 130" class="fig" role="img" aria-label="切碳纤维管">
  <rect x="20" y="40" width="580" height="16" fill="#1e1f22"/>${[20+86.9*3,20+86.9*3+36.5*3].map(x=>`<rect x="${x-3}" y="34" width="6" height="28" fill="#e7d9b4" stroke="#8a6a22"/>`).join('')}
  <line x1="20" y1="80" x2="278" y2="80" class="g-dim"/>${L(150,98,'前段 86.9 mm（唱头 ↔ 枢轴套）','middle')}<line x1="284" y1="80" x2="388" y2="80" class="g-dim"/>${L(336,98,'后段 36.5','middle')}${L(500,98,'剩下的留着','middle')}
  ${L(20,24,'胶带缠一圈当锯线，细齿锯慢慢锯；戴口罩')}</svg>`},
 armx:{cap:'唱臂拆开看：从左到右依次插在一起，所有接口点 AB 胶',svg:`<svg viewBox="0 0 720 230" class="fig" role="img" aria-label="唱臂分解图">${AR('ax1')}
  <ellipse cx="60" cy="100" rx="36" ry="40" class="f-pla"/>${L(60,160,'配重球 Ø30','middle')}${L(60,176,'（空腔里放 M8 螺母）','middle')}
  <rect x="112" y="94" width="70" height="12" fill="#1e1f22"/>${L(147,82,'后段 36.5','middle')}
  <rect x="196" y="88" width="34" height="24" rx="4" class="f-pla"/><rect x="230" y="72" width="54" height="56" rx="10" class="f-pla"/><rect x="284" y="88" width="34" height="24" rx="4" class="f-pla"/>
  <circle cx="240" cy="128" r="7" class="f-steel"/><circle cx="240" cy="134" r="1.8" fill="#111"/>${L(257,60,'枢轴套','middle')}${L(206,152,'臂磁铁：嵌在底面侧边小坑，黑点朝下','middle')}
  <rect x="332" y="94" width="220" height="12" fill="#1e1f22"/>${L(442,82,'前段 86.9','middle')}
  <rect x="566" y="82" width="60" height="36" rx="8" class="f-pla"/><path d="M586 118 l4 34 l4 -34" class="f-pla"/><circle cx="590" cy="153" r="3" class="f-pla"/><rect x="603" y="118" width="16" height="8" fill="#fffbe6" stroke="#999"/>
  ${L(596,70,'唱头','middle')}${L(640,136,'LED（圆头朝下）')}${L(584,170,'唱针','end')}
  <path d="M611 118 C 600 108, 560 100, 450 100 L 300 100 C 290 100, 292 120, 292 140" fill="none" stroke="#d2362f" stroke-width="1.6" stroke-dasharray="5 3"/>${L(300,196,'红黑灯线：LED → 唱头 → 前段管内 → 前管套 → 底面小孔拉出')}
  </svg>`},
 armstack:{cap:'唱臂装到塔座：从上到下的叠放顺序（拆开看）',svg:`<svg viewBox="0 0 560 360" class="fig" role="img" aria-label="唱臂枢轴叠放顺序">${AR('as1')}
  <g transform="translate(180 0)">
  <rect x="-16" y="14" width="32" height="12" class="f-steel"/><rect x="-22" y="26" width="44" height="4" class="f-steel"/><rect x="-7" y="30" width="14" height="250" class="f-steel"/>${th(-7,7,30,280,4).replace('g-th','g-th g-thv')}
  <rect x="-40" y="44" width="80" height="6" class="f-nyl"/>
  <rect x="-54" y="66" width="108" height="34" rx="8" class="f-pla"/><rect x="-12" y="66" width="24" height="34" class="g-hole"/><circle cx="-34" cy="100" r="5" class="f-steel"/>
  <rect x="-18" y="118" width="36" height="34" class="f-pla"/><rect x="-36" y="152" width="72" height="6" class="f-pla"/><rect x="-7" y="118" width="14" height="40" class="g-hole"/>
  <path d="M-72 236 h144 v-14 l-18 -30 v-16 h-108 v16 l-18 30 z" class="f-pla"/><rect x="-60" y="168" width="14" height="56" class="f-pla"/><rect x="-7" y="176" width="14" height="60" class="g-hole"/>${hex(0,229,14,'f-steel',PI/6)}
  <rect x="-110" y="242" width="220" height="16" class="f-acr"/><rect x="-9" y="242" width="18" height="16" class="g-hole"/></g>
  ${L(220,22,'① M8-40 法兰螺栓（从上往下穿）')}${L(230,50,'② M8 尼龙垫圈（外径 25）')}${L(244,86,'③ 唱臂枢轴套（磁铁那面朝下）')}${L(208,136,'④ 打印轴套：法兰朝下，套筒朝上')}
  ${L(262,200,'⑤ 唱臂塔座')}${L(196,232,'⑥ 底面六角槽里的 M8 螺母')}${L(300,254,'底板（螺栓末端伸进 Ø9 孔，正常）')}${L(70,190,'限位块','end')}
  ${L(20,300,'拧紧螺栓：轴套被压死不转，唱臂在它外面能轻松转、上下不晃。')}${L(20,318,'转不动 → 把轴套套筒的顶面用砂纸磨掉一点。')}</svg>`},
 stylus:{cap:'侧面看：唱针悬在地图盘上方约 2.5 mm，不接触',svg:`<svg viewBox="0 0 640 180" class="fig" role="img" aria-label="唱针高度">
  <rect x="20" y="130" width="520" height="14" class="f-acr2"/>${L(530,166,'地图盘','end')}
  <rect x="220" y="40" width="120" height="40" rx="10" class="f-pla"/><path d="M272 80 l8 34 l8 -34" class="f-pla"/><circle cx="280" cy="114" r="4" class="f-pla"/>
  <rect x="300" y="80" width="22" height="8" fill="#fffbe6" stroke="#999"/>${L(330,92,'LED')}
  <rect x="360" y="118" width="80" height="6" fill="#fff" stroke="#888"/><rect x="360" y="124" width="80" height="6" fill="#fff" stroke="#888"/>${L(446,126,'两张名片叠起来正好塞过')}
  <line x1="200" y1="118" x2="200" y2="130" class="g-dim"/>${L(194,128,'≈ 2.5 mm','end')}${L(280,30,'唱头','middle')}</svg>`}
};

/* ---------- 每一步：零件 / 图 / 3D 里看什么 ----------
   parts: [零件key, 数量, 备注]；figx: 手画图；v: 3D 和“装好后”图用的视角
   v.hl = 这一步装的零件（橙色）；v.solo = 只显示这些（还没装上机器的零件）；v.lab = 图上的标注 [文字, @零件名 或 底板坐标 x,y,z] */
const IDL=[-120.28,-43.78], WD=[-44.5,122.2], PV=[124,84];
const EX={
 '检查亚克力件':{parts:[['plate',1],['disc',1]],figx:['plate'],v:{m:1,solo:['底板'],dir:'frontn',zoom:.62},shot:false},
 '切灯管（3 段）':{parts:[['lamppipe',1,'套件里那根最长的'],['lampnut',1,'当“修螺纹”的工具，用完放回去'],['ruler',1],['mtape',1],['hacksaw',1],['file',1],['gloves',1]],figx:['pipecut'],v:{solo:['螺纹管腿','中心螺纹管'],dir:'iso'},shot:false},
 '预攻自攻螺丝孔':{parts:[['s6_12',1,'拿一颗当“丝攻”'],['s6_38',1],['driver',1],['p_rear',1],['p_tower',1],['p_rest',1]],figx:['tap'],v:{solo:['后盒','唱臂塔座','唱臂托架'],fit:['后盒'],dir:'rear'},shot:false},
 '托轮压轴承，塔座放螺母':{parts:[['bearing',2],['p_idler',2],['m8nut',1],['p_tower',1],['mtape',1],['p_bush',1],['p_hub',1]],figx:['bearing'],v:{solo:['V 槽托轮','唱臂塔座'],fit:['V 槽托轮 · 左'],dir:'edge',zoom:1.6},shot:false},
 '驱动轮套 O 型圈':{parts:[['p_wheel',1],['oring',1],['p_flange',1],['epoxy',1]],figx:['oring'],v:{solo:['地图盘驱动轮'],dir:'edge',zoom:1.4},shot:false},
 '给 Feather 和功放焊排针':{parts:[['feather',1],['amp',1],['hdrM',1,'Feather 自带 16P + 12P；功放自带 7P'],['perf',1,'只当夹具']],figx:['headers'],v:{solo:['Adafruit','MAX98357A'],dir:'backn'},shot:false},
 '霍尔传感器接线':{parts:[['hall',2],['wire3',2,'40 cm + 30 cm'],['led',1],['resistor',1],['dupont',1,'剪掉一头'],['uln',1],['shrink',1]],figx:['uln'],v:{solo:['唱臂霍尔','地图盘零点霍尔','ULN2003 驱动板'],fit:['ULN2003 驱动板'],dir:'backn',zoom:1.6},shot:false},
 '先摆位置，不焊':{parts:[['perf',1],['hdrF',3,'16P、12P、7P'],['hdrM',2,'5P、2P'],['term',2],['mtape',1]],v:{solo:['洞洞板'],dir:'backn',zoom:.9},shot:false},
 '焊排母、排针和端子':{v:{solo:['洞洞板'],dir:'backn',zoom:.9},shot:false},
 '焊两根总线':{v:{solo:['洞洞板'],dir:'backn',zoom:.9},shot:false},
 '焊电源线（一根一勾）':{v:{solo:['洞洞板'],dir:'backn',zoom:.9},shot:false},
 '焊信号线（一根一勾）':{v:{solo:['洞洞板'],dir:'backn',zoom:.9},shot:false},
 '焊完检查':{v:{solo:['洞洞板'],dir:'backn',zoom:.9},shot:false},
 '烧录固件':{parts:[['feather',1],['usb',1]],v:{solo:['Adafruit'],dir:'backn'},shot:false},
 '插上模块和外部线':{parts:[['feather',1],['amp',1],['speaker',1],['hall',2],['motor',1],['uln',1],['dupont',7]],v:{solo:['洞洞板','Adafruit','MAX98357A','ULN2003 驱动板','杜邦线'],hl:['Adafruit','MAX98357A','ULN2003 驱动板','杜邦线'],dir:'backn',zoom:.75,ghost:false},
   shot:true,lab:[['Feather（USB-C 朝下）','@Adafruit'],['功放（转 90°）','@MAX98357A'],['ULN2003','@ULN2003'],['洞洞板','@洞洞板']]},
 '功能测试（接电脑）':{parts:[['usb',1],['magnet',1,'拿在手里当“开关”']],v:{solo:['洞洞板','Adafruit','MAX98357A','ULN2003 驱动板'],dir:'backn',zoom:.9},shot:false},
 '换成充电宝':{v:{solo:['洞洞板','Adafruit','MAX98357A','ULN2003 驱动板'],dir:'backn',zoom:.9},shot:false},
 '断电，拆下外部线':{v:{solo:['洞洞板','Adafruit','MAX98357A'],dir:'backn',zoom:.9},shot:false},

 '贴底边防撞粒':{parts:[['bumper',4],['plate',1]],figx:['bumpers'],v:{m:1,hl:['底边防撞粒'],dir:[.25,-1.2,.8],at:[-80,-150,-3,48],zoom:1,szoom:1},
   lab:[['防撞粒（圆头朝下）',[-120,-150,-3.2]],['防撞粒',[40,-150,-3.2]],['底板下边',[-80,-148,0]]]},
 '装 2 个托轮':{parts:[['p_idler',2,'已压好轴承'],['m4x25',2],['m4nyl',2],['m4spring',2],['m4nut',2]],figx:['idlerx'],v:{m:2,hl:['V 槽托轮'],fit:['V 槽托轮 · 左'],dir:[.15,-1,.45],zoom:2.4,szoom:1.15},
   lab:[['V 槽轮（里面压着 624ZZ）',[IDL[0]+9,IDL[1],5]],['M4×25 螺丝头沉在轮里',[IDL[0],IDL[1],7.5]],['尼龙垫圈（轮和底板之间）',[IDL[0]+4,IDL[1],.4]],['背面：弹簧垫圈 + M4 螺母',[IDL[0],IDL[1],-9]],['底板正面',[IDL[0]+16,IDL[1]-6,0]],]},
 '电机装到摆臂上':{parts:[['motor',1],['p_bracket',1],['m3x8',2]],v:{m:3,solo:['28BYJ-48','电机摆臂支架'],hl:['28BYJ-48','电机摆臂支架'],dir:'backn',zoom:1.1},
   lab:[['28BYJ-48（耳朵用 2 颗 M3×8 固定）','@28BYJ-48'],['摆臂支架','@电机摆臂支架']]},
 '摆臂装到底板背面':{parts:[['m3x16',1,'枢轴'],['m3x10',1,'锚点'],['spring',1,'挑一根钩到钩内侧 < 11 mm 的']],figx:['bracketx'],v:{m:3,hl:['电机摆臂支架','拉簧','28BYJ-48'],fit:['电机摆臂支架','拉簧'],dir:'backn',zoom:1.5},
   lab:[['枢轴 M3×16 + 防松螺母',[-61.38,116,-10]],['拉簧',[-25,121,-11]],['锚点 M3×10',[-22.76,115.16,-8]],['电机','@28BYJ-48']]},
 '装驱动轮':{parts:[['p_wheel',1,'已装好 O 型圈和后挡圈']],v:{m:3,hl:['地图盘驱动轮'],fit:['地图盘驱动轮'],dir:[.6,-.3,1],zoom:2.6,szoom:1.5},
   lab:[['驱动轮（压在电机轴上）',[WD[0]+10,WD[1],9]],['O 型圈',[WD[0]-8.7*.342,WD[1]+8.7*.94,5.6]],['长圆孔',[WD[0]+3,WD[1]-6,0]]]},
 '装唱臂塔座和唱臂霍尔':{parts:[['p_tower',1],['m3steel',1],['eltape',1],['hall',1,'焊好 40 cm 线的那个'],['s6_12',3],['hotglue',1]],figx:['tower'],v:{m:4,hl:['唱臂塔座','磁吸定位钢螺母','唱臂霍尔'],fit:['唱臂塔座'],dir:'arm',zoom:1.7,szoom:1.25},
   lab:[['唱臂塔座','@唱臂塔座'],['霍尔（下面压着钢螺母）','@唱臂霍尔'],['限位块（唱臂推到底就停在这）',[135,99,22]]]},
 '装零点霍尔':{parts:[['hall',1,'焊好 30 cm 线的那个'],['hotglue',1]],v:{m:4,hl:['地图盘零点霍尔'],at:[-100,0,0,26],dir:[.3,.2,1],szoom:2.6},
   lab:[['零点霍尔：印字面朝前，和正面齐平',[-100,0,0]]]},

 '装中心螺纹管和后盒':{parts:[['pipe30',1],['lampnut',2,'螺母 A、B'],['p_rear',1],['s6_12',3],['wrench',1]],figx:['pipe'],v:{m:5,hl:['中心螺纹管','后盒'],fit:['后盒'],dir:'rear',zoom:1.05},
   lab:[['螺母 A（底板正面）',[0,0,2]],['中心管 30 mm',[0,0,12]],['螺母 B（后盒里）',[0,0,-11]],['后盒（前壁贴住底板背面）',[42,-42,-30]],['USB 缺口朝下边',[-17.6,-57.4,-38]]]},
 '洞洞板和 ULN2003 装进后盒':{parts:[['perf',1,'焊好、插着 Feather 和功放'],['uln',1],['foam',1],['hotglue',1]],v:{m:6,hl:['洞洞板','Adafruit','MAX98357A','ULN2003 驱动板'],fit:['后盒'],dir:'rear',zoom:1},
   lab:[['洞洞板（套在 4 根定位销上）','@洞洞板'],['Feather（USB-C 朝下）','@Adafruit'],['功放（伸出板边）','@MAX98357A'],['ULN2003（泡棉胶粘在垫块上）','@ULN2003']]},
 '穿扬声器线':{parts:[['wire2',1]],v:{m:6,hl:['线 · 扬声器'],fit:['后盒','中心螺纹管'],dir:'rear',zoom:1},
   lab:[['扬声器线：从管子前端穿进来','@线 · 扬声器'],['拧进功放的喇叭端子','@MAX98357A']]},
 '接电机、霍尔和 USB 线':{parts:[['dupont',7],['usb',1],['mtape',1]],v:{m:7,hl:['线 · 28BYJ','杜邦线','线 · 唱臂霍尔','线 · 零点霍尔','USB-C 线'],hide:['后盖','线 · 唱针灯'],fit:['后盒'],dir:'rear',zoom:1.1},
   lab:[['电机线 → 90° 缺口',[0,58,-8]],['唱臂霍尔线 → 45° 缺口',[41,41,-8]],['零点霍尔线 → 180° 缺口',[-58,0,-8]],['USB-C 线从侧壁朝下的缺口出',[-17.6,-57.4,-38]],['ULN2003','@ULN2003']]},
 '通电复查':{v:{m:7,hl:['地图盘驱动轮','地图盘零点霍尔'],hide:['后盖'],dir:'iso'},shot:false},
 '盖后盖':{parts:[['p_cover',1],['s6_38',3]],v:{m:7,hl:['后盖'],fit:['后盒'],dir:'back',zoom:1},lab:[['后盖（3 颗 #6×3/8″）','@后盖']]},

 '地图盘粘磁铁':{parts:[['disc',1],['magnet',1],['epoxy',1]],figx:['discmag'],v:{m:8,solo:['地图盘','地图盘磁铁'],hl:['地图盘磁铁'],fit:['地图盘'],dir:'backn',zoom:.62,szoom:.72,ghost:false},lab:[['磁铁（贴在雕刻的小圆圈上）','@地图盘磁铁']]},
 '装地图盘':{parts:[['disc',1,'磁铁已粘好']],figx:['disc'],v:{m:8,hl:['地图盘','地图盘磁铁'],fit:['地图盘'],dir:'frontn',zoom:.75},
   lab:[['V 槽托轮（托住下沿）',[IDL[0],IDL[1],6]],['V 槽托轮',[-IDL[0],IDL[1],6]],['驱动轮（压住上沿）',[WD[0],WD[1],8]],['地图盘',[70,10,7]]]},

 '装螺母 C 和前盒底座':{parts:[['lampnut',2,'螺母 C、D'],['p_bbase',1]],figx:['pipe'],v:{m:10,hl:['螺母 C、D','前盒底座'],hide:['前盒罩','扬声器'],fit:['前盒底座'],dir:[.55,-.35,1],zoom:1.1},
   lab:[['螺母 C（在地图盘中孔里）',[0,0,8]],['小鸟底座（立柱朝前）','@前盒底座'],['螺母 D（锁紧）',[0,0,14]]]},
 '装扬声器和网罩':{parts:[['speaker',1],['p_bcap',1],['hotglue',1]],v:{m:10,hl:['扬声器','前盒罩'],fit:['前盒罩 · 小鸟'],dir:[.55,-.35,1],zoom:1.1},
   lab:[['小鸟罩子（压上去，咔 3 声）','@前盒罩 · 小鸟']]},

 '切碳纤维管':{parts:[['carbon',1],['hacksaw',1],['mtape',1],['mask',1]],figx:['carbon'],v:{solo:['唱臂'],dir:'arm'},shot:false},
 '粘唱臂':{parts:[['p_head',1],['p_hub',1],['p_weight',1],['carbon',2,'86.9 + 36.5'],['led',1,'已焊好灯线'],['magnet',1],['epoxy',1]],figx:['armx'],v:{solo:['唱臂','臂磁铁'],dir:'arm'},shot:false},
 '唱臂装到塔座':{parts:[['p_bush',1],['m8nyl',1],['m8bolt',1]],figx:['armstack'],v:{m:11,hl:['唱臂','臂磁铁'],hide:['唱臂托架'],fit:['唱臂塔座'],dir:'arm',zoom:2.2},
   lab:[['M8 法兰螺栓 + 尼龙垫圈',[PV[0],PV[1],40]],['唱臂枢轴套',[PV[0]+10,PV[1]-6,26]],['唱臂塔座','@唱臂塔座']]},
 '装唱臂托架':{parts:[['p_rest',1],['s6_12',1]],v:{m:11,hl:['唱臂托架'],fit:['唱臂托架','唱臂塔座'],dir:'arm',zoom:1.3},lab:[['唱臂托架','@唱臂托架'],['唱臂塔座','@唱臂塔座']]},

 '装两条腿':{parts:[['leg283',2],['lampnut',4],['fender',4],['nylwash',4],['rubcap',2],['wrench',1]],figx:['leg'],v:{m:12,hl:['螺纹管腿'],dir:'back'},
   lab:[['正面：尼龙垫圈 → 大垫圈 → 螺母',[-100,128,4]],['背面：同样一套（镜像）',[100,128,-10]],['283 mm 灯管',[100,128,-150]],['橡胶脚套',[-100,128,-282]]],
   shot2:{v:{m:12,hl:['螺纹管腿'],at:[-100,128,-2,24],dir:'iso',szoom:1.5},lab:[['灯管螺母',[-100,128,4]],['大垫圈',[-100+12,128,1]],['底板',[-100-15,128-10,-3]],['背面螺母',[-100,128,-9]]],cap:'局部放大：一条腿穿过底板的地方'}},
 '摆好':{v:{m:12,dir:'side'},lab:[['防撞粒着地',[0,-150,-3]],['橡胶脚套着地',[100,128,-282]]]},
 '平衡唱臂':{parts:[['m8nut',1,'加进配重球']],v:{m:12,hl:['唱臂'],fit:['唱臂'],dir:'frontn',zoom:1.1},shot:false},
 '检查唱针高度':{figx:['stylus'],v:{m:12,hl:['唱臂'],fit:['唱臂'],dir:'side',zoom:1.2},shot:false},
};
window.DawnGuideX={PART,FIGX,EX};
})();
