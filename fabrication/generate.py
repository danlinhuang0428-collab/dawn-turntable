"""黎明鸟鸣唱片机 v4（30 cm 版，只有地图盘）· 加工文件生成器
运行：python generate.py   （需要 numpy、manifold3d、ezdxf）
输出：laser/*.dxf + *.svg（激光切割），print/*.stl（3D 打印），单位全部是 mm。
坐标与网页 3D 模型（app.js）一致：底板中心为原点，从正面看 x 向右、y 向上。
"""
import json, math, os, struct
import numpy as np
import ezdxf
from manifold3d import Manifold as M, CrossSection as CS

HERE = os.path.dirname(os.path.abspath(__file__))
LASER = os.path.join(HERE, 'laser')
PRINT = os.path.join(HERE, 'print_v6_4')   # v6.4：唱头改成圆角方形（带管口圆台）、枢轴套和管套倒圆角。只把改过的件写进来（见 CHANGED）；更早的 print_* 文件夹都不动
CHANGED = {'09_arm_hub', '10_headshell'}
WEB = os.path.join(HERE, 'web')
os.makedirs(LASER, exist_ok=True); os.makedirs(PRINT, exist_ok=True)
D2R = math.pi / 180
pol = lambda a_deg, r: (r * math.cos(a_deg * D2R), r * math.sin(a_deg * D2R))

# ---------- 与 app.js 相同的尺寸 ----------
PL_HALF = 150.0                                  # 底板 300 × 300
PL_T = 6.35
MAP_R, DISC_T = 120.0, 3.175                     # 地图盘 Ø240
FB_R = 42.0                                      # 前盒 Ø84
MAP_RIN = FB_R + 4                               # 地图从这个半径开始画（前盒外沿 + 4）
MAG_R = 100.0                                    # 地图盘磁铁 / 零点霍尔所在半径（180° 经线）
LEGS = [(-100.0, 128.0), (100.0, 128.0)]
MAPC = 4 + DISC_T / 2
IDL_ROOT = 8.0                                   # 托轮槽底半径
IDL_MAP_R = MAP_R + IDL_ROOT
TOWER_H = 20.0                                   # 唱臂塔座高度（针尖离地图盘 1 mm）
PIVOT = (124.0, 84.0); TIP_ON = pol(-10, 100.0)   # 唱针在 −10°、R100
ARM_L = math.hypot(TIP_ON[0] - PIVOT[0], TIP_ON[1] - PIVOT[1])
A_ON = math.degrees(math.atan2(TIP_ON[1] - PIVOT[1], TIP_ON[0] - PIVOT[0])); A_OFF = A_ON + 20
SEG = 96

def station(a_deg, r, ps):
    W = pol(a_deg, r); a = a_deg * D2R
    t = (-math.sin(a), math.cos(a)); u = (math.cos(a), math.sin(a))
    P = (W[0] + ps * 18 * t[0], W[1] + ps * 18 * t[1])
    F = (W[0] - ps * 18 * t[0], W[1] - ps * 18 * t[1])
    A = (F[0] - 14 * u[0], F[1] - 14 * u[1])
    return dict(W=W, P=P, F=F, A=A, u=u, a=a_deg)
ST_M = station(110, MAP_R + 10, 1)    # 28BYJ-48 → 地图盘（110°：电机线盒朝外也不超出底板）
USB_A = 252.9                          # USB 线从后盒这个角度（底板正面坐标）穿出：对准 Feather USB-C（x ≈ −17.6）
REST = (PIVOT[0] + (ARM_L - 14) * math.cos(A_OFF * D2R), PIVOT[1] + (ARM_L - 14) * math.sin(A_OFF * D2R))

