# 鸟叫检测模型（训练在电脑上，运行在 Feather 上）

需要：Python 3.10+；Mac 上还要 Xcode 命令行工具（`xcode-select --install`），因为脚本会把
板子上的同一份 C 代码（`../firmware/dawn_turntable/birddet.h`）编译成库来算特征。

```bash
cd ai
python3 -m pip install -r requirements.txt   # PyTorch CPU 版，约 300 MB
python3 fetch_clips.py                       # 下载 500 段 BirdWeather 黎明录音（约 125 MB）
python3 label_server.py                      # 浏览器打开 http://localhost:8765 标注
python3 train.py                             # 训练 → ../firmware/dawn_turntable/bird_model.h
python3 preview.py                           # 试听板子会怎么处理 → data/preview/
```

然后用 Arduino IDE 重新上传 `firmware/dawn_turntable/dawn_turntable.ino`。

| 文件 | 作用 |
|---|---|
| `fetch_clips.py` | 按板子的查询条件随机下载录音，去重，记下 BirdNET 的物种和时间窗口 |
| `label_server.py` + `label.html` | 本地标注工具：自动放大音量、画频谱图，J = 有鸟，F = 没有，K = 不确定 |
| `train.py` | 按台站 5 折交叉验证 → 选阈值 → 全量训练 → 导出 → 和 C 版逐个对比 |
| `preview.py` | 对每段录音跑一遍板子上的完整处理，输出 wav |
| `bd.py` / `birddet_host.c` | 调用板子上同一份 C 代码（解码、重采样、特征、CNN、剪辑） |

Windows：脚本需要一个 C 编译器（`cc`/`gcc`），最简单是在 WSL 里运行。
