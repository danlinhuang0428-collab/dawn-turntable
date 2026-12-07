鸟形前盒 v9（2026-12-05）：顶部更圆，减少顶面的填充线条纹
- front_bird_cap_v9_round.stl  罩子：Q 2 → 1.5（顶部不那么平），总高 22 → 23.4 mm
- front_bird_base_v9.stl       底座：配套新罩子（定位立柱高度跟着变了，要和新罩子一起打）
- front_bird_form_v9_round_solid.stl  只有外形的实心体（参考用）
为什么改：顶部坡度 < 2.7° 的地方每层露出的环比 4 圈墙宽，切片会用顶面填充线补，丝光料上看得出条纹。
  这块面积 823 → 约 340 mm²（−60%）。
为什么加高 1.4 mm：Ø40×12 喇叭正面要顶到约 18.4 mm，顶变圆后 R20 处内顶会变低；
  加到 23.4 后各半径的内顶都 ≥ v4（R19 处 19.13 vs 19.03 mm）。
其他（波浪孔 80%、定位销、卡扣、壁厚 2）同 v4。
检查：罩子、底座水密；干涉 0。
重建：cd src && python outline.py && Q=1.5 HT=23.4 python smooth_form.py form_round.stl && python parts4.py
对比图：compare_v4_vs_v9_round.png（上 v4，下 v9）