# =====================================================================
#  激光切割（DXF + SVG 预览）
# =====================================================================
class Sheet:
    """收集图元，同时写 DXF 和 SVG。layer: CUT 切穿 / SCORE 线雕 / FILL 面雕"""
    COL = {'CUT': 1, 'SCORE': 5, 'FILL': 3}
    SVGC = {'CUT': '#e5484d', 'SCORE': '#3b82f6', 'FILL': '#22a06b'}
    def __init__(self, name, mirror=False):
        self.name, self.mirror, self.items = name, mirror, []
        self.doc = ezdxf.new('R2010'); self.doc.units = ezdxf.units.MM
        for l, c in self.COL.items(): self.doc.layers.add(l, color=c)
        self.msp = self.doc.modelspace()
    def _x(self, p): return (-p[0], p[1]) if self.mirror else (p[0], p[1])
    def circle(self, c, r, layer='CUT'):
        c = self._x(c); self.msp.add_circle(c, r, dxfattribs={'layer': layer}); self.items.append(('c', layer, c, r))
    def poly(self, pts, layer='CUT', closed=True):
        pts = [self._x(p) for p in pts]
        self.msp.add_lwpolyline(pts, close=closed, dxfattribs={'layer': layer}); self.items.append(('p', layer, pts, closed))
    def slot(self, c, ang_deg, length, width, layer='CUT'):
        """长圆孔：中心 c，沿 ang 方向总长 length，宽 width"""
        r = width / 2; h = (length - width) / 2; a = ang_deg * D2R
        ux, uy = math.cos(a), math.sin(a); nx, ny = -uy, ux
        pts = []
        for end, s in ((1, -90), (-1, 90)):
            cx, cy = c[0] + end * h * ux, c[1] + end * h * uy
            for k in range(17):
                th = a + (s + 180 * k / 16) * D2R * (1 if end == 1 else 1)
                pts.append((cx + r * math.cos(th), cy + r * math.sin(th)))
        self.poly(pts, layer)
    def rect(self, c, w, h, layer='CUT', ang=0, rr=0):
        a = ang * D2R; ca, sa = math.cos(a), math.sin(a)
        if rr:
            pts = []
            for (sx, sy, st) in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
                cx, cy = sx * (w / 2 - rr), sy * (h / 2 - rr)
                for k in range(7):
                    th = (st + 90 * k / 6) * D2R; pts.append((cx + rr * math.cos(th), cy + rr * math.sin(th)))
        else:
            pts = [(w / 2, h / 2), (-w / 2, h / 2), (-w / 2, -h / 2), (w / 2, -h / 2)]
        self.poly([(c[0] + x * ca - y * sa, c[1] + x * sa + y * ca) for x, y in pts], layer)
    def save(self, half, note):
        self.doc.saveas(os.path.join(LASER, self.name + '.dxf'))
        pad = 6; S = 2 * half + 2 * pad
        out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-half-pad} {-half-pad} {S} {S}" width="{S}mm" height="{S}mm">',
               f'<!-- {note} -->', '<g fill="none" stroke-width="0.35" transform="scale(1,-1)">']
        fills = [i for i in self.items if i[1] == 'FILL']
        if fills:
            d = ' '.join('M' + ' L'.join(f'{x:.2f},{y:.2f}' for x, y in i[2]) + ' Z' for i in fills if i[0] == 'p')
            d += ' '.join(f' M{i[2][0]+i[3]:.2f},{i[2][1]:.2f} a{i[3]:.2f},{i[3]:.2f} 0 1 0 {-2*i[3]:.2f},0 a{i[3]:.2f},{i[3]:.2f} 0 1 0 {2*i[3]:.2f},0 Z' for i in fills if i[0] == 'c')
            out.append(f'<path d="{d}" fill="{self.SVGC["FILL"]}" fill-opacity=".35" fill-rule="evenodd" stroke="{self.SVGC["FILL"]}" stroke-width=".2"/>')
        for i in self.items:
            if i[1] == 'FILL': continue
            col = self.SVGC[i[1]]; sw = '.35' if i[1] == 'CUT' else '.2'
            if i[0] == 'c': out.append(f'<circle cx="{i[2][0]:.2f}" cy="{i[2][1]:.2f}" r="{i[3]:.2f}" stroke="{col}" stroke-width="{sw}"/>')
            else:
                tag = 'polygon' if i[3] else 'polyline'
                out.append(f'<{tag} points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in i[2])}" stroke="{col}" stroke-width="{sw}"/>')
        out.append('</g></svg>')
        open(os.path.join(LASER, self.name + '.svg'), 'w').write('\n'.join(out))

# ---------- 极简单线字体（只用于 UTC 标签，镜像后仍可正确阅读） ----------
GLYPH = {  # 7 段风格，字宽 0.6，字高 1
 '0': [[(0,0),(.6,0),(.6,1),(0,1),(0,0)]], '1': [[(.3,0),(.3,1)]], '2': [[(0,1),(.6,1),(.6,.5),(0,.5),(0,0),(.6,0)]],
 '3': [[(0,1),(.6,1),(.6,0),(0,0)],[(0,.5),(.6,.5)]], '4': [[(0,1),(0,.5),(.6,.5)],[(.6,1),(.6,0)]],
 '5': [[(.6,1),(0,1),(0,.5),(.6,.5),(.6,0),(0,0)]], '6': [[(.6,1),(0,1),(0,0),(.6,0),(.6,.5),(0,.5)]],
 '7': [[(0,1),(.6,1),(.6,0)]], '8': [[(0,0),(.6,0),(.6,1),(0,1),(0,0)],[(0,.5),(.6,.5)]], '9': [[(.6,.5),(0,.5),(0,1),(.6,1),(.6,0),(0,0)]],
 '+': [[(.05,.5),(.55,.5)],[(.3,.25),(.3,.75)]], '-': [[(.05,.5),(.55,.5)]],
 'U': [[(0,1),(0,0),(.6,0),(.6,1)]], 'T': [[(0,1),(.6,1)],[(.3,1),(.3,0)]], 'C': [[(.6,1),(0,1),(0,0),(.6,0)]],
 'N': [[(0,0),(0,1),(.6,0),(.6,1)]], 'S': [[(.6,1),(0,1),(0,.5),(.6,.5),(.6,0),(0,0)]],
}
def stroke_text(sh, s, center, ang_deg, h, layer='SCORE'):
    adv = .85; w = len(s) * adv - .25
    a = ang_deg * D2R; ca, sa = math.cos(a), math.sin(a)
    for i, ch in enumerate(s):
        for line in GLYPH.get(ch, []):
            pts = []
            for x, y in line:
                lx, ly = (i * adv + x - w / 2) * h, (y - .5) * h
                pts.append((center[0] + lx * ca - ly * sa, center[1] + lx * sa + ly * ca))
            sh.poly(pts, layer, closed=False)

