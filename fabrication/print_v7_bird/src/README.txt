前盒鸟形外形 v1（只有外形，实心，未开孔 / 未分底座）
比例：参考图灰圆 = Ø40 喇叭（335 px → 40 mm，0.1194 mm/px），中心 = 底板中心
外形：底面平（z=0，对应原前盒底座背面 z≈10），直壁 4 mm + Poisson 充气鼓起 18 mm，最高 22 mm（同原前盒总高）
重建：python outline.py → G=0.4 python build.py 4 18 2 out.stl   （参数：直壁高 鼓起高 平顶程度）
依赖：numpy scipy scikit-image trimesh pillow

---- v2（2026-12-03）：挖空 + 分底座 + 螺丝柱（仍无喇叭定位圈、无透声孔）
front_bird_cap_v2.stl  罩子：外形同 v1，壁厚 2，背面敞开，3 个沉头孔 + 内凸台（凸台底面在 z≈16.2–16.7）
front_bird_base_v2.stl 底座：2.5 厚，嵌在罩子里（离内壁 0.25），中心 Ø10.8 管孔，3 根 Ø8 立柱顶住凸台，Ø2.9 底孔
螺丝柱位置 (5.6,26.6) (-18.4,-19.8) (1.2,-27.0)；#6×3/4" 沉头从正面拧，螺尖离底座背面约 1.6–2.2
重建：G=0.4 python parts.py（需要 inside.npy，先跑 outline.py）

---- v3（2026-12-04）：波浪透声孔 + 卡扣连接，正面无螺丝孔
front_bird_cap_v3.stl  罩子：7 条波浪槽（槽宽 2，竖直切穿，约 420 mm²）；3 个定位盲孔 Ø6.4 深 6；内壁底部 3 处卡槽
front_bird_base_v3.stl 底座：3 根 Ø8 立柱 + Ø6 定位销；边缘 3 片 14 mm 弹片，外侧 0.85 凸点（45° 导入）
波浪参数在 waves_reg.py（角度 70°、U 宽 6、起伏 4.2、列距 9.2，按 user_wave_sketch.png 排列）
重建：python outline.py → G=0.3 python parts3.py（脚本里会剩一小片翅膀尖底座碎片，取最大实体即可）

---- v3.1（2026-12-04）：波浪整体缩到 80%（WSCALE=0.8），只改罩子
front_bird_cap_v3.1_waves80.stl  波浪全部在喇叭圈内（最远 R18.8），开孔约 338 mm²，槽宽仍 2，槽间最窄 2.0
底座不变，继续用 front_bird_base_v3.stl
要回到 v3 的大小：WSCALE=1.0

---- 修正（2026-12-04）
parts3.py 里卡扣的切口条带原来没有限制长度，会沿法线穿到鸟身另一侧：底座尾巴缝附近多出一串针孔、上翅膀尖底座断开、罩子另一侧内壁被误切浅槽。
已加 near（只在卡扣点 11 mm 内生效）。front_bird_cap_v3.1_waves80.stl 和 front_bird_base_v3.stl 已用修正后的结果覆盖，并用 manifold simplify(0.01) 减面
（罩子 genus 7 = 7 条波浪孔，底座 genus 1 = 中心孔，装配干涉 0）。front_bird_cap_v3.stl（大波浪）是修正前的，不要用。
网页预览：fabrication/web/front_bird_cap.stl.txt / front_bird_base.stl.txt（simplify 0.1 的 ASCII）
