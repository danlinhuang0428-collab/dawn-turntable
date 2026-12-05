import numpy as np, trimesh, matplotlib
matplotlib.use('Agg'); import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
cap=trimesh.load('bird_cap.stl').simplify_quadric_decimation(face_count=70000)
base=trimesh.load('bird_base.stl').simplify_quadric_decimation(face_count=40000)
L=np.array([0.4,0.5,0.8]); L/=np.linalg.norm(L)
def draw(ax, ms, el, az, lim=56):
    for m,col in ms:
        sh=np.clip(m.face_normals@L,0,1)*0.7+0.3
        ax.add_collection3d(Poly3DCollection(m.vertices[m.faces],facecolors=np.c_[sh*col[0],sh*col[1],sh*col[2]],edgecolor='none'))
    ax.set_xlim(-lim,lim);ax.set_ylim(-lim,lim);ax.set_zlim(-lim+11,lim+11);ax.set_box_aspect((1,1,1));ax.view_init(el,az);ax.axis('off')
fig=plt.figure(figsize=(16,12))
ax=fig.add_subplot(2,2,1,projection='3d'); draw(ax,[(cap,(.95,.93,.88))],35,-60); ax.set_title('罩子 cap（正面）',fontname='PingFang SC')
capf=cap.copy(); capf.apply_transform(trimesh.transformations.rotation_matrix(np.pi,[1,0,0]))
ax=fig.add_subplot(2,2,2,projection='3d'); draw(ax,[(capf,(.95,.93,.88))],40,-60); ax.set_title('罩子内部（翻过来看）',fontname='PingFang SC')
ax=fig.add_subplot(2,2,3,projection='3d'); draw(ax,[(base,(.75,.85,.95))],35,-60); ax.set_title('底座 base + 3 根螺丝柱',fontname='PingFang SC')
# 剖面：x=1.2 平面（过上、下两根柱）
ax=fig.add_subplot(2,2,4)
cap0=trimesh.load('bird_cap.stl'); base0=trimesh.load('bird_base.stl')
for m,col in ((cap0,'#8a7f6a'),(base0,'#4a7fb0')):
    sec=m.section([1.2,0,0],[1,0,0])
    for e in sec.discrete: ax.fill(e[:,1],e[:,2],color=col,alpha=.6,lw=.6,ec=col)
import matplotlib.patches as P
ax.add_patch(P.Rectangle((-20,8),40,12,fill=False,ls='--',ec='r')); ax.text(0,14,'喇叭 Ø40×12',ha='center',fontname='PingFang SC',color='r',fontsize=9)
ax.add_patch(P.Rectangle((-5.15,-3),10.3,9.2,fill=False,ec='k',lw=.8)); ax.text(0,-6,'螺纹管',ha='center',fontname='PingFang SC',fontsize=9)
ax.set_aspect('equal'); ax.set_xlabel('y (mm)'); ax.set_ylabel('z (mm，0 = 底座背面)'); ax.grid(alpha=.3)
ax.set_title('剖面 x=1.2，过上下两根螺丝柱（灰=罩子，蓝=底座）',fontname='PingFang SC')
plt.tight_layout(); plt.savefig('parts.png',dpi=75)