# ---------- 底板 ----------
def plate():
    sh = Sheet('plate_300x300_6.35mm')
    sh.rect((0, 0), 2 * PL_HALF, 2 * PL_HALF, rr=3)
    sh.circle((0, 0), 10.8 / 2)                                         # 中心螺纹管
    for a in (90, 210, 330): sh.circle(pol(a, 40), S6C)                 # 后盒防转：#6 钣金螺丝过孔
    for p in LEGS: sh.circle(p, 10.8 / 2)                               # 腿：1/8 IP 螺纹管
    for a in (200, 340): sh.circle(pol(a, IDL_MAP_R), 4.3 / 2)          # 地图盘托轮 M4
    st = ST_M
    sh.slot(st['W'], st['a'], 14, 9)                                    # 驱动轮长圆孔（径向）
    sh.circle(st['P'], 1.7); sh.circle(st['A'], 1.7)                    # 摆臂枢轴、弹簧锚点
    for a in (0, 120, 240): sh.circle((PIVOT[0] + 11 * math.cos(a * D2R), PIVOT[1] + 11 * math.sin(a * D2R)), S6C)
    sh.circle(PIVOT, 4.5)                                               # M8 螺栓末端（伸进底板里）
    lx, ly = pol(A_ON, 15.5); sh.circle((PIVOT[0] + lx, PIVOT[1] + ly), 2.0)   # 唱臂霍尔穿线（正对塔座引脚孔）
    sh.circle(REST, S6C)                                                # 唱臂托架（#6）
    sh.rect((-MAG_R, 0), 4.3, 3.2)                                      # 零点霍尔方孔
    sh.save(PL_HALF + 6, '底板 · 正面朝上切割 · 红=切穿')
    return sh

# ---------- 地图盘（背面雕刻 → 整张镜像） ----------
def topo_land():
    t = json.load(open(os.path.join(HERE, '..', 'land.json')))
    sc, tr = t['transform']['scale'], t['transform']['translate']
    arcs = []
    for arc in t['arcs']:
        x = y = 0; pts = []
        for dx, dy in arc:
            x += dx; y += dy; pts.append((x * sc[0] + tr[0], y * sc[1] + tr[1]))
        arcs.append(pts)
    def ring(idx):
        out = []
        for i in idx:
            a = arcs[i] if i >= 0 else arcs[~i][::-1]
            out.extend(a if not out else a[1:])
        return out
    polys = []
    for g in t['objects']['land']['geometries']:
        P = [g['arcs']] if g['type'] == 'Polygon' else g['arcs']
        for p in P: polys.append([ring(r) for r in p])
    return polys

def map_disc():
    sh = Sheet('map_disc_D240_3.175mm_MIRRORED', mirror=True)
    R, rIn = MAP_R, MAP_RIN
    rad = lambda la: rIn + (75 - max(-60, min(75, la))) / 135 * (R - rIn)
    proj = lambda lo, la: pol(lo, rad(la))
    sh.circle((0, 0), R); sh.circle((0, 0), 15)
    for poly in topo_land():
        outer = poly[0]
        if sum(p[1] for p in outer) / len(outer) < -55: continue
        for rg in poly:
            pts = [proj(lo, la) for lo, la in rg]
            if len(pts) >= 3: sh.poly(pts, 'FILL')
    for la in (-60, -23.44, 0, 23.44, 60): sh.circle((0, 0), rad(la), 'SCORE')
    for i in range(24):
        lon = i * 15 - 165
        sh.poly([pol(lon, rIn), pol(lon, R - 11)], 'SCORE', closed=False)
        tz = round(lon / 15)
        stroke_text(sh, f'UTC{"+" if tz >= 0 else "-"}{abs(tz)}', pol(lon, R - 5.5), lon - 90, 3.2)
    sh.circle((-MAG_R, 0), 3.5, 'SCORE')                                # 磁铁定位圈（180° 经线）
    sh.circle((-MAG_R, 0), 1.0, 'SCORE')
    sh.save(MAP_R + 6, '地图盘 · 已水平镜像 · 背面朝上雕刻 · 绿=面雕 蓝=线雕 红=切穿')

# =====
#  3D 打印（STL）
# =====================================================================
def cyl(r, h, z0=0, x=0, y=0, seg=SEG, r2=None):
    return M.cylinder(h, r, r if r2 is None else r2, seg).translate((x, y, z0))
def box(w, d, h, x=0, y=0, z0=0, rz=0):
    return M.cube((w, d, h), True).translate((0, 0, h / 2)).rotate((0, 0, rz)).translate((x, y, z0))
def _u(ms):
    r = ms[0]
    for m in ms[1:]: r = r + m
    return r
