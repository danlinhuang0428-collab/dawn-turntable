鸟形前盒 v4（2026-12-05）：表面光滑版，给 Polymaker Pearl White 这类有光泽的料用
- front_bird_cap_v4_smooth.stl  罩子：去掉 4 mm 直壁，从底边到顶面是一条连续曲线（底边竖直切线）；
  波浪孔 80%、定位盲孔、内壁卡槽同 v3.1；壁厚 1.9–2.1 mm
- front_bird_base_v4.stl        底座：定位销 + 3 片弹片卡扣同 v3；板子外形按新内腔截面重新算过
- front_bird_form_v4_smooth_solid.stl  只有外形的实心体（参考用）
为什么更光滑：
- 轮廓：参考图像素轮廓 → 闭合五次样条（曲率连续）
- 外表面：贴着轮廓的三角网 + 有限元解 Poisson 充气，直接输出网格，不再经过体素/marching cubes
- 只有看不见的内腔还用体素，其余细节（波浪孔、销孔、卡扣）用 manifold 布尔运算
重建（任意空目录，带 bird.jpg）：
  python outline.py → python smooth_form.py form_smooth.stl → python parts4.py
  依赖：numpy scipy scikit-image trimesh shapely triangle manifold3d matplotlib pillow
渲染检查：Blender -b -P bl_render.py -- /abs/bird_cap_v4.stl /abs/out
