/* 黎明鸟鸣唱片机 v3（只有地图盘）· 采购清单、安装指南、图示 */
(function(){

/* ================= 采购清单 =================
   [分组, 零件, 规格, 数量, 来源, 材料, Amazon 搜索词, 安装方式] */
const BOM = [
 ['激光切割件（亚克力）','底板','300 × 300，含全部孔位（见“底板孔位”表）','1','激光切割','1/4" (6.35 mm) 透明浇铸亚克力','clear cast acrylic sheet 1/4 inch 12 x 24','下沿贴防撞粒着地，顶部两侧穿灯管腿，斜放约 44°。12 × 12 英寸（304.8 mm）的板够用，但每边只多约 2.4 mm：切之前先量实际尺寸，外框放在最后切'],
 ['激光切割件（亚克力）','地图盘','Ø240，中孔 Ø30；背面镜像雕刻地图 + R100 磁铁标记圈','1','激光切割','1/8" (3.2 mm) 透明浇铸亚克力','clear cast acrylic sheet 1/8 inch 12 x 12','下沿卡进两个 V 槽托轮，顶部驱动轮压住'],

 ['3D 打印件','后盒','Ø120 × 39.65，前壁 3 mm，侧壁 2 mm，内含 4 根洞洞板定位销（对准 Uno 安装孔）+ 1 块 ULN2003 垫块；前壁 3 个走线缺口，侧壁 1 个 USB 线缺口','1','3D 打印','半透明 PLA（v6.3）','—','螺纹管 + 螺母 B 夹在底板背面，3 颗 #6×1/2" 钣金螺丝防转'],
 ['3D 打印件','后盖','Ø120 × 2，带散热槽','1','3D 打印','半透明 PLA（v6.3）','—','3 颗 #6×3/8" 盘头钣金螺丝拧进后盒边沿的螺丝座'],
 ['3D 打印件','前盒底座','Ø84 × 2.5，中孔 Ø10.8，朝前 3 根螺丝柱（#6 自攻底孔 Ø2.9）','1','3D 打印','PLA / PETG','—','套在螺纹管上，螺母 C、D 夹紧'],
 ['3D 打印件','前盒罩（扬声器网罩）','Ø84 × 19.5，前面网孔 + 3 个沉头孔，内有扬声器定位圈','1','3D 打印','PLA / PETG','—','扬声器热熔胶粘进定位圈；3 颗 #6×3/4" 沉头钣金螺丝从正面拧进底座的螺丝柱'],
 ['3D 打印件','V 槽托轮','Ø20 × 8.2，槽底 Ø16，中间压 624ZZ，顶部沉螺丝头','2','3D 打印','PLA / PETG','—','M4×25 盘头螺丝 + 1 片尼龙垫圈，背面弹簧垫圈 + M4 螺母'],
 ['3D 打印件','驱动槽轮 + 后挡圈（v6.2）','本体：Ø24 前挡边 + O 型圈凸台 + Ø8 长轴套（双切边孔）；后挡圈 Ø24 × 3.3 单独打印。槽宽 3.4，夹住地图盘上沿','各 1','3D 打印','PLA / PETG','—','轴套穿过底板长圆孔压在 28BYJ-48 轴上；O 型圈坐在槽底，后挡圈用 AB 胶粘'],
 ['3D 打印件','电机摆臂支架','48 × 32 × 3，一端枢轴孔，一端挂簧孔','1','3D 打印','PLA / PETG','—','M3×16 枢轴装在底板背面，拉簧拉向中心'],
 ['3D 打印件','唱臂塔座','v6.1：底座 Ø36 → 锥 → 顶部 Ø27，高 20；旁边带限位块（唱臂推到底 = 播放位置）。中间 Ø8.4 螺栓孔，底面六角槽卡 1 颗 M8 螺母；顶面霍尔六角槽（下面埋 M3 钢螺母做磁吸定位）+ 旁边的引脚槽 + Ø3 竖孔 + 底面走线槽；底座外侧 Ø5 缺口走唱针灯的线（不用轴承）','1','3D 打印','PLA / PETG','—','3 颗 #6×1/2" 盘头钣金螺丝从底板背面拧进来'],
 ['3D 打印件','唱臂轴套（代替 608ZZ）','法兰 Ø20 × 1.6 + 套筒 Ø11 × 10.2，内孔 Ø8.4','1','3D 打印','PLA / PETG','—','套在 M8 螺栓上，被螺栓压死在塔座顶面；唱臂枢轴套在它外面转'],
 ['3D 打印件','唱臂枢轴套 / 唱头 / 配重球','v6 枢轴套 Ø27 × 10 + 两侧 Ø10 管套（内孔 Ø11.2；磁铁坑在侧边；前管套里有灯线腔和出线孔）；唱头 21.6 × 12 × 10（v6.4 圆角方形 + 管口圆台；枢轴套顶棱和管套外端倒圆角），唱针一起打印（圆锥，根部 Ø4、针尖 Ø1.2），唱针前方 Ø6.1 LED 孔；配重球 Ø30（不变），空腔放 M8 螺母','各 1','3D 打印','PLA / PETG','—','和碳纤维管用 AB 胶粘'],
 ['3D 打印件','唱臂托架','Ø8 立柱 + U 形托槽，高 27','1','3D 打印','PLA / PETG','—','1 颗 #6×1/2" 盘头钣金螺丝从背面固定'],

 ['五金与结构件','全螺纹灯管（腿 + 中心管）','1/8 IP 全螺纹灯管，外径 10.3 mm（已买 14.2" 灯管套件）：2 根各切到 283 mm 当腿，剩下的料头切 30 mm 当中心管','1 套','已有','镀黄铜钢 / 黄铜','1/8 IP threaded lamp pipe','腿穿过底板顶部两侧的 Ø10.8 孔；中心管穿过中心孔，前后盒夹在两头'],
 ['五金与结构件','灯管螺母','1/8 IP 六角螺母','8','已有','黄铜','1/8 IP lamp hex nut brass','中心管 A、B、C、D 各 1；两条腿正反面各 1'],
 ['五金与结构件','腿：大垫圈','M10 大垫圈（内孔 10.5，刚好套 1/8 IP 管）','4','已有','不锈钢','M10 fender washer 30mm OD stainless','贴着亚克力，分散压力'],
 ['五金与结构件','腿：尼龙垫圈','M10 尼龙垫圈（680 件尼龙垫圈套装里的，内孔要 ≥ 10.3）','4','已有','尼龙','—','夹在大垫圈和亚克力之间，防裂防松'],
 ['五金与结构件','腿：橡胶脚套','内径 10 mm 圆形橡胶管帽','2','已有','硅胶','10mm ID rubber end caps round','套在灯管下端，防滑、保护桌面'],
 ['五金与结构件','底边防撞粒','Palmore 透明硅胶防撞粒 Ø8 × 3','4','已有','硅胶','—','贴在底板下沿的端面上（x = ±40、±120），着地防滑'],
 ['五金与结构件','624ZZ 轴承','4 × 13 × 5','2（10 个装）','已有','钢','624ZZ bearing 4x13x5mm','压进 V 槽托轮'],
 ['五金与结构件','O 型圈','内径 14 × 线径 3（外径 20）','1（一包）','已有','丁腈橡胶','nitrile O-ring 14mm ID 3mm cross section','坐在驱动槽轮的槽底（先套 O 型圈，再粘后挡圈）'],
 ['五金与结构件','小拉簧','线径 0.5，外径 5，长 15–20 mm','1（套装）','已有','钢','small extension spring assortment kit','摆臂末端 ↔ 锚点螺丝'],
 ['五金与结构件','M4 螺丝 + 螺母','M4 × 25 盘头螺丝 ×2，M4 螺母 ×2，M4 弹簧垫圈 ×2，M4 尼龙垫圈 ×2','套装','已有','不锈钢','—','托轮轴'],
 ['五金与结构件','钣金自攻螺丝（McMaster 90970A350 套装）','#6 × 3/8" 盘头 ×3（后盖）、#6 × 1/2" 盘头 ×7（后盒防转 3、塔座 3、托架 1）、#6 × 3/4" 沉头 ×3（前盒罩）','套装','已有','不锈钢','—','英制 #6 外径约 3.5 mm：打印件里是 Ø2.9 底孔，底板和后盖上是 Ø3.8 过孔，不用热熔螺母'],
 ['五金与结构件','M3 机械螺丝 + 螺母','M3 × 8 ×2（28BYJ-48 耳朵）、M3 × 16 + 防松螺母（摆臂枢轴）、M3 × 10 + 螺母（弹簧锚点）','套装','已有','不锈钢','—','只有电机摆臂这一处还用 M3'],
 ['五金与结构件','唱臂管','碳纤维管 Ø6 / Ø4，长 ≥ 150 mm（v6 切成 86.9 mm + 36.5 mm 两段；已经切了 97 mm 的再锯掉 10 mm）','1','已有','碳纤维','carbon fiber tube 6mm OD 4mm ID 500mm','两端插打印件，AB 胶'],
 ['五金与结构件','唱臂枢轴','M8-40 法兰螺栓 ×1 + M8 螺母（1 颗卡在塔座底部，另几颗放进配重球）+ M8 尼龙垫圈（内径 8 × 外径 25）×1','1 套','已有','钢 / 尼龙','—','螺栓从上往下：尼龙垫圈 → 轴套 → 塔座 → 底部螺母，末端伸进底板 Ø9 孔'],
 ['五金与结构件','M3 碳钢螺母（磁吸定位，v6.1）','M3 普通六角螺母，对边 5.5、厚 2.4，必须是能被磁铁吸住的碳钢（镀锌 / 发黑），不锈钢的不行','1（一包）','先试已有','碳钢','M3 hex nut zinc plated carbon steel','埋在塔座霍尔正下方。先拿磁铁试一下手上的 M3 螺母，吸得住就不用买'],
 ['五金与结构件','钕磁铁','Ø6 × 2','3（一包）','已有','N52','neodymium disc magnets 6mm x 2mm','唱臂枢轴套底面 1、地图盘背面 1、备用 1'],

 ['电机','28BYJ-48 + ULN2003 套装','5 V 版本（电机 + 驱动板一套）','1 套（买了 3 套，2 套备用）','已有','—','28BYJ-48 stepper motor ULN2003 driver 5V','电机用 M3×8 装在摆臂上驱动地图盘；驱动板粘在后盒前壁的垫块上'],

 ['电子板卡与元件','主控 Adafruit ESP32 Feather V2','你手上已有（P5400）；自带的两条排针要先焊到 Feather 上','1','已有','—','Adafruit ESP32 Feather V2 (5400)','插在洞洞板的排母上，USB-C 朝下'],
 ['电子板卡与元件','功放 MAX98357A','I²S，3 W；自带排针和喇叭端子','1','已有','—','Adafruit MAX98357A I2S amplifier breakout','插在洞洞板排母上'],
 ['电子板卡与元件','扬声器','Ø40 mm，4 Ω，3 W','1（2 个装）','已有','—','40mm speaker 4 ohm 3W','卡在前盒网罩后'],
 ['电子板卡与元件','霍尔传感器 A3144','TO-92S，5 V','2（20 个装）','已有','—','A3144 hall effect sensor','唱臂开关 + 地图零点'],
 ['电子板卡与元件','唱针灯 LED（v6）','5 mm 草帽型白光 0.5 W（顶部平、发光角约 120°，带 Ø5.8 法兰，额定 150 mA）；这里只跑约 80 mA，不烫','1（一包）','购买','—','5mm straw hat white LED 0.5W','圆头朝下压进唱头的 LED 孔，点一点 AB 胶或热熔胶'],
 ['电子板卡与元件','限流电阻 10 Ω（v6）','1/4 W 直插（有电阻套装就不用买）','1','购买','—','10 ohm resistor 1/4 watt','焊在 ULN2003 芯片第 12 脚（OUT5）和唱针灯黑线之间，套热缩管'],
 ['电子板卡与元件','洞洞板','Arduino Uno 原型扩展板（ELECTRONICS SALON，约 53 × 69 mm，20 × 26 孔，4 个 Ø3.2 安装孔）','1','已有','—','—','套在后盒的 4 根定位销上，销头点热熔胶'],
 ['电子板卡与元件','排母','2.54 mm 直插：16P、12P（Feather）、7P（功放）','若干','已有','—','2.54mm female header strip','模块插在上面，坏了可以拔下换'],
 ['电子板卡与元件','排针','2.54 mm：5P + 2P（接 ULN2003 杜邦线；5P 的第 5 针是 v6 唱针灯 IN5）','若干','已有','—','2.54mm male header pins','焊在洞洞板上'],
 ['电子板卡与元件','接线端子','2.54 mm 间距（和洞洞板孔距一样），3P ×2','套装','已有','—','2.54mm pitch PCB screw terminal block 3 pin','两个霍尔的线拧进去，不用压接'],
 ['电子板卡与元件','充电宝','5 V 输出 ≥ 2 A，10 000 mAh 左右；最好有“小电流 / 低功率模式”','1','已有','—','10000mAh power bank USB C low current mode','放在桌上机器后面，USB 线接 Feather'],
 ['电子板卡与元件','USB-C 线','能传数据的，1–1.5 m（充电宝是 USB-A 口就用 A→C）','1','已有','—','USB C data cable 1.5m','烧录固件 + 日常供电共用'],

 ['线材与耗材','杜邦线','母对母 20 cm','1 包','购买','—','female to female dupont jumper wires 20cm','ULN2003 ↔ 洞洞板（7 根；剪 1 根的一头焊到 ULN 芯片 IN5）'],
 ['线材与耗材','硅胶线','22 AWG（喇叭、总线）+ 26 AWG（霍尔、唱针灯、板上跳线）','各 1 套','购买','—','22 AWG silicone wire kit','—'],
 ['线材与耗材','热缩管','套装','1','购买','—','heat shrink tubing kit','包霍尔脚和焊点'],
 ['线材与耗材','双面泡棉胶','3M 类，厚 1 mm','1 卷','购买','—','double sided foam mounting tape','ULN2003 下面贴两层，粘在后盒垫块上'],
 ['线材与耗材','打印耗材','PLA 或 PETG，1.75 mm（PLA 就够用）','1 卷','已有','PLA / PETG','—','PLA 别放在晒太阳的窗台或车里（约 55 °C 会变软）'],
 ['线材与耗材','AB 胶','5 分钟环氧，M6 小支就够','1','已有','—','5 minute epoxy','磁铁、唱臂'],
 ['线材与耗材','热熔胶枪','小号','1','购买','—','mini hot glue gun','霍尔、扬声器'],

 ['工具（没有才买）','恒温烙铁套装','带支架和海绵','1','工具','—','soldering iron kit temperature control',''],
 ['工具（没有才买）','焊锡','63/37 含松香，0.8 mm','1','工具','—','63/37 rosin core solder 0.8mm',''],
 ['工具（没有才买）','万用表','带通断蜂鸣档','1','工具','—','digital multimeter',''],
 ['工具（没有才买）','剥线钳','','1','工具','—','wire stripper',''],
 ['工具（没有才买）','内六角扳手','公制 1.5–6 mm','1','工具','—','metric hex key set',''],
 ['工具（没有才买）','精密螺丝刀','','1','工具','—','precision screwdriver set',''],
 ['工具（没有才买）','焊接第三只手','','1','工具','—','helping hands soldering station',''],
 ['工具（没有才买）','小活动扳手','拧灯管螺母','1','工具','—','small adjustable wrench 6 inch',''],
 ['工具（没有才买）','细齿锯','切碳纤维管、切灯管（钢管换上金属锯条）','1','工具','—','mini hacksaw with metal blades',''],
];

/* ================= 洞洞板：引脚坐标（元件面俯视 = 从后盖往里看，mm，板中心为原点） =================
   Arduino Uno 原型扩展板竖放（20 × 26 孔；用到的孔位 x、y 都是 1.27 的奇数倍，和以前的 5×7 布局完全一样）。底板坐标 = (−16.34 − x, y)。
   Feather V2 竖放、USB-C 朝下：两排排针相距 0.8" = 20.32 mm；从元件面看 16P（RST…）在右，12P（BAT…）在左。 */
const PIN = {};
const FX=1.27, FY=7.62, FL=FX+10.16, FR=FX-10.16;   // FL = 16P 列 11.43，FR = 12P 列 −8.89
['RST','3V','NC','GND','A0','A1','A2','A3','A4','A5','SCK','MO','MI','RX','TX','37'].forEach((n,i)=>PIN['F.'+n]=[FL, FY-19.05+i*2.54]);
['BAT','EN','USB','13','12','27','33','15','32','14','SCL','SDA'].forEach((n,i)=>PIN['F.'+n]=[FR, FY-19.05+(i+4)*2.54]);
const MXC=-13.97; ['LRC','BCLK','DIN','GAIN','SD','GND','VIN'].forEach((n,i)=>PIN['M.'+n]=[MXC, 16.51-i*2.54]);   // 功放转 90°，7P 竖放
['IN1','IN2','IN3','IN4','IN5'].forEach((n,i)=>PIN['U.'+n]=[16.51, 24.13-i*2.54]);   // v6：多一针 IN5（唱针灯）
Object.assign(PIN,{'U.+':[19.05,-19.05],'U.-':[21.59,-19.05]});
[['AO',11.43],['AV',8.89],['AG',6.35],['HO',1.27],['HV',-1.27],['HG',-3.81]].forEach(([n,y])=>PIN['K.'+n]=[21.59,y]);
const BUS={'5V':-24.13,GND:-26.67}, BUSX={'5V':[-13.97,19.05],GND:[-16.51,21.59]};

/* 连线：[编号, 起点, 终点, 颜色, 说明, 类型, 拐点] —— 每一根就是安装指南里的一个勾 */
const CONN = [
 ['P1','F.USB','5V','w5','Feather 的 USB 脚 → 往右一列 → 往下到 5V 总线（充电宝的 5 V 从这里分给其他模块）','',[[-6.35,3.81]]],
 ['P2','F.GND','GND','wg','Feather 的 GND 脚 → 往左一列 → 往下到 GND 总线（跨过 5V 总线，用带皮线）','',[[8.89,-3.81]]],
 ['P3','M.VIN','5V','w5','功放 VIN 直接往下 → 5V 总线左端；功放 GND → 往左一列 → 往下到 GND 总线'],
 ['P3','M.GND','GND','wg','','',[[-16.51,3.81]]],
 ['P4','U.+','5V','w5','ULN 2P 排针“+” → 5V 总线右端；“−” → GND 总线右端'],
 ['P4','U.-','GND','wg',''],
 ['P5','K.AV','5V','w5','两个霍尔端子的 VCC → 竖线 → 5V 总线','',[[16.51,8.89]]],
 ['P5','K.HV','5V','w5','','',[[16.51,-1.27]]],
 ['P6','K.AG','GND','wg','两个霍尔端子的 GND → 竖线 → GND 总线（跨过 5V 总线，用带皮线）','',[[13.97,6.35]]],
 ['P6','K.HG','GND','wg','','',[[13.97,-3.81]]],
 ['S1','F.A5','K.AO','sig','Feather A5 → 唱臂端子 OUT（水平直连）'],
 ['S2','F.A1','K.HO','sig','Feather A1 → 零点端子 OUT（水平直连，跨过两根竖线）'],
 ['S3','F.TX','U.IN1','sig','Feather TX → ULN 排针 IN1'],
 ['S4','F.RX','U.IN2','sig','Feather RX → ULN 排针 IN2'],
 ['S5','F.MI','U.IN3','sig','Feather MI → ULN 排针 IN3'],
 ['S6','F.MO','U.IN4','sig','Feather MO → ULN 排针 IN4'],
 ['S7','F.33','M.BCLK','sig','Feather 33 → 功放 BCLK（水平直连）'],
 ['S8','F.32','M.LRC','sig','Feather 32 → 往左一列 → 往下一格 → 功放 LRC','',[[-11.43,19.05],[-11.43,16.51]]],
 ['S9','F.27','M.DIN','sig','Feather 27 → 功放 DIN（水平直连）'],
 ['S10','F.SCK','U.IN5','sig','Feather SCK（GPIO5）→ ULN 排针 IN5（唱针灯，水平直连）'],
];
function connPts(c){ const [,a,b,,,,via]=c; const A=PIN[a]; const pts=[A,...(via||[])]; const L=pts[pts.length-1];
  if(BUS[b]!==undefined) pts.push([L[0],BUS[b]]); else { const B=PIN[b]; if(!via&&L[1]!==B[1]) pts.push([B[0],L[1]]); pts.push(B); }
  return pts; }

function perfSVG(){
  const S=5.4, ox=26, oy=18, X=x=>ox+(x+34)*S, Y=y=>oy+(35-y)*S;
  let s=`<svg viewBox="0 0 ${Math.round(X(30)+60)} ${Math.round(Y(-37)+26)}" class="fig perf" role="img" aria-label="Arduino Uno 原型扩展板布局与连线（从元件面看）">`;
  /* Uno 原型扩展板（ELECTRONICS SALON）：孔 (c 0–19, r 0–25)，px = 1.27(2c−17)，py = 1.27(23−2r)；带字的凸出一端朝下 */
  const OL=[[-24.13,31.75],[29.21,31.75],[29.21,-32.84],[25.15,-32.84],[25.15,-35.5],[23.8,-36.83],[-7.0,-36.83],[-8.38,-35.5],[-8.38,-32.84],[-24.13,-32.84]];
  s+=`<polygon points="${OL.map(([x,y])=>X(x).toFixed(1)+','+Y(y).toFixed(1)).join(' ')}" class="f-board"/>`;
  const hx=c=>1.27*(2*c-17), hy=r=>1.27*(23-2*r);
  const noHole=(c,r)=>(c===0&&r>=5)||(c===1&&r>=6)||(c===18&&r>=10)||(c===19&&(r===4||r===5||r>=10))||(r===25&&(c<5||c>16||c===6));
  for(let c=0;c<20;c++) for(let r=0;r<26;r++) if(!noHole(c,r)) s+=`<circle cx="${X(hx(c)).toFixed(1)}" cy="${Y(hy(r)).toFixed(1)}" r=".9" class="f-hole"/>`;
  const pad=(px,py,tx,ty)=>`<path d="M${X(px).toFixed(1)} ${Y(py).toFixed(1)} L${X(tx).toFixed(1)} ${Y(ty).toFixed(1)}" class="f-trc"/><circle cx="${X(px).toFixed(1)}" cy="${Y(py).toFixed(1)}" r="5.5" class="f-pad"/>`;
  for(let k=0;k<10;k++) s+=pad(hx(0),hy(6.4+k),hx(2),hy(7+k));      // 左侧上排排针焊盘（斜线连到第 3 列）
  for(let r=17;r<25;r++) s+=pad(hx(0),hy(r),hx(2),hy(r));            // 左侧下排
  for(const r of [10,11,12,13,14,15,16,17,19,20,21,22,23,24]) s+=pad(hx(19),hy(r),hx(17),hy(r));   // 右侧电源 / 模拟排针焊盘 → 倒数第 3 列
  [[0,5],[19,4.5],[6,25],[17,25]].forEach(([c,r])=>s+=`<circle cx="${X(hx(c))}" cy="${Y(hy(r))}" r="${3.5*S}" class="f-mnt"/><circle cx="${X(hx(c))}" cy="${Y(hy(r))}" r="${1.6*S}" class="f-bg" style="stroke:var(--muted)"/>`);
  s+=`<text x="${X(8.4)}" y="${Y(-36.83)+14}" class="f-ms" text-anchor="middle">↓ 印 ELECTRONICS SALON 的凸出一端朝下</text>`;
  const mod=(cx,cy,w,h,label,sub,cls='f-mod')=>`<rect x="${X(cx-w/2)}" y="${Y(cy+h/2)}" width="${w*S}" height="${h*S}" rx="3" class="${cls}"/>${label?`<text x="${X(cx)}" y="${Y(cy)-2}" class="f-ml" text-anchor="middle">${label}</text>`:''}${sub?`<text x="${X(cx)}" y="${Y(cy)+11}" class="f-ms" text-anchor="middle">${sub}</text>`:''}`;
  s+=`<rect x="${X(FX-4.5)}" y="${Y(FY-25.5)}" width="${9*S}" height="${(35+FY-25.5)*S}" class="f-keep"/><text x="${X(FX)}" y="${Y(-33)}" class="f-ms" text-anchor="middle">USB 线</text>`;
  s+=mod(FX,8.27,22.86,52.3,'','')+`<text x="${X(FX)}" y="${Y(31)}" class="f-ml" text-anchor="middle">Feather V2</text><text x="${X(FX)}" y="${Y(-14.6)}" class="f-ms" text-anchor="middle">USB-C ↓</text>`;
  s+=mod(-22.27,8.89,19.4,17.8,'','')+`<text x="${X(-23)}" y="${Y(19.6)}" class="f-ml" text-anchor="middle">MAX98357A</text><text x="${X(-23)}" y="${Y(-1.2)+14}" class="f-ms" text-anchor="middle">← 伸出板边 · 喇叭端子</text>`;
  s+=mod(21.6,8.89,6.5,7.6,'','','f-term')+mod(21.6,-1.27,6.5,7.6,'','','f-term');
  s+=`<text x="${X(21.6)}" y="${Y(12.7)-4}" class="f-ms" text-anchor="middle">唱臂</text><text x="${X(21.6)}" y="${Y(-5.1)+12}" class="f-ms" text-anchor="middle">零点</text>`;
  s+=mod(16.51,19.05,2.5,12.7,'','','f-hdr')+mod(20.32,-19.05,5.1,2.5,'','','f-hdr');
  s+=`<line x1="${X(BUSX.GND[0])}" y1="${Y(BUS.GND)}" x2="${X(BUSX.GND[1])}" y2="${Y(BUS.GND)}" class="f-bus wg"/><line x1="${X(BUSX['5V'][0])}" y1="${Y(BUS['5V'])}" x2="${X(BUSX['5V'][1])}" y2="${Y(BUS['5V'])}" class="f-bus w5"/>`;
  s+=`<text x="${X(-25.5)}" y="${Y(BUS['5V'])+4}" class="f-ms" text-anchor="end">5V</text><text x="${X(-25.5)}" y="${Y(BUS.GND)+6}" class="f-ms" text-anchor="end">GND</text>`;
  CONN.forEach(c=>{ const [id,,,col,txt]=c; const P=connPts(c);
    const d=P.map((p,i)=>`${i?'L':'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ');
    s+=`<g class="f-c" data-c="${id}"><path d="${d}" class="f-w ${col}"/>`;
    if(txt) s+=`<g class="f-badge"><circle cx="${X(P[0][0])}" cy="${Y(P[0][1])}" r="7"/><text x="${X(P[0][0])}" y="${Y(P[0][1])+3}" text-anchor="middle">${id}</text></g>`;
    s+=`</g>`; });
  const lab=(k,txt,dx,dy,anchor='middle')=>{const p=PIN[k]; return `<text x="${X(p[0])+dx}" y="${Y(p[1])+dy}" class="f-pin" text-anchor="${anchor}">${txt}</text>`;};
  ['RST','3V','NC','GND','A0','A1','A2','A3','A4','A5','SCK','MO','MI','RX','TX','37'].forEach(n=>s+=lab('F.'+n,n,-9,3,'end'));
  ['BAT','EN','USB','13','12','27','33','15','32','14','SCL','SDA'].forEach(n=>s+=lab('F.'+n,n,9,3,'start'));
  ['LRC','BCLK','DIN','GAIN','SD','GND','VIN'].forEach(n=>s+=lab('M.'+n,n,-7,3,'end'));
  ['IN1','IN2','IN3','IN4','IN5'].forEach((n,i)=>s+=lab('U.'+n,String(i+1),8,3,'start'));
  s+=`<text x="${X(16.51)}" y="${Y(25.4)-6}" class="f-ms" text-anchor="middle">ULN IN（5 = 唱针灯）</text>`;
  s+=lab('U.+','+',0,16)+lab('U.-','−',0,16)+`<text x="${X(20.32)}" y="${Y(-19.05)-9}" class="f-ms" text-anchor="middle">ULN 电源</text>`;
  [['AO','OUT'],['AV','VCC'],['AG','GND'],['HO','OUT'],['HV','VCC'],['HG','GND']].forEach(([k,t])=>s+=`<text x="${X(30)+6}" y="${Y(PIN['K.'+k][1])+3}" class="f-pin">${t}</text>`);
  return s+'</svg>';
}

/* ================= 小图示 ================= */
const FIG = {
 hall:`<svg viewBox="0 0 260 170" class="fig" role="img" aria-label="A3144 引脚"><rect x="80" y="20" width="100" height="62" rx="6" class="f-mod"/><text x="130" y="48" text-anchor="middle" class="f-ml">3144</text><text x="130" y="68" text-anchor="middle" class="f-ms">印字面朝你</text>
  <line x1="100" y1="82" x2="100" y2="140" class="f-w w5"/><line x1="130" y1="82" x2="130" y2="140" class="f-w wg"/><line x1="160" y1="82" x2="160" y2="140" class="f-w sig"/>
  <text x="100" y="158" text-anchor="middle" class="f-pin">VCC</text><text x="130" y="158" text-anchor="middle" class="f-pin">GND</text><text x="160" y="158" text-anchor="middle" class="f-pin">OUT</text></svg>`,
 idler:`<svg viewBox="0 0 440 210" class="fig" role="img" aria-label="托轮剖面"><rect x="20" y="140" width="300" height="18" class="f-acr"/><text x="324" y="153" class="f-ms">底板</text>
  <rect x="160" y="40" width="8" height="132" class="f-steel"/><rect x="150" y="30" width="28" height="10" rx="3" class="f-steel"/><rect x="150" y="158" width="28" height="12" class="f-steel"/>
  <rect x="146" y="126" width="36" height="14" class="f-nyl"/><text x="190" y="137" class="f-ms">垫圈 / 隔柱</text>
  <path d="M136 56 L192 56 L192 66 L172 90 L192 114 L192 124 L136 124 L136 114 L156 90 L136 66 Z" class="f-pla"/>
  <rect x="40" y="86" width="132" height="8" class="f-acr2"/><text x="40" y="80" class="f-ms">地图盘边缘卡进 V 槽</text>
  <text x="196" y="40" class="f-ms">M4×25 盘头螺丝（头沉在轮里）</text><text x="196" y="96" class="f-ms">V 槽轮 + 624ZZ</text><text x="186" y="182" class="f-ms">背面：弹簧垫圈 + M4 螺母</text></svg>`,
 bracket:`<svg viewBox="0 0 340 200" class="fig" role="img" aria-label="摆臂与拉簧（背面看）"><path d="M20 30 A 300 300 0 0 1 320 30" class="f-acc" stroke-dasharray="5 5"/><text x="24" y="22" class="f-ms">地图盘边缘（在底板另一面）</text>
  <rect x="70" y="70" width="190" height="60" rx="6" class="f-pla"/><circle cx="92" cy="100" r="7" class="f-steel"/><text x="70" y="150" class="f-ms">枢轴 M3（略松）</text>
  <rect x="140" y="78" width="46" height="46" class="f-mod"/><circle cx="163" cy="101" r="6" class="f-steel"/><text x="163" y="70" text-anchor="middle" class="f-ms">电机</text>
  <path d="M240 130 l6 8 l-12 8 l12 8 l-12 8 l12 8 l-6 8" class="f-w w12" fill="none"/><circle cx="240" cy="182" r="5" class="f-steel"/><text x="252" y="186" class="f-ms">锚点螺丝</text>
  <path d="M163 60 L163 40" class="f-acc" marker-end="url(#ar)"/><text x="172" y="48" class="f-ms">弹簧把轮子拉向地图盘</text>
  <defs><marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="f-arrow"/></marker></defs></svg>`,
 pipe:`<svg viewBox="0 0 560 190" class="fig" role="img" aria-label="中心螺纹管剖面"><rect x="64" y="88" width="300" height="14" rx="2" class="f-brass"/>
  <rect x="20" y="30" width="10" height="130" class="f-pla"/><text x="8" y="176" class="f-ms">后盖</text>
  <rect x="96" y="30" width="10" height="130" class="f-pla"/><text x="80" y="22" class="f-ms">后盒前壁</text>
  <rect x="106" y="20" width="22" height="150" class="f-acr"/><text x="104" y="186" class="f-ms">底板</text>
  <rect x="152" y="40" width="10" height="44" class="f-acr2"/><rect x="152" y="106" width="10" height="44" class="f-acr2"/><text x="136" y="36" class="f-ms">地图盘</text>
  <rect x="186" y="50" width="8" height="90" class="f-pla"/><text x="176" y="160" class="f-ms">前盒底座</text>
  <rect x="300" y="30" width="8" height="130" class="f-pla"/><rect x="194" y="30" width="114" height="8" class="f-pla"/><rect x="194" y="152" width="114" height="8" class="f-pla"/><text x="236" y="176" class="f-ms">前盒罩 + 扬声器</text>
  <rect x="270" y="72" width="22" height="46" rx="3" class="f-nut"/><text x="246" y="66" class="f-ms">扬声器磁铁</text>
  ${[[84,'B'],[128,'A'],[175,'C'],[194,'D']].map(([x,l])=>`<rect x="${x}" y="78" width="11" height="34" class="f-nut"/><text x="${x+5}" y="72" text-anchor="middle" class="f-ml">${l}</text>`).join('')}
  <line x1="60" y1="95" x2="262" y2="95" class="f-w w12" stroke-dasharray="4 3"/><text x="380" y="99" class="f-ms">管子 30 mm，扬声器线从里面穿过</text></svg>`,
 disc:`<svg viewBox="0 0 320 250" class="fig" role="img" aria-label="装地图盘"><circle cx="160" cy="130" r="95" class="f-acr2"/><circle cx="160" cy="130" r="10" class="f-bg"/>
  <circle cx="80" cy="190" r="10" class="f-pla"/><circle cx="240" cy="190" r="10" class="f-pla"/><text x="18" y="226" class="f-ms">① 下沿放进两个 V 槽托轮</text>
  <circle cx="160" cy="24" r="10" class="f-rub"/><path d="M160 12 L160 -4" class="f-acc" marker-end="url(#ar2)"/><text x="178" y="18" class="f-ms">② 先把驱动轮往外拨</text><text x="178" y="36" class="f-ms">③ 上沿对进槽里，松手</text>
  <defs><marker id="ar2" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 L10 5 L0 10 z" class="f-arrow"/></marker></defs></svg>`,
 balance:`<svg viewBox="0 0 360 160" class="fig" role="img" aria-label="唱臂平衡"><line x1="60" y1="70" x2="320" y2="70" class="f-arm"/><circle cx="110" cy="70" r="10" class="f-steel"/><text x="96" y="104" class="f-ms">枢轴</text>
  <circle cx="60" cy="70" r="22" class="f-pla"/><rect x="50" y="62" width="8" height="16" class="f-nut"/><rect x="61" y="62" width="8" height="16" class="f-nut"/><text x="20" y="120" class="f-ms">配重球里加 / 减 M8 螺母</text>
  <rect x="306" y="60" width="22" height="20" class="f-pla"/><text x="250" y="52" class="f-ms">唱头</text>
  <text x="180" y="146" class="f-ms">目标：松手后停在任何位置都不动</text></svg>`,
 leg:`<svg viewBox="0 0 340 170" class="fig" role="img" aria-label="腿的固定方式"><rect x="20" y="60" width="300" height="18" class="f-acr"/><text x="20" y="54" class="f-ms">底板（正面朝上）</text>
  <rect x="162" y="22" width="16" height="146" class="f-brass"/>
  <rect x="152" y="38" width="36" height="10" class="f-brass"/><rect x="132" y="48" width="76" height="6" class="f-steel"/><rect x="132" y="54" width="76" height="6" class="f-nyl"/>
  <rect x="132" y="78" width="76" height="6" class="f-nyl"/><rect x="132" y="84" width="76" height="6" class="f-steel"/><rect x="152" y="90" width="36" height="10" class="f-brass"/>
  <text x="214" y="30" class="f-ms">灯管螺母</text><text x="214" y="56" class="f-ms">大垫圈 + 尼龙垫圈</text><text x="214" y="96" class="f-ms">同样一套，镜像</text><text x="214" y="150" class="f-ms">1/8 IP 灯管（283 mm）</text></svg>`,
 force:`<svg viewBox="0 0 640 260" class="fig" role="img" aria-label="45° 斜放受力">
  <line x1="20" y1="230" x2="300" y2="230" class="f-ground"/><line x1="60" y1="230" x2="210" y2="80" class="f-plate"/><line x1="210" y1="80" x2="290" y2="160" class="f-arm"/><line x1="290" y1="160" x2="290" y2="230" class="f-arm" stroke-dasharray="3 3" opacity=".0"/>
  <text x="28" y="250" class="f-ms">桌面</text><text x="150" y="70" class="f-ms">底板 ≈44°</text><text x="250" y="110" class="f-ms">螺纹管腿</text>
  <circle cx="135" cy="155" r="5" class="f-dot"/><line x1="135" y1="155" x2="135" y2="215" class="f-vec"/><text x="142" y="212" class="f-ms">重力</text>
  <line x1="135" y1="155" x2="105" y2="185" class="f-vec2"/><text x="56" y="182" class="f-ms">沿板面 0.7</text>
  <line x1="135" y1="155" x2="165" y2="185" class="f-vec2"/><text x="170" y="196" class="f-ms">压向底板 0.7</text>
  <circle cx="480" cy="128" r="96" class="f-acr2"/><circle cx="480" cy="128" r="30" class="f-pla"/>
  <circle cx="415" cy="200" r="10" class="f-pla"/><circle cx="545" cy="200" r="10" class="f-pla"/><circle cx="470" cy="22" r="10" class="f-rub"/>
  <line x1="480" y1="128" x2="480" y2="186" class="f-vec"/><text x="372" y="236" class="f-ms">两个 V 槽托轮在下方托住</text><text x="490" y="16" class="f-ms">驱动轮在顶部，弹簧压住</text>
  <text x="372" y="254" class="f-ms">正面看：地图盘被三点卡住</text></svg>`
};

/* ================= 安装步骤 =================
   每步：id, 阶段, 标题, 时间, 模型步骤, 视角, 需要, 勾选项, 提示, 警告, 图 */
const PH = ['准备与采购','预处理零件','焊接前的准备','焊洞洞板','桌面通电测试','底板机械','后盒与走线','装地图盘','前盒与扬声器','唱臂','装腿与摆放','平衡与校准','训练鸟叫模型'];
const conn = id => { const c=CONN.find(x=>x[0]===id&&x[4]); return `<b class="cid" data-c="${id}">${id}</b> ${c[4]}`; };
const STEPS = [
 {ph:0,t:'下单与外发加工',min:20,m:12,cam:'iso',need:'下面的采购清单',items:['按清单下单“购买”类零件；标着“已有”的不用买','激光切割只有 2 件：底板用已买的 1/4" 12×12 板，地图盘用已买的 1/8" 透明浇铸板；把“加工文件”里的 2 个 DXF 带去 Jacobs Hall 的激光切割机切','提醒切割方：地图盘的雕刻在背面，文件已经水平镜像好了','14 个 STL 自己打或发给打印服务：PLA 或 PETG，填充 30%，外壁 3 圈（螺丝孔附近更结实）（托轮打 2 个，其余各 1 个）'],tip:'等货的时候可以先装 Arduino IDE，第 5 阶段要用。'},
 {ph:0,t:'到货清点',min:30,m:12,cam:'iso',items:['螺丝按尺寸分进小盒并贴标签：#6 钣金（3/8"、1/2"、3/4"）/ M3 / M4 / M8','电子元件单独放一个盒子','对照采购清单逐行核对（少了先补单，别急着开工）','确认 28BYJ-48 标签上写着 5V'],tip:'每次只做一个步骤，勾完可以休息。进度保存在这个浏览器里，关掉页面也不会丢。'},
 {ph:0,t:'布置工作台',min:10,m:12,cam:'iso',items:['铺一块切割垫或厚纸板','烙铁支架放在远离亚克力和打印件的一侧','打开窗户通风（焊锡烟）','准备一个“用完了”的空盒，用完的零件包装扔进去，桌面保持清爽']},

 {ph:1,t:'检查亚克力件',min:10,m:1,cam:'front',items:['保护膜先别撕，最后装地图盘时再撕','数一下底板上的孔：中心孔 1、腿孔 2、托轮孔 2、长圆孔 1、霍尔方孔 1、若干 M3 小孔','分清底板的“下边”：离两个腿孔最远的那条边','地图盘中孔 Ø30；从正面看，地图是正的']},
 {ph:1,t:'切灯管（3 段）',min:20,m:1,cam:'iso',items:['看图 ①：在 36" 灯管上量出 283 mm、283 mm、30 mm 三段，每个分界缠一圈纸胶带（剩下约 30 cm 留着备用）','看图 ②：在第一条胶带旁边约 1 cm 拧上一颗灯管螺母（黄铜六角，见上面零件卡）。它只是当“修螺纹”的工具，放在胶带哪一侧都行，用手拧到不晃就停','贴着胶带用钢锯慢慢锯断，锯口用锉刀或砂纸去毛刺','看图 ③：把螺母朝切口方向一直拧，直到从切口那头掉出来：切口处被锯坏的螺纹就顺便修好了（拧不动 → 再锉一下毛刺）','另外两刀照做。两段 283 mm 长度差不超过 1 mm（否则整机会歪）；30 mm 那段是中心管'],warn:'戴手套；钢管切口很锋利。'},
 {ph:1,t:'预攻自攻螺丝孔',min:15,m:5,cam:'rear',need:'#6 钣金螺丝、十字螺丝刀',items:['所有打印件的螺丝孔都是 Ø2.9 底孔，配 McMaster 套装里的 #6 钣金螺丝，不用热熔螺母','后盒前壁：3 个（防转，#6×1/2"）','后盒边沿：3 个（后盖，#6×3/8"）','后盒里的 4 根洞洞板定位销不用螺丝，先不用管','前盒（v7 小鸟）不用螺丝，跳过：底座的定位销和弹片是直接卡进罩子的','唱臂塔座底部：3 个（#6×1/2"）','唱臂托架底部：1 个（#6×1/2"）','每个孔先用一颗螺丝慢慢拧到底再退出来，攻出螺纹；正式装的时候就很好拧'],warn:'别拧太紧：拧到螺丝头贴住就停。PLA 比较脆，拧得太猛螺丝柱会裂；螺纹拧滑了就换 #8 螺丝。'},
 {ph:1,t:'托轮压轴承，塔座放螺母',min:10,m:2,cam:'edge',items:['2 个 624ZZ 分别压进 2 个 V 槽轮（放在桌面上用掌心慢慢压，或用台钳）','用手指拨一下，都能顺滑转动','1 颗 M8 螺母放进唱臂塔座底面的六角槽，贴一小块纸胶带，免得装的时候掉出来','打印轴套的套筒套进唱臂枢轴套的中孔试一下：能顺滑转、不晃；太紧就用砂纸打磨轴套外圆'],fig:'idler'},
 {ph:1,t:'驱动轮套 O 型圈',min:3,m:3,cam:'motors',items:['v6.2 槽轮：O 型圈套到槽轮本体的凸台上（前挡边后面那一圈），推到贴住前挡边','检查 O 型圈没有扭成麻花','后挡圈从长轴套那头套进去，喇叭口朝 O 型圈，推到顶住凸台台阶；台阶上抹一圈 AB 胶再推，别让胶流到 O 型圈上。等胶固化后转一下：O 型圈在两个挡边中间、能看到一圈完整的槽']},

 {ph:2,t:'给 Feather 和功放焊排针',min:20,m:6,cam:'rear',items:['Feather V2：自带的 16P、12P 两条排针，长脚朝下插进洞洞板（只是用来扶正，先不焊洞洞板），Feather 放上去焊好 28 个脚','功放 MAX98357A：7P 排针同样方法焊好','功放的绿色喇叭端子焊到板上“+ −”两个孔','焊完把它们从洞洞板上拔下来'],tip:'先焊一头一个脚，看看排针直不直，再焊其余的。'},
 {ph:2,t:'霍尔传感器接线',min:20,m:4,cam:'arm',fig:'hall',items:['印字面朝自己、脚朝下：从左到右是 VCC、GND、OUT','唱臂霍尔：焊 40 cm 三芯线（红 VCC、黑 GND、黄 OUT），每个脚套热缩管','零点霍尔：同样焊 30 cm 三芯线（红 VCC、黑 GND、白 OUT）','线的另一端剥 5 mm，拧成一股备用','唱针灯（v6）：LED 长脚（+）焊红线、短脚（−）焊黑线，26 AWG 各 45 cm；焊点套细热缩管，两根并在一起要能穿过 Ø3 的孔','ULN2003 板（v6）：从正面认脚，芯片缺口朝左，下边一排从左数第 5 个是第 5 脚（IN5），它正对面（上边一排）是第 12 脚（OUT5）；翻到背面找到这两个焊点（左右是反的）。先用万用表确认第 5 脚和 GND 不通。然后：第 5 脚焊一根剪掉一头的母头杜邦线；第 12 脚焊 10 Ω 电阻，电阻另一头焊 10 cm 黑线；“+”排针背面焊 10 cm 红线。全部套热缩管']},

 {ph:3,t:'先摆位置，不焊',min:10,m:6,cam:'rear',fig:'perf',items:['按布局图把排母、排针、端子插到洞洞板上（这张图是从元件面看的）','Feather 两条排母：USB-C 那一头朝板的下边；16P 在右、12P 在左，两条相距 8 个孔（20.32 mm），先把 Feather 插上去试一下再焊','用纸胶带临时固定，拍一张照片留底']},
 {ph:3,t:'焊排母、排针和端子',min:25,m:6,cam:'rear',fig:'perf',items:['Feather：16P + 12P 两条排母','功放：7P 排母竖着焊在板的左边（LRC 在上、VIN 在下）；功放转 90° 插上后会伸出板边约 7 mm，这是故意的','ULN：右上竖着的 5P 排针（IN1–IN5；IN5 是 v6 唱针灯）+ 右下横着的 2P 排针（+ −）','霍尔：两个 3P 端子（2.54 mm 间距），贴着板右边，开口朝外','Feather 下面那条竖着的空白区（图上虚线框）不放任何东西，留给 USB 插头']},
 {ph:3,t:'焊两根总线',min:10,m:6,cam:'rear',fig:'perf',items:['沿板下边焊一根裸铜线当 GND 总线（剪下的元件脚就行）','在它上面一排焊另一根当 5V 总线，两根不能碰到','5V 总线比 GND 短：左端停在功放 VIN 那一列，右端停在 ULN“+”那一列（这样功放 GND 和 ULN“−”往下走时不会碰到 5V）','两根都别伸到四角的螺丝孔附近']},
 {ph:3,t:'焊电源线（一根一勾）',min:25,m:6,cam:'rear',fig:'perf',conn:['P1','P2','P3','P4','P5','P6'],tip:'把鼠标放在某一项上，布局图里对应的线会亮起来。图上交叉的线互不相连，用带皮的线跨过去。'},
 {ph:3,t:'焊信号线（一根一勾）',min:30,m:6,cam:'rear',fig:'perf',conn:['S1','S2','S3','S4','S5','S6','S7','S8','S9','S10']},
 {ph:3,t:'焊完检查',min:10,m:6,cam:'rear',items:['万用表通断档：5V 总线和 GND 总线之间不能响','Feather 排母的 3V 脚和 GND 脚之间不能响','Feather 排母的 EN 脚（USB 脚旁边）没有连任何线','对着灯看一遍，没有锡渣把相邻焊点连在一起'],warn:'有任何一项响了，先找到短路再继续。EN 一旦接到 GND，Feather 就开不了机。'},

 {ph:4,t:'烧录固件',min:30,m:6,cam:'rear',items:['电脑装 Arduino IDE 2','Boards Manager 搜索安装 “esp32 by Espressif Systems”','Library Manager 安装：AccelStepper、ArduinoJson（不需要 ESP32-audioI2S）','开发板选 Adafruit Feather ESP32 V2；Tools → PSRAM 选 Enabled（必须，音频缓冲放在 PSRAM 里）','从首页“固件”下载 5 个固件文件（删掉文件名末尾的 .txt），放进 dawn/firmware/dawn_turntable/ 文件夹，用 IDE 打开 dawn_turntable.ino，改 SSID / PASS 为你家 Wi-Fi','Feather 单独用 USB-C 接电脑（先别插洞洞板），点上传'],tip:'电脑找不到端口：Feather V2 的 USB 芯片是 CH9102，装一下 WCH 的 CH34x 驱动再试。'},
 {ph:4,t:'插上模块和外部线',min:10,m:7,cam:'rear',items:['Feather 插上排母：USB-C 朝板下边；核对一下，USB 脚旁边的丝印是 EN 和 13','插功放（转 90°，喇叭端子朝板外）；喇叭两根线拧进功放自带的端子（红 +、黑 −）','两个霍尔的线拧进各自端子：OUT / VCC / GND 按图上的标签','28BYJ-48 插头插进 ULN2003 白色插座','ULN2003 用 7 根杜邦线接洞洞板：IN1–IN4 对 IN1–IN4，ULN 背面焊出来的那根插 IN5，+ 对 +，− 对 −']},
 {ph:4,t:'功能测试（接电脑）',min:15,m:7,cam:'rear',items:['USB-C 接电脑，打开 Arduino 串口监视器（115200），看到 “WiFi ok”、“time ok”','28BYJ-48 开始转：把磁铁靠近零点霍尔，它会停下，串口打印 “home”','磁铁靠近唱臂霍尔 → 约 5–10 秒后扬声器播放鸟鸣（第一段要先下载、判断）','拿开磁铁 → 声音马上停','串口里每段录音一行：原长 → 剪完的长度、分数、结果（ok / too quiet / no bird / too short）；没训练模型时分数显示 -1，正常','用记号笔在磁铁能触发霍尔的那一面点个点（后面粘磁铁用）','唱针灯这时还没接（第 10 阶段接）。想先试：把 LED 临时接到 ULN 板焊出的红线（+）和黑线（−），磁铁靠近唱臂霍尔 → LED 渐亮，拿开 → 渐灭']},
 {ph:4,t:'换成充电宝',min:15,m:7,cam:'rear',items:['拔掉电脑，USB-C 线插到充电宝上：一样开机（Feather 上的红灯每 2 秒闪一下 = 在运行）','什么都别碰，放 10 分钟','10 分钟后红灯还在闪 = 这个充电宝能用','红灯灭了 = 充电宝嫌电流太小自己关机了：打开它的“小电流 / 低功率模式”（很多是双击电源键），或换一个充电宝','拔掉充电宝'],tip:'也可以直接用手机充电头（5 V 2 A 以上）插墙供电，效果一样。'},
 {ph:4,t:'断电，拆下外部线',min:5,m:6,cam:'rear',items:['从端子上拧下喇叭、霍尔的线（模块不用拔）','拔掉 ULN2003 的杜邦线','洞洞板先放一边']},

 {ph:5,t:'贴底边防撞粒',min:3,m:1,cam:'front',items:['用酒精擦干净底板下边（离腿孔最远的边）的端面','贴 4 颗 Palmore 防撞粒：离左右两端各 30 mm 各一颗，中间两颗相距 80 mm','用拇指按 10 秒，粘牢后再立起来']},
 {ph:5,t:'装 2 个托轮',min:10,m:2,cam:'edge',fig:'idler',items:['底板下半部分的 2 个 M4 孔就是托轮孔（见“检查亚克力件”的孔位图）','看图：M4×25 螺丝从正面穿进 V 槽轮（螺丝头沉进轮里），再套 1 片 M4 尼龙垫圈，然后穿过底板','翻到背面：先套弹簧垫圈（开口的小钢圈，不是弹簧），再拧 M4 螺母','拧到弹簧垫圈刚被压平；转一下托轮：不晃、但能自由转（手指一拨能转半圈以上）。转不动就把螺母退一点点']},
 {ph:5,t:'电机装到摆臂上',min:5,m:3,cam:'motors',items:['28BYJ-48：2 颗 M3×8 + 螺母穿过两只耳朵，轴从摆臂大孔穿出','电机的蓝色线盒朝外（朝底板上边）：这一侧到板边还有约 4 mm，不会伸出底板']},
 {ph:5,t:'摆臂装到底板背面',min:15,m:3,cam:'motors',items:['在桌上放 4 个高 6 cm 以上的盒子，底板正面朝下架在上面（背面朝你，和图的方向一样）','摆臂贴在底板背面，电机轴对准长圆孔、蓝色线盒朝底板上边','① 枢轴：M3×16 从正面穿过底板和摆臂上的那个孔，背面拧防松螺母（带白色尼龙圈的）。拧到摆臂能左右摆、但不晃就停','② 锚点：M3×10 从正面穿过底板上的锚点孔（在摆臂末端旁边），背面先套上弹簧的一个钩，再拧螺母把钩夹住','③ 弹簧另一个钩钩进摆臂末端的小孔。挂好后弹簧应该被拉长一点（圈和圈之间有缝）；如果松垮垮的，换一根更短的','检查：松手后，电机轴被拉到长圆孔靠近中心的一端；用手指把电机往外推，能推开约 3 mm，松手又弹回去']},
 {ph:5,t:'装驱动轮',min:5,m:3,cam:'motors',items:['从正面把驱动轮的长轴套穿过长圆孔，压到电机轴上（双切边对准轴的平面）','转一下驱动轮，电机跟着转（有点阻力是正常的）'],tip:'太松就在轴上点一滴 502，等 5 分钟。'},
 {ph:5,t:'装唱臂塔座和唱臂霍尔',min:15,m:4,cam:'arm',items:['v6.1 先放钢螺母再放霍尔：拿磁铁试一下 M3 螺母，吸得住才能用（不锈钢的吸不住）。螺母平放进塔座顶面的六角槽（离中心孔约 10 mm，在限位块的对面偏左），压到底，上面贴一小块电工胶布绝缘。然后唱臂霍尔印字面朝上、3 只脚朝旁边那条小槽，平放在胶布上，顶面不能高出塔座顶面；点一点热熔胶固定','霍尔的 3 只脚沿小槽走到槽尽头，3 根线从那里的 Ø3 竖孔往下穿，从塔座底面出来，压进底面的槽：先径向往外，再沿弧形槽走到底座外侧的 Ø5 缺口下面','塔座放到底板上：Ø5 缺口对准底板上塔座旁边的 Ø4 小孔，霍尔线从这个孔穿到背面；中间的 Ø9 孔对准塔座中心','3 颗 #6×1/2" 盘头钣金螺丝从背面拧进塔座底部（底部那颗 M8 螺母被夹在里面，掉不出来了）','Ø4 小孔里给唱针灯的两根线留点位置（第 10 阶段再穿）']},
 {ph:5,t:'装零点霍尔',min:5,m:4,cam:'front',items:['霍尔从正面塞进 180° 处的方孔：印字面朝前，和正面齐平','背面点热熔胶固定，线留在背面']},

 {ph:6,t:'装中心螺纹管和后盒',min:15,m:5,cam:'rear',fig:'pipe',items:['螺母 A 拧到 30 mm 中心管上，让管子一端露出螺母 13 mm','管子从正面插进中心孔，露出 13 mm 的一端朝前','背面套上后盒：前壁贴住底板，USB 缺口朝下边','后盒里拧上螺母 B，用扳手压紧','3 颗 #6×1/2" 盘头钣金螺丝从正面拧进后盒的防转螺丝柱（螺丝头在地图盘下面，离地图盘还有约 1.5 mm）']},
 {ph:6,t:'洞洞板和 ULN2003 装进后盒',min:10,m:6,cam:'rear',items:['洞洞板印着 ELECTRONICS SALON 的一面（元件面）朝外（朝后盖），带字的凸出一端朝下，Feather 的 USB-C 也朝下','4 个 Uno 安装孔套进后盒里的 4 根定位销，压到底贴住立柱','每根销头点一小团热熔胶固定（以后要拆，用吹风机吹软就能撬下来）','ULN2003 背面贴两层 1 mm 泡棉胶（盖住背面焊点），粘在后盒前壁的打印垫块上：从背面看在洞洞板左边、功放伸出来的那一侧，白色插座朝洞洞板','检查：功放伸出板边的部分和 ULN2003 之间留有约 3 mm 缝，不相碰']},
 {ph:6,t:'穿扬声器线',min:5,m:7,cam:'rear',items:['红、黑 22 AWG 各 20 cm，从螺纹管前端穿进去，从后盒里穿出','前端留 5 cm 在外面','后端从洞洞板和后盒前壁之间穿过，绕过洞洞板靠 ULN2003 的那条边，拧进功放伸出板边的喇叭端子：红 +、黑 −']},
 {ph:6,t:'接电机、霍尔和 USB 线',min:20,m:7,cam:'rear',items:['28BYJ-48 的线从后盒 90° 缺口进，插头插进 ULN2003','ULN2003 用 7 根杜邦线接回洞洞板（IN1–IN5、+、−）','唱臂霍尔线从 45° 缺口进，拧进“唱臂”端子','零点霍尔线从 180° 缺口进，拧进“零点”端子','USB-C 线插进 Feather，线从后盒侧壁朝下的缺口穿出','底板背面的线用纸胶带或热熔胶点几下固定，远离电机轴']},
 {ph:6,t:'通电复查',min:5,m:7,cam:'motors',items:['插上充电宝：等 10 秒，驱动轮开始慢慢转（在找零点）','磁铁靠近零点霍尔：驱动轮停下','拔掉充电宝']},
 {ph:6,t:'盖后盖',min:2,m:7,cam:'back',items:['3 颗 #6×3/8" 盘头钣金螺丝拧上后盖（以后需要改线，随时可以打开）']},

 {ph:7,t:'地图盘粘磁铁',min:10,m:8,cam:'front',items:['找到地图盘背面 180° 经线上的小圆圈（离中心 100 mm）','有记号点的一面朝外（朝向底板），用 AB 胶粘上 Ø6×2 磁铁','等胶完全固化（5 分钟 AB 胶约 1 小时）']},
 {ph:7,t:'装地图盘',min:5,m:8,cam:'edge',fig:'disc',items:['撕掉地图盘两面保护膜，只捏边缘','雕刻面朝向底板','一只手把驱动轮往外拨（拉长弹簧），拨到底（约 3 mm）','地图盘下沿放进下方两个托轮的 V 槽','地图盘上沿对准驱动槽轮两个挡边中间的槽，慢慢松手，让 O 型圈压住上沿（v6.2：上沿被前后两个挡边夹住，不会往前翻、也不会往后倒）','用手指推着转一圈：不蹭底板、不蹭螺母 A']},

 {ph:8,t:'装螺母 C 和前盒底座',min:5,m:10,cam:'front',fig:'pipe',items:['螺母 C 拧到螺纹管上，停在离底板正面约 7 mm 的地方（在地图盘中孔里，不碰地图盘）','小鸟底座（v7）立柱朝前套上管子，扬声器线从中孔穿出','拧上螺母 D，先别拧紧：转动底座，让鸟头朝左上、翅膀朝右（和 3D 模型正面一样），摆正后再拧紧','转一下地图盘：和底座之间有约 3 mm 缝，不蹭'],tip:'底座边缘那 3 片细长的是弹片，和底座是一体的，装的时候别掰它。'},
 {ph:8,t:'装扬声器和网罩',min:10,m:10,cam:'front',items:['扬声器线焊到喇叭焊片：红 → +（标“+”或红点），黑 → −','把小鸟罩子翻过来（敞口朝上），喇叭纸盆那面朝下贴到罩子内顶正中（正对鸟背上的波浪孔），四周点几点热熔胶粘在内顶上（v7 还没有定位圈）','先空压试一下：罩子对准底座的 3 根定位销，往底板方向压到底，能听到 3 声“咔”（弹片卡住），整圈边缘和底座齐平','3 个定位盲孔里各挤一点热熔胶，趁热再压一次到底，沿底座边缘再点几处胶'],warn:'压不到底时别硬压：多半是喇叭磁铁顶到了螺纹管口（只差零点几毫米），把喇叭往前贴紧内顶再试。上胶以后就不好拆了（要用刀划开胶、撬开弹片），所以先确认喇叭线焊好、喇叭能响。'},

 {ph:9,t:'切碳纤维管',min:10,m:11,cam:'arm',items:['量出 86.9 mm 和 36.5 mm 两段（v6 前段变短了；已经切了 97 mm 的再锯掉 10 mm），用胶带缠住切口位置','用细齿锯慢慢锯断','切完用湿纸巾擦掉粉末'],warn:'碳纤维粉末刺激皮肤和呼吸道：戴口罩，别用手抹切口。'},
 {ph:9,t:'粘唱臂',min:15,m:11,cam:'arm',items:['先穿灯线：LED 圆头朝下从唱头底面压进 LED 孔（唱针前面那个孔），两根线从唱头里的通道穿进长管（86.9 mm），从长管另一头出来，再穿进枢轴套的长管套（底面有小孔的那一侧），从小孔拉出来','短管（36.5 mm）插进枢轴套另一侧，外端插配重球','Ø6×2 磁铁嵌进枢轴套底面侧边的小坑（不在管子下面），记号点朝下（朝向霍尔），和底面齐平','长管两端插进唱头和长管套（唱针朝下、朝底板），AB 胶固定所有碳管接口和 LED，等固化；灯线别被胶粘死在管口']},
 {ph:9,t:'唱臂装到塔座',min:5,m:11,cam:'arm',items:['打印轴套法兰朝下放在塔座顶面，对准中心孔','唱臂枢轴套（磁铁坑朝下）套到轴套外面','顶上放 1 片 M8 尼龙垫圈（外径 25）','M8-40 法兰螺栓从上往下穿过垫圈、轴套、塔座，拧进塔座底部的螺母','拧紧螺栓：轴套被压死不动，唱臂仍能轻松转、上下不晃。转不动就把轴套套筒顶面磨掉一点','灯线从长管套底面垂下，穿过塔座底座外侧的 Ø5 缺口和底板 Ø4 孔到背面；来回转唱臂，线要留够余量，转 20° 不绷紧','背面：打开后盖，灯线从 45° 缺口进盒，红线和 ULN 板上焊出的红线焊在一起，黑线和电阻那头的黑线焊在一起，套热缩管，再盖回后盖','唱臂往地图方向推到底，后管套碰到限位块停下 = 播放位置；不用再找“对没对准”'],tip:'螺栓末端会伸进底板的 Ø9 孔里，正常。'},
 {ph:9,t:'装唱臂托架',min:3,m:11,cam:'arm',items:['托架的 U 形槽是偏心的：长的一头朝唱臂枢轴。托架放到位，1 颗 #6×1/2" 盘头钣金螺丝从背面拧进托架底部','把唱臂转过去，能稳稳搁在托架上']},

 {ph:10,t:'装两条腿',min:10,m:12,cam:'back',fig:'leg',items:['283 mm 灯管上先拧一颗螺母，离管顶约 15 mm，再套大垫圈、M10 尼龙垫圈','灯管从底板背面穿过腿孔，正面露出约 5 mm（和正面螺母差不多齐平，唱臂配重球要从它上方转过）','正面套尼龙垫圈 → 大垫圈 → 螺母','两颗螺母对拧夹紧：手拧紧后用扳手再拧 1/4 圈','两条腿露出正面的长度要一样','管底套上橡胶脚套'],warn:'亚克力怕集中受力：只拧到腿不晃就停，尼龙垫圈不能省。'},
 {ph:10,t:'摆好',min:2,m:12,cam:'side',items:['底边防撞粒和两条腿的脚套同时着地','轻推顶部：不晃、不往后滑','如果一条腿悬空：松开那条腿的螺母，把管子往外调一点再夹紧','充电宝放在机器后面的桌上，USB 线从后盒下面垂下来接上']},

 {ph:11,t:'平衡唱臂',min:10,m:12,cam:'arm',fig:'balance',items:['把唱臂转到地图和托架中间，松手','往托架方向转 → 唱头一侧太重：往配重球里加一颗 M8 螺母（或几片垫圈）','往地图方向慢慢转、轻轻靠到限位块上 → 正好（故意让配重略重，唱臂会自己贴住限位块，不会溜走）','往地图方向转得很猛、撞限位块 → 配重太重，拿掉一点','v6.1 磁吸定位：唱臂转到限位块前几度会被轻轻吸一下、贴住不动。完全感觉不到 → 确认螺母是碳钢、磁铁那面朝下没装反；吸得太紧、推不开 → 正常不会，真出现就把螺母换成更薄的 M3 薄螺母']},
 {ph:11,t:'检查唱针高度',min:5,m:12,cam:'arm',items:['唱臂转到地图盘上方','打印唱针的圆球针尖离地图盘应该约 2.5 mm（v6.3；塞两张叠在一起的名片能过）','用手指轻轻把唱头往地图盘方向按：针尖也不应该碰到盘面（枢轴有一点点间隙，按下去会沉约 1 mm）','碰到地图盘：用砂纸把针尖磨短一点，磨完把圆球头重新磨圆','离得太远也没关系，唱针只是指示，不接触']},
 {ph:11,t:'第一次开机',min:5,m:12,cam:'iso',items:['插上充电宝，等约 10 秒连上 Wi-Fi','地图盘开始找零点，最多转一整圈（约 2 分钟），然后停在当前黎明位置','把唱臂转到地图盘上方 → 5–10 秒后播放鸟鸣；放回托架 → 停','唱臂推到限位块 → 唱针灯约 0.3 秒渐亮，照亮下面一圈地图；放回托架 → 渐灭']},
 {ph:11,t:'校准',min:10,m:12,cam:'front',items:['打开网站首页，看“黎明经线”','对比实物：唱针下方的经线应该和网页一致','地图转反了：固件里 MAP_DIR 改成 1，重新上传','差一个固定角度：调整 STYLUS_DEG','完成，可以听全世界的黎明了']},
 {ph:12,t:'装 Python 环境',min:15,m:12,cam:'iso',need:'电脑（Mac 最方便；Windows 用 WSL）',items:['装 Python 3.10 以上（python.org）','Mac：终端运行 xcode-select --install（训练脚本要编译板子上的同一份 C 代码）','从首页“固件”下载 9 个训练工具文件（删掉末尾的 .txt），放进 dawn/ai/ 文件夹（和第 5 阶段的 dawn/firmware/ 并排）','终端进入 ai 文件夹，运行 python3 -m pip install -r requirements.txt（PyTorch CPU 版，约 300 MB）'],tip:'不训练也能用：固件先按 BirdNET 的时间窗口剪辑，照样会跳过太小声的录音、统一音量。这个阶段随时可以回来做。'},
 {ph:12,t:'下载录音',min:10,m:12,cam:'iso',items:['运行 python3 fetch_clips.py：随机下载 500 段黎明录音，约 125 MB','看到“完成：500 段”就好；中途断了，再运行一次会接着下'],tip:'条件和板子完全一样（当地 4:30–8:00、BirdNET 置信度 ≥ 0.7），所以模型学到的就是唱片机实际会遇到的录音。'},
 {ph:12,t:'标注',min:45,m:12,cam:'iso',items:['运行 python3 label_server.py，浏览器打开 http://localhost:8765','每段自动放大到正常音量、画出频谱图；只判断“能不能听到清楚的鸟叫”','J = 有鸟，F = 没有 / 听不清，K = 拿不准（少用），空格 = 重播','标到 300 段以上，“有鸟”和“没有”各 80 段以上（页面底部有计数）'],tip:'可以分几次标：关掉再开会接着上次的进度。'},
 {ph:12,t:'训练',min:20,m:12,cam:'iso',items:['运行 python3 train.py（约 15–20 分钟）','看交叉验证那一行：“放出来的里有鸟”应该在 90% 左右或更高','看到“C 版与 PyTorch 最大差异 … ✓”','firmware/dawn_turntable/bird_model.h 已经被换成真模型'],tip:'如果有鸟的片段保留得太少（比如低于 50%），多标 100–200 段再训练，比调参数有用。'},
 {ph:12,t:'试听和复查',min:20,m:12,cam:'iso',items:['运行 python3 preview.py，听 data/preview 里的几段 wav：这就是唱片机会播放的样子','打开 data/review.csv：模型和你判断不一样的片段，在标注工具里重听一遍，标错了就改','改过标注就重新运行 train.py'],tip:'嫌放出来的还是有没鸟的：python3 train.py --precision 0.95（更严格，播的会少一些）。'},
 {ph:12,t:'重新烧录',min:5,m:12,cam:'rear',items:['打开后盖，Feather 用 USB-C 接电脑','Arduino IDE 重新上传 dawn_turntable.ino','串口监视器里看到 “bird model: trained”','插回充电宝，盖上后盖']},
];

/* 合并图示补充（guide_x.js） */
const GX=window.DawnGuideX||{PART:{},FIGX:{},EX:{}};
STEPS.forEach(s=>{ const x=GX.EX[s.t]; if(x) Object.assign(s,x); });
function partCard([k,q,note]){ const p=GX.PART[k]; if(!p) return ''; const [n,look,g]=p;
  const img=g.startsWith('stl:')?`<img data-stl="${g.slice(4)}" alt="${esc(n)}">`:`<svg viewBox="0 0 120 72" aria-hidden="true">${g}</svg>`;
  return `<div class="pcard"><div class="pimg">${img}</div><div class="ptxt"><b>${esc(n)}</b>${q?`<span class="pq">× ${q}</span>`:''}<small>${esc(look)}</small>${note?`<em>${esc(note)}</em>`:''}</div></div>`; }
const TOOLK=new Set(['hacksaw','file','wrench','driver','gloves','mask','ruler','mtape','hotglue','epoxy','eltape','shrink','foam']);
function partsBlock(ps){ const main=ps.filter(p=>!TOOLK.has(p[0])), tools=ps.filter(p=>TOOLK.has(p[0]));
  return `<div class="parts">${main.length?`<div class="parts-h">这一步要用的零件</div><div class="pgrid">${main.map(partCard).join('')}</div>`:''}`+
   (tools.length?`<div class="tools"><span class="parts-h">工具和耗材</span>${tools.map(([k,q,n])=>{const p=GX.PART[k]; return p?`<span class="tchip" title="${esc(p[1])}"><svg viewBox="0 0 120 72" aria-hidden="true">${p[2]}</svg>${esc(p[0])}${n?`<i>（${esc(n)}）</i>`:''}</span>`:'';}).join('')}</div>`:'')+`</div>`; }
function figBlock(k){ const f=GX.FIGX[k]; if(f) return `<figure class="figwrap"><div>${f.svg}</div><figcaption>${esc(f.cap)}</figcaption></figure>`;
  if(k==='perf') return `<div class="figwrap">${perfSVG()}</div>`; return FIG[k]?`<div class="figwrap">${FIG[k]}</div>`:''; }
function stepFigs(s,si){ const figs=s.figx||(s.fig?[s.fig]:[]); let h=figs.map(figBlock).join('');
  const shot=s.v&&s.shot!==false&&(s.v.hl||s.lab);
  if(shot) h+=`<figure class="figwrap shot"><div class="shotbox" data-si="${si}" data-k="1"><span class="shotwait">正在生成图…</span></div><figcaption>装好后长这样（从 3D 模型渲染；<b class="hlkey">橙色</b> = 这一步装的零件，淡色 = 之前装好的）</figcaption></figure>`;
  if(s.shot2) h+=`<figure class="figwrap shot"><div class="shotbox" data-si="${si}" data-k="2"><span class="shotwait">正在生成图…</span></div><figcaption>${esc(s.shot2.cap)}</figcaption></figure>`;
  return h; }

/* ================= 渲染：采购清单 ================= */
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const SRC_CLASS={'已有':'b-have','购买':'b-buy','先试已有':'b-buy','3D 打印':'b-print','激光切割':'b-laser','工具':'b-tool'};
function renderBOM(el){
  const groups=[...new Set(BOM.map(r=>r[0]))];
  el.innerHTML=groups.map(g=>{
    const rows=BOM.filter(r=>r[0]===g);
    return `<h3 class="bom-h">${g} <span class="cnt">${rows.length} 项</span></h3><div class="tbl"><table class="bom"><thead><tr><th>零件</th><th>规格</th><th>数量</th><th>来源 · 材料</th><th>Amazon 搜索词</th><th>安装方式</th></tr></thead><tbody>`+
      rows.map(r=>`<tr><td><b>${esc(r[1])}</b></td><td>${esc(r[2])}</td><td class="n">${esc(r[3])}</td><td><span class="badge ${SRC_CLASS[r[4]]||''}">${r[4]}</span><br><span class="muted">${esc(r[5])}</span></td><td>${r[6]==='—'?'<span class="muted">—</span>':`<code class="q">${esc(r[6])}</code><button class="copy" data-q="${esc(r[6])}" aria-label="复制搜索词">复制</button>`}</td><td>${esc(r[7])}</td></tr>`).join('')+
      `</tbody></table></div>`;
  }).join('');
  el.addEventListener('click',e=>{ const b=e.target.closest('.copy'); if(!b)return; const q=b.dataset.q;
    const done=()=>{b.textContent='已复制'; setTimeout(()=>b.textContent='复制',1400);};
    try{ navigator.clipboard.writeText(q).then(done,()=>sel(b)); }catch(_){ sel(b); } });
  function sel(b){ const c=b.previousElementSibling; const r=document.createRange(); r.selectNodeContents(c); const s=getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent='已选中，按 ⌘C'; }
}

/* ================= 渲染：安装指南 ================= */
const KEY='dawn-guide-v3';
let done={}; try{ done=JSON.parse(localStorage.getItem(KEY)||'{}')||{}; }catch(_){ done={}; }
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(done)); }catch(_){} };
function stepItems(s,si){ if(s.conn) return s.conn.map(c=>({id:`s${si}-${c}`,html:conn(c)})); return s.items.map((t,i)=>({id:`s${si}-${i}`,html:esc(t)})); }
function renderGuide(root, nav){
  let html='', navHtml='';
  PH.forEach((name,pi)=>{
    const steps=STEPS.map((s,i)=>[s,i]).filter(([s])=>s.ph===pi);
    const mins=steps.reduce((a,[s])=>a+s.min,0);
    navHtml+=`<a href="#guide" data-ph="${pi}" class="nav-ph"><span class="nav-n">${pi+1}</span><span class="nav-t">${name}</span><span class="nav-c" id="navc-${pi}"></span></a>`;
    html+=`<section class="phase" id="ph-${pi}"><div class="ph-head"><span class="ph-n">阶段 ${pi+1}</span><h2>${name}</h2><span class="ph-time">约 ${mins>=60?(mins/60).toFixed(1)+' 小时':mins+' 分钟'}</span></div>`;
    steps.forEach(([s,si])=>{
      const items=stepItems(s,si);
      html+=`<article class="step" data-si="${si}" data-m="${s.m}" data-cam="${s.cam}" id="step-${si}">
        <header><span class="st-n">${si+1}</span><h3>${esc(s.t)}</h3><span class="st-time">${s.min} 分钟</span><button class="see" data-si="${si}">在 3D 中看</button></header>
        ${s.need?`<p class="need"><b>需要：</b>${esc(s.need)}</p>`:''}
        ${s.parts?partsBlock(s.parts):''}
        ${stepFigs(s,si)}
        <ul class="chk">${items.map(it=>`<li><label><input type="checkbox" data-id="${it.id}" ${done[it.id]?'checked':''}><span>${it.html}</span></label></li>`).join('')}</ul>
        ${s.tip?`<p class="tipbox"><b>提示</b>${esc(s.tip)}</p>`:''}${s.warn?`<p class="warnbox"><b>注意</b>${esc(s.warn)}</p>`:''}
      </article>`;
    });
    html+='</section>';
  });
  root.innerHTML=html; nav.innerHTML=navHtml;
  root.addEventListener('change',e=>{ const c=e.target; if(c.dataset.id){ if(c.checked) done[c.dataset.id]=1; else delete done[c.dataset.id]; save(); refresh(); } });
  root.addEventListener('mouseover',e=>hl(e.target.closest('li')));
  root.addEventListener('focusin',e=>hl(e.target.closest('li')));
  function hl(li){ root.querySelectorAll('.f-c.on').forEach(g=>g.classList.remove('on')); if(!li)return; const b=li.querySelector('.cid'); if(!b)return;
    const art=li.closest('.step'); art.querySelectorAll(`.f-c[data-c="${b.dataset.c}"]`).forEach(g=>g.classList.add('on')); }
  refresh();
}
function refresh(){
  const all=[...document.querySelectorAll('#guideSteps input[type=checkbox]')]; const n=all.filter(c=>c.checked).length;
  const bar=document.getElementById('gBar'), lbl=document.getElementById('gLbl'); if(bar) bar.style.width=(all.length?n/all.length*100:0)+'%'; if(lbl) lbl.textContent=`${n} / ${all.length}`;
  PH.forEach((_,pi)=>{ const cs=[...document.querySelectorAll(`#ph-${pi} input[type=checkbox]`)]; const k=cs.filter(c=>c.checked).length; const el=document.getElementById('navc-'+pi); if(el){ el.textContent=k===cs.length?'✓':`${k}/${cs.length}`; el.parentElement.classList.toggle('done',k===cs.length); } });
  document.querySelectorAll('#guideSteps .step').forEach(a=>{ const cs=[...a.querySelectorAll('input')]; a.classList.toggle('complete',cs.length&&cs.every(c=>c.checked)); });
}
function resetGuide(){ done={}; save(); document.querySelectorAll('#guideSteps input[type=checkbox]').forEach(c=>c.checked=false); refresh(); }
function firstOpen(){ const a=[...document.querySelectorAll('#guideSteps .step')].find(x=>!x.classList.contains('complete')); return a; }

window.DawnContent={BOM,STEPS,PH,FIG,renderBOM,renderGuide,resetGuide,firstOpen,perfSVG,refresh};
})();