def hexprism(af, h, z0=0, x=0, y=0): return M.cylinder(h, af / math.sqrt(3), af / math.sqrt(3), 6).translate((x, y, z0))
S6T = 2.9 / 2      # #6 钣金自攻螺丝（McMaster，外径约 3.5）在打印件里的底孔 Ø2.9
S6C = 3.8 / 2      # #6 螺丝过孔 Ø3.8（底板、后盖、前盒罩）
M3C = 3.4 / 2      # M3 过孔
HUB_BORE = 11.2 / 2   # 唱臂枢轴套内孔：套在打印轴套 Ø11 外面转
BUSH_OD, BUSH_FL, BUSH_FT = 11.0 / 2, 20.0 / 2, 1.6   # 打印轴套：外径 11，底部法兰 Ø20 × 1.6（代替原来的 M8 垫圈）
TUBE_IN = 6.6      # 后段臂管从枢轴套中心 6.6 mm 处开始插（避开 Ø11.2 内孔）
# ---- v6 唱臂：枢轴套 Ø27 + 两侧 Ø10 管套；磁铁/霍尔挪到 A_ON−90°、R9.6；限位块；唱针灯 ----
HUB_R = 13.5                 # 枢轴套半径（Ø27，原来 Ø36）
SLV_R, SLV_F, SLV_B = 5.0, 24.0, 20.0   # 管套半径、前管套末端、后管套末端（离枢轴中心）
ARM_MAG_R = 9.6              # 臂磁铁 / 唱臂霍尔半径；磁铁在枢轴套局部 (0, −9.6) = 世界角 A_ON − 90°
A_HALL = A_ON - 90           # 唱臂霍尔所在角度（塔座顶面）
WIRE_R = 15.0                # 唱针灯的线从前管套底面这个半径处穿出，往下垂到底板穿线孔
FT_STOP = 16.6               # 前段臂管插到这里（里面是 Ø4 线腔）
HS_TUBE_END, HS_BACK, HS_FRONT, LED_X = 1.0, 11.0, 10.6, 5.5   # 唱头局部坐标：唱针在 x=0；管端 −1；唱头 −11 … 10.6；LED 在 +5.5
TOWER_TOP_R, TOWER_FOOT_R = 13.5, 18.0
STOP_TOP = 25.6              # 限位块顶面高度（挡住后管套）
DET_AF, DET_T, DET_GAP = 5.7, 2.5, 0.4   # v6.1 磁吸定位：M3 碳钢螺母槽（对边 5.7、厚 2.5），螺母顶面比霍尔槽底低 0.4（贴胶布绝缘）
LEAD_OFF = 5.6               # v6.1 霍尔引脚竖孔沿切向偏离霍尔中心 5.6 mm（让出正下方给螺母）
REST_SHIFT = 5.0             # 托架 U 槽往枢轴方向偏 5 mm，给变长的唱头让位
RB_R = 60.0        # 后盒 / 后盖外半径（Ø120）
RB_BC = (-16.34, 0.0)                              # 5×7 cm 洞洞板中心（底板正面坐标）
# 洞洞板 = Arduino Uno 原型扩展板：4 个 Ø3.2 安装孔在 Uno 标准位置（元件面板坐标 px, py）
UNO_HOLES = [(-21.59, 16.51), (26.67, 17.78), (-6.35, -34.29), (21.59, -34.29)]
RB_POSTS = [(RB_BC[0] - px, py) for px, py in UNO_HOLES]          # 换成底板正面坐标
ULN_C = (35.26, 0.0)                               # ULN2003 驱动板中心（底板正面坐标）

def write_stl(m, name):
    mesh = m.to_mesh(); v = np.asarray(mesh.vert_properties)[:, :3]; f = np.asarray(mesh.tri_verts)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    n = np.cross(b - a, c - a); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    if name in CHANGED:
      with open(os.path.join(PRINT, name + '.stl'), 'wb') as fh:
        fh.write(name.encode()[:80].ljust(80, b' ')); fh.write(struct.pack('<I', len(f)))
        data = np.zeros(len(f), dtype=[('n', '<f4', 3), ('a', '<f4', 3), ('b', '<f4', 3), ('c', '<f4', 3), ('x', '<u2')])
        data['n'], data['a'], data['b'], data['c'] = n, a, b, c
        fh.write(data.tobytes())
    os.makedirs(WEB, exist_ok=True)                                   # 网页用的 ASCII 副本（.stl.txt）
    g = lambda v: ' '.join('%.5g' % x for x in v)
    with open(os.path.join(WEB, name + '.stl.txt'), 'w') as fh:
        fh.write(f'solid {name}\n')
        for k in range(len(f)):
            fh.write(f'facet normal {g(n[k])}\n outer loop\n  vertex {g(a[k])}\n  vertex {g(b[k])}\n  vertex {g(c[k])}\n endloop\nendfacet\n')
        fh.write(f'endsolid {name}\n')
    bb = m.bounding_box()
    return name, len(f), tuple(round(bb[i + 3] - bb[i], 1) for i in range(3)), round(m.volume() / 1000, 1)

def loc_back(p):   # 底板正面坐标 → 从背后看（后盒打印坐标）
    return (-p[0], p[1])

