# Dawn Chorus · 黎明鸟鸣（ESP32 Feather V2）

> **放进唱片机仓库的版本**：引脚已改成和唱片机洞洞板一致（BCLK 33、LRC 32、DIN 27，开关改到 A5 / GPIO4，唱片机上 A5 是唱臂霍尔）。原版引脚是 BCLK 14、LRC 32、DIN 33、开关 27。

打开开关后，持续播放**此刻正处于黎明**的地区的真实鸟鸣（BirdWeather 全球监测站的录音）。每段录音在板子上都要经过筛选、降噪、裁剪和响度统一，输出的鸟鸣连续、音量一致，杂音尽量少。

## 1. 模型调研结论（为什么不在板子上跑神经网络）

| 方案 | 结论 |
|---|---|
| **BirdNET**（BirdWeather 背后用的就是它） | V2.4 TFLite 模型约 51.7 MB，ESP32 只有 8 MB Flash / 2 MB PSRAM，放不下。**但 BirdWeather 已经在每台监测站上跑过 BirdNET**，API 直接给出每次检测的置信度和鸟鸣在文件里的起止时间（`startTime/endTime`）。本项目直接用这些结果做“是不是鸟”的判断和粗裁剪，相当于免费用上了 BirdNET。 |
| TinyChirp / Edge Impulse bird detector / Edge-Bird | 能在 MCU 上跑的微型模型，但只能识别单一物种或做“有/无鸟”二分类，而且多面向 ESP32-S3（带向量指令）。对全球多物种录音帮助不大。 |
| 神经网络降噪（如 RNNoise） | 都是为**人声**训练的，会把鸟鸣当噪声一起压掉；没有找到适合 ESP32 的开源鸟鸣降噪模型。 |
| **谱门限降噪**（Python `noisereduce` 的做法，生物声学最常用） | ✅ 采用。我用 C++ 重写了轻量版：每段录音约 130 KB 直方图内存，不依赖任何模型文件。 |

## 2. 处理流程

```
BirdWeather GraphQL ──► 太阳位置算出“正在黎明”的经度带（按纬度分 5 带，每带 ≥ 15°=1 个时区）
   │                     → 每带一个地理框查询 → 用录音时刻的太阳高度精确复核（API 的地理框不太准）
   ▼
候选排序：BirdNET 置信度 ≥ 0.75、12 分钟内、站点/物种多样性、同一录音的多次检测合并
   ▼
下载 FLAC（3–15 s，48 kHz，16/24-bit，单/双声道都支持）
   ▼  clip_processor.cpp（ESP32 与电脑共用同一份代码）
预扫描峰值 → 前置增益（很多录音电平只有 -90 dBFS）→ 混单声道 → 抗混叠 + 重采样 24 kHz → 250 Hz 高通
→ STFT 第 1 遍：每个频点统计 40% 分位作为噪声底
→ STFT 第 2 遍：软阈值谱门限（噪声压低 30 dB，快起慢落，避免“音乐噪声”）
→ 质量判定：降噪前 SNR < 6 dB、降噪后鸟鸣/背景 < 16 dB、活动帧 < 10%、宽带噪声(风雨)、削波 → 丢弃
→ 裁剪：在 BirdNET 检测窗 ±1 s 内找真正的鸟鸣起止，前留 0.2 s、后留 0.45 s，最长 8 s
→ 段间扩展器（鸟鸣之间再压 12 dB）→ 响度统一：只按有鸟鸣的帧算 RMS，目标 -20 dBFS + tanh 软限幅
   ▼
播放队列（环形缓冲，相邻片段 0.35 s 交叉淡化）→ I2S → MAX98357A → 喇叭
   └ 处理跟不上 / 黎明地区暂时没数据时：从最近片段缓存补位（几分钟前的黎明鸟鸣），保证不断档
```

**黎明的定义**：录音时刻太阳高度角在 -6°（民用晨光开始）到 +10°（日出后约 45 分钟）之间，且在上午。数据太少时自动放宽到 (-8°, +18°)，再到 (-10°, +28°)。在高纬冬季，“黎明”最长算 2 小时。

## 3. 电脑上的验证结果（24 段真实录音，2026-12-03 澳大利亚东部黎明）

