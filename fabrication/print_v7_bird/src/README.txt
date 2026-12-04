前盒鸟形外形 v1（只有外形，实心，未开孔 / 未分底座）
比例：参考图灰圆 = Ø40 喇叭（335 px → 40 mm，0.1194 mm/px），中心 = 底板中心
外形：底面平（z=0，对应原前盒底座背面 z≈10），直壁 4 mm + Poisson 充气鼓起 18 mm，最高 22 mm（同原前盒总高）
重建：python outline.py → G=0.4 python build.py 4 18 2 out.stl   （参数：直壁高 鼓起高 平顶程度）
依赖：numpy scipy scikit-image trimesh pillow