def rear_box():
    H, R, W = 39.65, RB_R, 2.0
    m = cyl(R, H) - cyl(R - W, H, 3)
    m -= cyl(10.8 / 2, 5, -1)                                          # 螺纹管
    for a in (90, 210, 330):                                           # 防转：M3×12 自攻螺丝从底板正面拧进来
        x, y = loc_back(pol(a, 40)); m += cyl(4, 6, 3, x, y); m -= cyl(S6T, 9, -1, x, y, seg=24)
    for p in RB_POSTS:                                                 # 洞洞板立柱（顶面 = 洞洞板背面 z −20）+ Ø2.8 定位销插进 Uno 安装孔，热熔胶固定
        x, y = loc_back(p); m += cyl(3.5, 10.65, 3, x, y); m += cyl(1.4, 2.4, 13.65, x, y, seg=24)
    x, y = loc_back(ULN_C); m += box(24, 18, 11.65 - 3, x, y, z0=3)    # ULN2003 垫块：顶面 z −18，贴 2 mm 泡棉胶后板底在 −20
    for a in (0, 120, 240):                                            # 后盖螺丝座 + 45° 支撑锥
        x, y = pol(a, R - W - 3.5)
        m += (cyl(4, 10, H - 10, x, y) + M.cylinder(7.7, 0.01, 4, SEG).translate((x, y, H - 17.7))) ^ cyl(R - .2, H)
        m -= cyl(S6T, 8.5, H - 8, x, y, seg=24)                         # 后盖 #6×3/8" 自攻底孔，深 8
    for a in (45, 90, 180):                                            # 走线缺口（贴底板一侧）
        b = 180 - a
        m -= box(12, 10, 6, *pol(b, R - 3), z0=-1, rz=b + 90)
    b = 180 - USB_A                                                    # USB 线缺口：从后盖一侧开口，宽 7、深 17，底部圆弧
    cut = M.cube((8, 7, 17), True).translate((0, 0, 8.5)) + M.cylinder(8, 3.5, 3.5, 32, True).rotate((0, 90, 0))
    m -= cut.translate((R - 1, 0, H - 17)).rotate((0, 0, b))
    return m

def rear_cover():
    m = cyl(RB_R, 2)
    for a in (0, 120, 240): m -= cyl(S6C, 4, -1, *pol(a, RB_R - 2 - 3.5))
    for i in range(-3, 4): m -= box(2.4, 24, 4, x=i * 7, y=0, z0=-1)     # 散热槽
    return m

def front_base():
    m = cyl(FB_R, 2.5) - cyl(10.8 / 2, 5, -1)
    for a in (90, 210, 330):                                           # 3 根螺丝柱（朝前），M3 自攻底孔
        x, y = pol(a, FB_R - 6); m += cyl(4, 6, 2.5, x, y); m -= cyl(S6T, 6.5, 2.5, x, y, seg=24)
    return m

def front_cap():
    H = 19.5
    m = cyl(FB_R, H) - cyl(FB_R - 2, H, 2)
    m += cyl(22, 3, 2) - cyl(20.4, 4, 1.5)                             # 扬声器定位圈
    for a in (90, 210, 330):                                           # 沉头 M3×16 从正面穿到底座的热熔螺母
        x, y = loc_back(pol(a, FB_R - 6)); m += cyl(4, H - 8, 2, x, y)
        m -= cyl(S6C, H, -1, x, y); m -= M.cylinder(1.8, 3.5, S6C, SEG).translate((x, y, -.001))   # #6 沉头
    holes = []
    for i in range(-6, 7):
        for j in range(-6, 7):
            x, y = i * 3.6 + (j % 2) * 1.8, j * 3.12
            if math.hypot(x, y) < 18: holes.append(cyl(1.25, 4, -1, x, y, seg=16))
    m -= _u(holes)
    return m

def v_idler():
    prof = [(6.475, 0), (10, 0), (10, 1.09), (8, 3.09), (8, 6.49), (9.71, 8.2), (4.6, 8.2), (4.6, 5.6), (5.5, 5.6), (5.5, 5), (6.475, 5)]
    return M.revolve(CS([prof]), SEG)

# v6.2 驱动槽轮：前挡边 + O 型圈凸台 + 长轴套一体打印（前面贴床），后挡圈单独打印、套在轴套上粘到凸台台阶上。
# 下面的 z 是“世界 z”（底板正面 = 0，地图盘 4.0 … 7.175），打印件局部 z = DW_FRONT − 世界 z（前面贴床）。
DW_FRONT, DW_BACK = 9.3, 0.6          # 前挡边正面、后挡圈背面（离底板 0.6）
DW_CH0, DW_CH1 = MAPC - 1.7, MAPC + 1.7   # 槽宽 3.4（地图盘 3.175，两边各约 0.11）
DW_ROOT, DW_WALL, DW_RIM = 7.2, 10.6, 12.0   # O 型圈槽底半径（内径 14 → 撑大约 3%），直槽壁到 r10.6，挡边外半径（Ø24）
DW_FLARE = 0.8                        # 直壁以外每边张开 0.8（喇叭口，方便盘边滑进去）
def drive_wheel(sleeve_end, bore):
    """本体：前挡边（带喇叭口）+ 凸台 r7.2（O 型圈坐在上面）+ Ø8 长轴套。前挡边正面贴床打印，无悬空。"""
    L = lambda zw: DW_FRONT - zw
    prof = [(0, L(DW_FRONT)), (DW_RIM - .5, L(DW_FRONT)), (DW_RIM, L(DW_FRONT) + .5), (DW_RIM, L(DW_CH1 + DW_FLARE)),
            (DW_WALL, L(DW_CH1)), (DW_ROOT, L(DW_CH1)), (DW_ROOT, L(DW_CH0)), (0, L(DW_CH0))]
    m = M.revolve(CS([[(r, z) for r, z in prof]]), SEG)
    m += cyl(4, L(sleeve_end) - L(DW_CH0), L(DW_CH0))                  # 长轴套 Ø8：从槽的后壁一直到穿过底板
    m -= bore(L(sleeve_end) + 2)
    return m