- 通过 14 段、拒绝 10 段（主要是远处模糊、底噪大或持续虫鸣盖住的录音）。
- 输出响度：**-19.5 ~ -23.6 dBFS**（±2 dB 以内）。鸟鸣间隙的背景约 **-50 ~ -71 dBFS**。
- 试听 `samples/`：`处理后_连续播放示例.wav` 是模拟板子连续播放的 50 秒；另有处理前后对比，以及一张频谱图（上为处理前，下为处理后，红线是 BirdNET 检测窗，青线是最终裁剪范围）。注：“处理前”文件已经过前置增益和高通，方便对比。

在电脑上复现（无需板子）：

```bash
cd tools && clang++ -O2 -std=c++17 -o test_dsp test_dsp.cpp ../src/clip_processor.cpp
./test_dsp out_dir < list.txt   # 每行：flac路径 start秒 end秒 标签
```

## 4. 硬件接线

| Feather V2 | 接到 |
|---|---|
| GPIO33 | MAX98357A **BCLK** |
| GPIO32 | MAX98357A **LRC** |
| GPIO27 | MAX98357A **DIN** |
| 3V / GND | MAX98357A **Vin / GND**（音量大可接 USB 5V） |
| A5（GPIO4）↔ GND | 拨动开关（闭合 = 播放） |
| 板载按键 GPIO38 | 按一下也能切换开/关 |

喇叭接 MAX98357A 的 +/-（4–8 Ω，3 W 以内）。引脚都在 `src/config.h` 里，可以改。

## 5. 烧录

1. 把 `src/secrets_example.h` 复制成 `src/secrets.h`，填好 Wi-Fi（我已复制了一份占位版本，直接改即可）。
2. 用 PlatformIO（VS Code 插件或命令行）：

```bash
~/.platformio/penv/bin/pio run -t upload
```

```bash
~/.platformio/penv/bin/pio device monitor
```

串口会打印每一段：物种、经纬度、录音时太阳高度、几分钟前录的、增益、下载/处理耗时、队列长度。

## 6. 可调参数

- `src/config.h`：音量、交叉淡化时长、黎明高度角窗口、置信度下限、最大录音年龄等。
- `src/clip_processor.h` 的 `ProcessParams`：降噪强度（`gateThreshDb`、`floorDb`）、拒绝门槛（`minPostSnrDb` 越高越干净、但可播的越少）、目标响度。

## 7. 内存与限制

- PSRAM 占用约 1.7 MB / 2 MB：FLAC 下载缓冲 360 KB、处理缓冲 480 KB、噪声直方图 130 KB、播放队列 6 s、片段缓存 448 KB。
- **还没在真板子上测过处理速度**：电脑上每段 10–27 ms，估计 ESP32 上每段 1–3 s，加上下载 1–3 s。如果串口里经常出现“从缓存补位”，可以把 `minPostSnrDb` 调低一点（被拒的少了，新片段就多），或者把 `MAX_FLAC_BYTES` 调小（只要短录音）。
- HTTPS 用 `setInsecure()`（只读公开数据，省去维护根证书）。
- BirdWeather 的限制：一个请求最多 3 个 `detections` 字段；`period` 用 `minute` 单位时 `totalCount` 会返回 0，所以统一用 `hour` 查询，再在本地按时间过滤。
- 黎明线经过太平洋/大西洋时，附近站点很少，程序会自动放宽窗口，必要时用缓存补位。

## 参考

- [BirdWeather API](https://app.birdweather.com/api/) · [birdweatheR 入门](https://brentpease1.github.io/birdweatheR/articles/getting-started.html)
- [BirdNET-Analyzer 模型说明](https://birdnet-team.github.io/BirdNET-Analyzer/models.html) · [BirdNET ONNX（模型体积）](https://huggingface.co/justinchuby/BirdNET-onnx/tree/main)
- [TinyChirp（arXiv 2407.21453）](https://arxiv.org/html/2407.21453v2) · [Edge-Bird](https://www.hackster.io/taifur/edge-bird-ml-based-bird-identifier-habitat-monitor-a97ef4) · [Bird Detector ESP32（Edge Impulse）](https://studio.edgeimpulse.com/public/806211/live)
- [dr_flac](https://github.com/mackron/dr_libs)（公有领域 / MIT-0，FLAC 解码）
