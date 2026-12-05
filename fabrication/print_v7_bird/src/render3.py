import numpy as np, trimesh, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
from PIL import Image
from waves_reg import LINES, SLOT, slots
plt.rcParams['font.family']='PingFang SC'
cap=trimesh.load('bird_cap_v3.stl').simplify_quadric_decimation(face_count=160000)
base=trimesh.load('bird_base_v3.stl').simplify_quadric_decimation(face_count=60000)
def draw(ax, ms, el, az, lim=55, zc=11, L=(0.35,0.55,0.8)):
    L=np.array(L); L/=np.linalg.norm(L)
    for m,col in ms:
        sh=np.clip(m.face_normals@L,0,1)**0.8*0.72+0.28
        ax.add_collection3d(Poly3DCollection(m.vertices[m.faces],facecolors=np.c_[sh*col[0],sh*col[1],sh*col[2]],edgecolor='none'))
    ax.set_xlim(-lim,lim);ax.set_ylim(-lim,lim);ax.set_zlim(zc-lim,zc+lim);ax.set_box_aspect((1,1,1));ax.view_init(el,az);ax.axis('off')
W=(.96,.94,.9)
# 效果图
fig=plt.figure(figsize=(18,9))
ax=fig.add_subplot(1,2,1,projection='3d'); draw(ax,[(cap,W)],90,-90,lim=52); ax.set_title('正面',fontsize=15)
ax=fig.add_subplot(1,2,2,projection='3d'); draw(ax,[(cap,W)],38,-62,lim=48); ax.set_title('斜 45°',fontsize=15)
plt.tight_layout(); plt.savefig('effect_v3.png',dpi=80)
# 细节
fig=plt.figure(figsize=(18,13))
ax=fig.add_subplot(2,2,1)
im=np.asarray(Image.open('user_waves.png').convert('L')); K=0.0903
ext=[-50.8-62*K, -50.8+(im.shape[1]-62)*K, 51.4-(im.shape[0]-49)*K, 51.4+49*K]
ax.imshow(im,cmap='gray',extent=ext,alpha=.55)
s=slots()
for g in s.geoms: x,y=g.exterior.xy; ax.fill(x,y,color='#1d4fbf',alpha=.75)
ax.add_patch(plt.Circle((0,0),20,fill=False,ls='--',ec='#c44'))
ax.set_xlim(-30,32);ax.set_ylim(-28,30);ax.set_aspect('equal');ax.set_title('你的草图（灰）vs 规整后（蓝）· 红虚线 Ø40 喇叭',fontsize=13)
capr=cap.copy(); capr.apply_transform(trimesh.transformations.rotation_matrix(np.pi,[1,0,0]))
ax=fig.add_subplot(2,2,2,projection='3d'); draw(ax,[(capr,W)],40,-60,lim=50,zc=-11); ax.set_title('罩子内部：3 个定位盲孔 + 3 处卡槽',fontsize=13)
ax=fig.add_subplot(2,2,3,projection='3d'); draw(ax,[(base,(.74,.84,.95))],40,-60,lim=50); ax.set_title('底座：3 根定位销 + 3 片弹片卡扣',fontsize=13)
ax=fig.add_subplot(2,2,4)
for m,col in ((trimesh.load('bird_cap_v3.stl'),'#8a7f6a'),(trimesh.load('bird_base_v3.stl'),'#4a7fb0')):
    # 过左边卡扣 (-35.4,3.4)，沿法线方向剖
    n=np.array([0.65,0.76,0]); o=np.array([-35.4,3.4,0]); sec=m.section(np.cross(n,[0,0,1]),o)
    if sec is None: continue
    for e in sec.discrete:
        u=(e[:,:2]-o[:2])@n[:2]; ax.fill(u,e[:,2],color=col,alpha=.65,ec=col,lw=.5)
ax.set_xlim(-3,12);ax.set_ylim(-1,8);ax.set_aspect('equal');ax.grid(alpha=.3)
ax.set_xlabel('从外表面往里 (mm)');ax.set_ylabel('z (mm)');ax.set_title('卡扣剖面（左侧那一处）：底座凸点卡进罩子内壁的槽',fontsize=13)
plt.tight_layout(); plt.savefig('detail_v3.png',dpi=70)