def drive_flange():
    """后挡圈：平放打印（背面贴床），喇叭口朝上。套在长轴套上，前面顶住凸台台阶，AB 胶粘住。"""
    t = DW_CH0 - DW_BACK
    prof = [(4.15, 0), (DW_RIM - .5, 0), (DW_RIM, .5), (DW_RIM, t - DW_FLARE), (DW_WALL, t), (4.15, t)]
    return M.revolve(CS([prof]), SEG)

def drive_hub(sleeve, bore):
    m = cyl(8, 5) - (cyl(8.5, 3, 1) - cyl(7, 3, 1))                   # 轮毂 + O 型圈槽
    m += cyl(4, sleeve, 5)
    m -= bore(sleeve + 7)
    return m
def bore_round(h): return cyl(4.1 / 2, h, -1, seg=32)
def bore_dd(h): return cyl(5.15 / 2, h, -1, seg=48) ^ box(3.15, 6, h, z0=-1)

def bracket(kind='byj'):
    m = M.extrude(CS.square((40, 24), True).offset(4, circular_segments=24), 3).translate((0, 4, 0))
    m -= cyl(5, 5, -1)
    for sx in (-17.5, 17.5): m -= cyl(2.1, 5, -1, sx, 8)
    m -= cyl(M3C, 5, -1, 18, 0); m -= cyl(1.25, 5, -1, -18, 0)
    return m

def _arc(cx, cy, r, a0, a1, n=10):
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def round_box(x0, x1, y0, y1, z0, z1, R, r):
    """v6.4 圆角方块：俯视是圆角矩形（角半径 R），上下所有棱再倒 r 的圆角（8 个圆环取凸包）。"""
    tor = M.revolve(CS.circle(r, 32).translate((R - r, 0)), 48)
    pts = [(x, y, z) for x in (x0 + R, x1 - R) for y in (y0 + R, y1 - R) for z in (z0 + r, z1 - r)]
    return M.batch_hull([tor.translate(p) for p in pts])
def round_rod(length, rad, fil, seg=40):
    """v6.4 沿 +z 的实心圆柱，末端（z = length）外棱倒 fil 的圆角。"""
    prof = [(0, 0), (rad, 0), (rad, length - fil)] + _arc(rad - fil, length - fil, fil, 0, 90)[1:] + [(0, length)]
    return M.revolve(CS([prof]), seg)

def annular_sector(r0, r1, a0, a1, h, z0, n=24):
    pts = [pol(a0 + (a1 - a0) * i / n, r1) for i in range(n + 1)] + [pol(a1 - (a1 - a0) * i / n, r0) for i in range(n + 1)]
    return M.extrude(CS([pts]), h).translate((0, 0, z0))

