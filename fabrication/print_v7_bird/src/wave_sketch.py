import numpy as np, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from skimage import measure
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import unary_union
from shapely import affinity
PX=40/335.1; CX,CY=577.0,620.0
ins=np.load('inside.npy')
c=max(measure.find_contours(ins.astype(float),0.5),key=len)
bird=np.c_[(c[:,1]-CX)*PX, -(c[:,0]-CY)*PX]
W=1.8   # 槽宽 mm
POSTS=[(5.6,26.6),(-18.4,-19.8),(1.2,-27.0)]
def tilt(lines,deg): return [affinity.rotate(l,deg,origin=(0,0)) for l in lines]
def uwave(x0,x1,y,amp=2.2,per=5.0):              # A：连续 U 形（ɯɯ）
    x=np.linspace(x0,x1,200); ph=(x-x0)/per*np.pi
    return LineString(np.c_[x, y-amp*np.abs(np.sin(ph))])
def three(x,y0,y1,amp=2.6,per=6.0):              # B：竖向“3”字卷
    y=np.linspace(y0,y1,200); ph=(y-y0)/per*np.pi
    return LineString(np.c_[x+amp*np.abs(np.sin(ph)), y])
def crescent(cx,cy,r=3.0,a0=200,a1=340,rot=0):   # C：月牙
    a=np.radians(np.linspace(a0,a1,40)); l=LineString(np.c_[cx+r*np.cos(a),cy+r*np.sin(a)])
    return affinity.rotate(l,rot,origin=(cx,cy))
def march(cx,cy,w=7.0,h=3.6,n=2):                # D：“m”形拱
    pts=[]; 
    for k in range(n):
        a=np.radians(np.linspace(180,0,30)); xc=cx-w/2+w/n*(k+.5); r=w/n/2
        pts+=list(zip(xc+r*np.cos(a), cy+h*np.sin(a)))
    return LineString(pts)
def sweep(r0,a0,a1,cx,cy):                       # E：长弧羽线
    a=np.radians(np.linspace(a0,a1,80)); return LineString(np.c_[cx+r0*np.cos(a),cy+r0*np.sin(a)])
designs={}
designs['A  连续 U 形波（参考图 1）']=tilt([uwave(-14,10,11,3.4,6.0),uwave(-11,13,1.5,3.4,6.0),uwave(-6,12,-8,3.4,6.0)],-14)
designs['B  竖向 3 字卷（参考图 2）']=[three(-12,-7,9,3.6,6.5),three(-1,-13,13,3.6,6.5),three(10,-9,7,3.6,6.5)]
C=[]
for j,y in enumerate(np.arange(-13,15,7.0)):
    for x in np.arange(-16,17,8.5)+(j%2)*4.25:
        if np.hypot(x,y)<16.5: C.append(crescent(x,y,3.4,210,330,-12))
designs['C  月牙羽点（参考图 3 白色小点）']=C
D=[]
for j,y in enumerate(np.arange(-12,13,8.0)):
    for x in np.arange(-16,17,11.0)+(j%2)*5.5:
        if np.hypot(x,y+2)<15: D.append(march(x,y-2,8.4,4.0,2))
designs['D  m 形拱鳞（参考图 4）']=D
circ=Point(0,0).buffer(19.5)
designs['E  长弧羽线（参考图 3 深蓝线）']=[sweep(r,190,275,24,24).intersection(circ) for r in (18,25,32,39)]
fig,axs=plt.subplots(2,3,figsize=(21,15)); axs=axs.ravel(); axs[5].axis('off')
spk=Point(0,0).buffer(20)
for ax,(name,lines) in zip(axs,designs.items()):
    ax.fill(bird[:,0],bird[:,1],color='#dfe6f2',ec='#334',lw=1)
    ax.add_patch(plt.Circle((0,0),20,fill=False,ls='--',ec='#c44',lw=1))
    for p in POSTS: ax.add_patch(plt.Circle(p,4,color='#99a',alpha=.5))
    slots=unary_union([l.buffer(W/2,cap_style=1) for l in lines])
    for g in getattr(slots,'geoms',[slots]):
        x,y=g.exterior.xy; ax.fill(x,y,color='#1d4fbf')
    gs=list(getattr(slots,'geoms',[slots])); mind=min([gs[i].distance(gs[j]) for i in range(len(gs)) for j in range(i+1,len(gs))] or [99])
    a=slots.area; over=slots.intersection(spk).area
    ax.set_title(f'{name}\n槽宽 {W} mm · 开孔 {a:.0f} mm² · 槽间最窄 {mind:.1f} mm',fontname='PingFang SC',fontsize=12)
    ax.set_aspect('equal'); ax.set_xlim(-52,48); ax.set_ylim(-58,53); ax.axis('off')
fig.text(0.5,0.02,'正面视图 · 实际尺寸比例 · 红虚线 = Ø40 喇叭 · 灰点 = 现在的 3 个连接柱位置（改卡扣后会藏在里面）· 原圆形网罩开孔约 370 mm²',ha='center',fontname='PingFang SC',fontsize=12)
plt.savefig('waves.png',dpi=60,bbox_inches='tight')