def tower():
    """v6：底座 Ø36 → 锥 → 顶部 Ø27。M8-40 法兰螺栓从上往下穿（轴套 → 塔座），拧进底部卡住的 M8 螺母。
    唱臂霍尔在 A_ON−90°、R9.6（被轴套法兰盖住一部分，PLA 不挡磁场）；线从竖孔下到底面槽，沿 R15.5 弧形槽走到底板 Ø4 孔。
    限位块挡住后管套：唱臂往地图方向推到底就停在播放位置。"""
    H = TOWER_H
    m = cyl(TOWER_FOOT_R, 4) + M.cylinder(6, TOWER_FOOT_R, TOWER_TOP_R, SEG).translate((0, 0, 4)) + cyl(TOWER_TOP_R, H - 10, 10)
    a = A_ON * D2R; ca, sa = math.cos(a), math.sin(a)
    # 限位块：在唱臂局部坐标里 x −19.5…−15、y 4.95…9（后管套的“减角度”一侧），转到 A_ON
    m += M.cube((4.5, 4.05, STOP_TOP), True).translate((-17.25, 6.975, STOP_TOP / 2)).rotate((0, 0, A_ON))
    m -= cyl(8.4 / 2, STOP_TOP + 2, -1, seg=48)                         # M8 螺栓孔
    m -= hexprism(13.3, 7.8, -1)                                       # 底部 M8 螺母槽
    for ang in (0, 120, 240): m -= cyl(S6T, 9, -1, *pol(ang, 11), seg=24)  # #6×1/2" 自攻，从底板背面拧进来
    hx, hy = pol(A_HALL, ARM_MAG_R)
    ah = A_HALL * D2R; tx, ty = -math.sin(ah), math.cos(ah)            # 切向（朝 A_ON 那边）
    # v6.1 磁吸定位：霍尔正下方埋一颗 M3 碳钢螺母；唱臂到播放位置时枢轴套底面的磁铁正好在它上方 → 轻轻吸住
    nz = H - 1.6 - DET_GAP - DET_T
    m -= M.cylinder(H + 1 - nz, DET_AF / math.sqrt(3), DET_AF / math.sqrt(3), 6).rotate((0, 0, A_HALL + 30)).translate((hx, hy, nz))  # 六角槽（一个平面朝外），从顶面开口
    m -= box(4, 3, 2, hx, hy, H - 1.6, rz=A_HALL)                      # 霍尔槽（4 径向 × 3 切向，深 1.6），引脚朝切向
    lx_, ly_ = hx + tx * LEAD_OFF, hy + ty * LEAD_OFF
    m -= box(3.2, LEAD_OFF, 2, hx + tx * LEAD_OFF / 2, hy + ty * LEAD_OFF / 2, H - 1.6, rz=A_HALL)   # 顶面引脚槽
    m -= cyl(1.5, H + 2, -1, lx_, ly_, seg=20)                         # 霍尔引脚竖孔 Ø3，直通底面
    a_lead = math.degrees(math.atan2(ly_, lx_)); r_lead = math.hypot(lx_, ly_)
    m -= box(15.5 - r_lead + 1.75, 3.5, 3.5, *pol(a_lead, (15.5 + r_lead) / 2 + .4), z0=-1, rz=a_lead)   # 底面径向槽
    m -= annular_sector(15.5 - 1.75, 15.5 + 1.75, a_lead, A_ON, 3.5, -1)  # 底面弧形槽 R15.5 → 底板穿线孔
    lx, ly = pol(A_ON, 15.5); m -= cyl(2.5, 12, -1, lx, ly, seg=24)     # 唱针灯线缺口 Ø5（从底座外侧下到底板 Ø4 孔）
    return m

def arm_bushing():
    """打印轴套：法兰朝下打印。外径 11 是唱臂的转动面；比枢轴套高 0.2 mm，螺栓压紧后枢轴套仍能转。"""
    m = cyl(BUSH_FL, BUSH_FT) + cyl(BUSH_OD, BUSH_FT + 10.2)
    return m - cyl(8.4 / 2, 20, -1, seg=48)

def arm_hub():
    """v6：Ø27 × 10 + 两侧 Ø10 管套。前管套里 Ø4 线腔 + Ø3 竖孔（唱针灯的线从这里往下垂）；磁铁坑在 (0, −9.6)。"""
    xc = lambda x0, x1, r: M.cylinder(x1 - x0, r, r, 40).rotate((0, 90, 0)).translate((x0, 0, 5))
    # v6.4：枢轴套顶面外棱倒 R2.5 圆角，底面外棱 R0.6（底面要贴轴套法兰、磁铁坑离外缘只有 0.8）；两侧管套外端倒 R1.5
    prof = [(0, 0), (HUB_R - .6, 0)] + _arc(HUB_R - .6, .6, .6, -90, 0, 6)[1:] + [(HUB_R, 10 - 2.5)] + _arc(HUB_R - 2.5, 10 - 2.5, 2.5, 0, 90, 12)[1:] + [(0, 10)]
    m = M.revolve(CS([prof]), SEG)
    m += round_rod(SLV_F, SLV_R, 1.5).rotate((0, 90, 0)).translate((0, 0, 5))
    m += round_rod(SLV_B, SLV_R, 1.5).rotate((0, -90, 0)).translate((0, 0, 5))
    m -= cyl(HUB_BORE, 12, -1, seg=64)
    m -= cyl(6.2 / 2, 3.2, -1, 0, -ARM_MAG_R, seg=32)                  # 磁铁坑：Ø6.2 深 2.2，磁铁和底面齐平
    m -= xc(FT_STOP, SLV_F + 1, 6.15 / 2)                              # 前段臂管
    m -= xc(-SLV_B - 1, -TUBE_IN, 6.15 / 2)                            # 后段臂管
    m -= xc(13.0, FT_STOP + .5, 2.0)                                   # 线腔 Ø4
    m -= cyl(1.5, 6, -1, WIRE_R, 0, seg=20)                            # 出线竖孔 Ø3
    return m

STYLUS_GAP = 2.5   # v6.3：打印唱针针尖离地图盘的距离（原来 1.5；枢轴最多可歪约 0.57°，针尖可能下沉约 1 mm，再加盘面不平，1.5 不够保险）
TIP_R = 1.0        # v6.3：针尖改成 Ø2 半球（原来是 Ø1.2 平头）
def headshell():
    """v6：唱头 + 打印唱针一体，唱针前面埋一颗 5 mm 草帽 LED 朝下照。倒过来打印：唱头顶面贴床，唱针和 LED 孔朝上。
    局部坐标：唱针在 x=0；臂管从 −11 插到 −1；LED 在 +5.5；LED 引脚经 Ø3.5 通道进臂管。"""
    zh = TOWER_H + BUSH_FT                                             # 唱头底面高度（= 枢轴套底面）
    L = zh - (MAPC + DISC_T / 2 + STYLUS_GAP)                          # 唱针伸出唱头底面的长度
    # v6.4：主体改成圆角方形（俯视角 R4，上下棱 R2），后端加一个 Ø9 管口圆台包住碳管，外端倒 R1.5
    m = round_box(-HS_BACK + 3, HS_FRONT, -6, 6, 0, 10, 4.0, 2.0)
    m += round_rod(HS_BACK - 5, 4.5, 1.5).rotate((0, -90, 0)).translate((-5, 0, 5))
    m -= M.cylinder(HS_BACK - HS_TUBE_END + .1, 6.15 / 2, 6.15 / 2, 32).rotate((0, 90, 0)).translate((-HS_BACK - .1, 0, 5))
    m -= cyl(6.1 / 2, 7.0, -1, LED_X, 0, seg=40)                       # LED 孔 Ø6.1 深 6（草帽 LED 带法兰 Ø5.8）
    m -= M.cylinder(LED_X + 1.5, 1.75, 1.75, 24).rotate((0, 90, 0)).translate((-1.5, 0, 5))   # 引脚通道 Ø3.5 → 臂管
    m += M.cylinder(L + 0.5 - TIP_R, TIP_R, 2.0, 32).translate((0, 0, -L + TIP_R))   # 圆锥唱针：根部 Ø4 → Ø2
    m += M.sphere(TIP_R, 32).translate((0, 0, -L + TIP_R))            # 针尖 Ø2 圆球（最低点离地图盘 STYLUS_GAP）
    return m.rotate((180, 0, 0)).translate((0, 0, 10))

def counterweight():
    m = M.sphere(15, SEG) ^ M.cube((26, 40, 40), True)                  # 两端削平（x = ±13）
    m -= M.cylinder(11, 6.15 / 2, 6.15 / 2, 32).rotate((0, 90, 0)).translate((2.9, 0, 0))   # 管孔，深 10
    m -= M.cylinder(15, 15.2 / 2, 15.2 / 2, 48).rotate((0, -90, 0)).translate((0.9, 0, 0))  # 螺母腔，深 14
    return m.rotate((0, 90, 0)).translate((0, 0, 13))                 # 管孔一面朝下打印

def arm_rest():
    zt = TOWER_H + 1.6 + 5 + 0.3                                       # 臂管中心高度 + 0.3 间隙
    # v6：托槽往枢轴方向（局部 −x）偏 5 mm；打印件上 −x 那头长、+x 那头短，长的一头朝枢轴
    m = cyl(8, 2) + cyl(4, TOWER_H - 2, 2) + box(12, 9, 7, x=-REST_SHIFT, z0=TOWER_H)
    m -= M.cylinder(14, 6.6 / 2, 6.6 / 2, 32).rotate((0, 90, 0)).translate((-7 - REST_SHIFT, 0, zt))   # U 形托槽
    m -= box(14, 6.6, 3, x=-REST_SHIFT, z0=zt)
    m -= cyl(S6T, 9, -1, seg=24)                                       # #6×1/2" 自攻，从底板背面拧进来
    return m

if __name__ == '__main__':
    plate(); map_disc()
    byj_sleeve = (MAPC - 2.5) + PL_T + 1.5
    parts = [
        ('01_rear_box', rear_box(), 1), ('02_rear_cover', rear_cover(), 1),
        ('03_front_base', front_base(), 1), ('04_front_cap', front_cap(), 1),
        ('05_v_idler', v_idler(), 2),
        ('06_drive_wheel_28BYJ', drive_wheel(MAPC - 2.5 - byj_sleeve, bore_dd), 1), ('06b_drive_flange', drive_flange(), 1),
        ('07_bracket_28BYJ', bracket('byj'), 1),
        ('08_tonearm_tower', tower(), 1), ('09_arm_hub', arm_hub(), 1),
        ('10_headshell', headshell(), 1), ('11_counterweight', counterweight(), 1), ('12_arm_rest', arm_rest(), 1),
        ('13_arm_bushing', arm_bushing(), 1),
    ]
    rows = []
    for name, m, q in parts:
        n, tri, size, vol = write_stl(m, name); rows.append((n, q, size, vol, m.genus()))
    for r in rows: print(r)
    print('front tube', round(ARM_L - HS_TUBE_END - FT_STOP, 1), 'rear tube', round(43 - TUBE_IN, 1),
          'stylus', round(TOWER_H + BUSH_FT - (MAPC + DISC_T / 2 + STYLUS_GAP), 2),
          'sleeve', round(byj_sleeve, 2), 'rest', [round(v, 1) for v in REST], 'idlerR', IDL_MAP_R, 'A_ON', round(A_ON, 1))
    print({k: tuple(round(x, 1) for x in v) if isinstance(v, tuple) else v for k, v in ST_M.items()})
