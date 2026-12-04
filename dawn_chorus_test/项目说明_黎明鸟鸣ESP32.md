# 黎明鸟鸣 Dawn Chorus：项目说明

> **放进唱片机仓库的版本**：引脚已改成和唱片机洞洞板一致（BCLK 33、LRC 32、DIN 27，开关改到 A5 / GPIO4，唱片机上 A5 是唱臂霍尔）。原版引脚是 BCLK 14、LRC 32、DIN 33、开关 27。

> 目标：打开开关后，ESP32 Feather V2 持续播放**此刻正处于黎明**的地区的真实鸟鸣。所有录音都要经过筛选、降噪、裁剪和音量统一，最后输出均匀、连续、尽量没有杂音的鸟鸣。允许播放的内容比实时晚几分钟，给预处理留时间。

- 项目文件夹：`Dawn_Chorus_ESP32/`
- 网页版（手机也能打开）：<https://danlinhuang0428-collab.github.io/dawn-chorus/>
- 网页源码仓库：<https://github.com/danlinhuang0428-collab/dawn-chorus>

---

## 1. 这次对话里做了什么

| 步骤 | 内容 | 结果 |
|---|---|---|
| 1 | 全网调研能在 ESP32 上用的开源鸟鸣模型 / 降噪模型 | 没有能在 ESP32 上直接跑的合适模型，改为“借用 BirdNET 的结果 + 轻量谱门限降噪”（见第 2 节） |
| 2 | 实测 BirdWeather GraphQL API（字段、限制、数据量） | 摸清了录音格式、检测时间窗、地理框的不准确之处、每个请求的字段上限（见第 3 节） |
| 3 | 写音频处理核心 `clip_processor`（纯 C++，电脑和 ESP32 共用） | 在电脑上用 24 段真实黎明录音调参，看频谱图、测响度 |
| 4 | 写 ESP32 固件：黎明经度带计算、API 拉取、下载、处理、I2S 播放 | PlatformIO 编译通过：RAM 19%，Flash 37.5% |
| 5 | 用固件拼出的同一条查询语句访问真实 API | 返回合法，能拿到当时澳大利亚东部的黎明录音 |
| 6 | 做网页版：把同一套算法移植成 JavaScript，在浏览器里实时处理和播放 | 本地测试通过，每段处理 60–85 ms，无报错 |
| 7 | 部署到 GitHub Pages，并在手机尺寸下测试 | 线上可用。手机宽度下没有横向溢出，测试时正在播放韩国的黎明鸟鸣 |

**还没做的**：在真实的 ESP32 板子上跑（处理速度、内存余量都只是估算），以及在真实手机上试听。

---

## 2. 模型调研结论

| 方案 | 能不能用 | 原因 |
|---|---|---|
| **BirdNET**（BirdWeather 背后用的模型） | ❌ 放不进板子 / ✅ 间接使用 | V2.4 TFLite 模型约 51.7 MB，ESP32 只有 8 MB Flash、2 MB PSRAM。但 BirdWeather 的每台监测站已经跑过 BirdNET，API 直接给出**置信度**和**鸟鸣在文件里的起止秒数**。程序直接用这两项做“是不是鸟”的判断和粗裁剪，相当于免费用上了 BirdNET |
| TinyChirp、Edge Impulse 鸟鸣检测、Edge-Bird | ❌ | 只能识别单一物种或做有/无鸟二分类，多数面向 ESP32-S3；对全球多物种录音帮助不大 |
| 神经网络降噪（如 RNNoise） | ❌ | 为人声训练，会把鸟鸣当噪声压掉 |
| **谱门限降噪**（Python `noisereduce` 的思路，生物声学最常用） | ✅ 采用 | 用 C++ 重写成轻量版：不需要模型文件，每段约 130 KB 统计内存 |

参考：[BirdWeather API](https://app.birdweather.com/api/) · [BirdNET-Analyzer 模型](https://birdnet-team.github.io/BirdNET-Analyzer/models.html) · [BirdNET ONNX（模型体积）](https://huggingface.co/justinchuby/BirdNET-onnx/tree/main) · [TinyChirp](https://arxiv.org/html/2407.21453v2) · [Edge-Bird](https://www.hackster.io/taifur/edge-bird-ml-based-bird-identifier-habitat-monitor-a97ef4) · [Bird Detector ESP32](https://studio.edgeimpulse.com/public/806211/live)

---

## 3. BirdWeather API 实测要点

- 接口：`POST https://app.birdweather.com/graphql`，**不需要密钥**，浏览器可以跨域访问（CORS 全开）。
- 录音（soundscape）是 **FLAC**：48 kHz，16 或 24 bit，单声道或立体声，长 3 / 9 / 15 秒，约 50–500 KB。
- 每条检测带 `soundscape.startTime / endTime`，即 BirdNET 认为鸟鸣所在的 3 秒窗口。同一段录音可能有多条检测（多个物种），程序会把它们合并。
- **一个请求最多 3 个 `detections` 字段**（用别名并行查多个地理框时要注意）。
- 地理框 `ne / sw` **只是粗筛**，会返回框外几十度的站点，所以程序一定要在本地用太阳位置复核。
- `period` 用 `minute` 单位时 `totalCount` 会是 0，所以统一用 `{count:1, unit:"hour"}`，再在本地按时间过滤。
- 数据量：澳大利亚东部黎明时，一小时内约 2.7 万条检测，足够用。黎明线经过太平洋、大西洋时会很少，需要放宽窗口。

---

## 4. 要烧进 ESP32 的程序

### 4.1 文件清单（`Dawn_Chorus_ESP32/`）

| 文件 | 作用 | 要不要改 |
|---|---|---|
| `platformio.ini` | 板子型号 `adafruit_feather_esp32_v2`、分区 `huge_app.csv`、依赖 ArduinoJson 7 | 一般不用 |
| `src/main.cpp` | 主程序：Wi-Fi、NTP 对时、开关检测、后台任务（选录音 → 下载 → 处理 → 推入播放队列）、串口日志 | 一般不用 |
| `src/config.h` | **所有可调参数**：引脚、音量、黎明窗口、置信度、缓冲大小 | 按需调整 |
| `src/secrets.h` | **Wi-Fi 名称和密码** | ✅ 必须填写 |
| `src/secrets_example.h` | secrets.h 的模板 | 不用 |
| `src/solar.h` | 太阳位置、黎明判定、“正在黎明”的经纬度框、时间解析 | 不用 |
| `src/birdweather.h/.cpp` | GraphQL 查询、JSON 流式解析、候选合并去重、FLAC 下载（复用 TLS 连接） | 不用 |
| `src/clip_processor.h/.cpp` | **音频处理核心**：解码、降噪、质量判定、裁剪、响度统一（参数在 `ProcessParams`） | 想改降噪强度时调整 |
| `src/audio_out.h/.cpp` | I2S 输出、环形播放队列（交叉淡化）、最近片段缓存（断档时补位） | 不用 |
| `src/dr_flac.h` | 第三方 FLAC 解码库（公有领域 / MIT-0，单头文件） | 不用 |
| `tools/test_dsp.cpp` | 电脑端测试程序：用同一份处理代码处理真实录音，输出 WAV 和频谱图 | 不烧进板子 |
| `web/index.html` | 网页版 | 不烧进板子 |
| `samples/` | 处理前后的试听样例和频谱对比图 | 不烧进板子 |

### 4.2 硬件与接线

需要：Adafruit ESP32 Feather V2、**MAX98357A I2S 功放板**、4–8 Ω 小喇叭（3 W 以内）、一个拨动开关。

| Feather V2 引脚 | 接到 |
|---|---|
| GPIO33 | MAX98357A **BCLK** |
| GPIO32 | MAX98357A **LRC** |
| GPIO27 | MAX98357A **DIN** |
| 3V（或 USB 5V，更响） | MAX98357A **Vin** |
| GND | MAX98357A **GND** |
| A5（GPIO4）↔ GND | 拨动开关（闭合 = 播放） |
| 板载按键 GPIO38 | 按一下也能切换开/关（不需要可在 config.h 设为 -1） |
| 板载 LED GPIO13 | 亮 = 正在播放 |

喇叭接 MAX98357A 的 `+ / -`。引脚都可以在 `src/config.h` 修改。

### 4.3 烧录步骤（PlatformIO，推荐）

1. 打开 `src/secrets.h`，把 `WIFI_SSID` 和 `WIFI_PASS` 改成你的 Wi-Fi（ESP32 只支持 2.4 GHz）。
2. USB 连接板子，在 `Dawn_Chorus_ESP32` 文件夹里运行：

```bash
~/.platformio/penv/bin/pio run -t upload
```

3. 打开串口监视器看运行情况：

```bash
~/.platformio/penv/bin/pio device monitor
```

4. 拨开关到“开”（或按一下板载按键），LED 亮起，约 10–20 秒后开始出声。

### 4.4 如果想用 Arduino IDE

1. 新建文件夹 `DawnChorus/`，把 `src/` 里的所有文件复制进去，再把 `main.cpp` 改名为 `DawnChorus.ino`。
2. 库管理器安装 **ArduinoJson**（7.x）。
3. 开发板选 **Adafruit Feather ESP32 V2**，Partition Scheme 选 **Huge APP**，PSRAM 选 **Enabled**。
4. 上传。

### 4.5 串口日志示例（格式）

```
[api] 太阳高度 -6°~10°：18 段录音，其中 18 段没播过
[play] Green Oriole (0.91) -12.60, 131.10 太阳 -2.9° 2 分钟前录制 | 5.7 s, 增益 +4 dB, SNR 26 dB | 下载 900 ms 处理 1500 ms, 队列 9.8 s, 缓存 3 段
[skip] Little Raven  bird not clear after denoise  (SNR 12.1/9.0 dB, ...)
[状态] UTC ... 太阳直射经度 ...，黎明窗口等级 0，队列 8.2 s
```

示例中的下载和处理耗时只是占位，实际数值要看真板子的输出。

---

## 5. 程序是怎么工作的

### 5.1 整体结构（两个 FreeRTOS 任务）

```
core 0  worker 任务
  ① 用太阳位置算出“正在黎明”的经纬度框（5 个纬度带，每带经度宽 ≥ 15°，即至少 1 个时区）
  ② GraphQL 查询（每请求 ≤ 3 个框，每框最新 60 条，置信度 ≥ 0.75）
  ③ 本地复核：录音时刻太阳高度在窗口内、上午、距晨光开始 ≤ 2 小时；12 分钟内；文件 ≤ 360 KB
  ④ 合并同一录音的多条检测；每个站点最多 4 段
  ⑤ 打分选下一段：置信度 − 最近播过的站点 − 最近播过的物种 − 录音越旧扣分越多
  ⑥ 下载 FLAC → clip_processor 处理 → 合格则推入播放队列，不合格则记录原因并跳过

core 1  audio 任务
  环形缓冲（6 s）→ 相邻片段 0.35 s 交叉淡化 → I2S 24 kHz → MAX98357A
  队列低于 1.5 s 且没有新片段：从缓存（448 KB）里挑最久没播的一段补位
  开关开/关时 0.5 s 淡入淡出；关闭后清空队列和缓存
```

### 5.2 黎明的定义

- 默认窗口：太阳高度 **-6°（民用晨光开始）到 +10°（日出后约 45 分钟）**，并且是上午。
- 候选少于 6 段时逐级放宽：(-8°, +18°)，再到 (-10°, +28°)。
- 高纬度冬季太阳一直很低，“黎明”最长只算 2 小时，避免整个上午都被当成黎明。

### 5.3 音频处理流程（`clip_processor.cpp`）

1. **解码区域**：BirdNET 检测窗前后各留 2.5 s，最多 10 s。
2. **前置增益**：先扫一遍峰值，把峰值放大到约 -6 dBFS。很多录音电平只有 -90 dBFS，不做这一步，转成 16 bit 时会丢掉全部细节。
3. 混成单声道 → 抗混叠低通 + 重采样到 **24 kHz** → **250 Hz 高通**（去风声、交通低频）。
4. **STFT 第 1 遍**（512 点，50% 重叠）：每个频点统计 40% 分位数，作为噪声底。
5. **STFT 第 2 遍：谱门限**。高于噪声底 10 dB 才放行（6 dB 软过渡），噪声压低 30 dB（不压到 0，避免“音乐噪声”）。增益在频率方向平滑，时间上“快起慢落”。
6. **质量判定**，以下任何一条不满足就丢弃：
   - 降噪前 SNR ≥ 6 dB（低于这个基本是纯杂音）
   - 降噪后“鸟鸣帧 / 背景帧” ≥ 16 dB
   - 检测窗内有鸟鸣的帧 ≥ 10%
   - 宽带噪声帧（风、雨、碰撞）≤ 35%
   - 削波 ≤ 0.2%
7. **裁剪**：在检测窗 ±1 s 内找真正的鸟鸣起止，前留 0.2 s、后留 0.45 s，长度 1.5–8 s。太长时选鸟鸣最密集的 8 s。
8. **段间扩展器**：两声鸟鸣之间的空隙再压低 12 dB。
9. **响度统一**：只用有鸟鸣的帧算 RMS，目标 **-20 dBFS**。再用 tanh 软限幅防爆音，最后加淡入 0.05 s、淡出 0.25 s。

### 5.4 内存预算（2 MB PSRAM）

| 用途 | 大小 |
|---|---|
| FLAC 下载缓冲 | 360 KB |
| 处理工作缓冲（10 s × 24 kHz × 16 bit） | 约 480 KB |
| 噪声直方图 | 约 130 KB |
| 播放环形队列（6 s） | 约 288 KB |
| 最近片段缓存 | 448 KB |
| **合计** | **约 1.7 MB** |

---

## 6. 电脑上的验证结果

用 2026-12-03 澳大利亚东部黎明的 24 段真实录音测试：

- 通过 14 段，拒绝 10 段（多为远处模糊、底噪大或被持续虫鸣盖住的录音）。
- 输出响度 **-19.5 ~ -23.6 dBFS**，各段相差在 ±2 dB 以内。
- 鸟鸣间隙的背景 **-50 ~ -71 dBFS**，比鸟鸣低约 30 dB 以上。
- 电脑上每段处理 10–27 ms。

试听：`samples/处理后_连续播放示例.wav`（约 50 秒，模拟板子的连续播放），另有处理前后对比和频谱图。

电脑上复现测试：

```bash
cd Dawn_Chorus_ESP32/tools && clang++ -O2 -std=c++17 -o test_dsp test_dsp.cpp ../src/clip_processor.cpp
```

```bash
./test_dsp 输出文件夹 < 列表.txt
```

`列表.txt` 每行一段录音：`flac路径 开始秒 结束秒 标签`。

---

## 7. 网页版

- 地址：<https://danlinhuang0428-collab.github.io/dawn-chorus/>（电脑和手机都能打开）
- 内容：一个开关按钮、世界地图（黎明带、候选录音、正在播放的位置、太阳直射点）、正在播放的物种和地点、每段录音“播放 / 丢弃原因”的记录。
- 算法：与固件相同，移植成 JavaScript，在浏览器里实时运行。区别只在于：浏览器直接解码 FLAC 并重采样到 24 kHz，处理全程用浮点。
- 手机提示：要点一下按钮才会出声（浏览器规定）。iOS 16.4 以上开了静音键也能播放。锁屏或切到别的 App 时可能暂停。
- 部署方式：GitHub Pages，仓库只包含 `index.html` 一个文件。Wi-Fi 密码和固件代码没有上传。
- 之后要更新网页：这台电脑上的 `git push` 被本地代理挡住了，所以是通过 GitHub API 上传文件的。也可以在 GitHub 仓库页面上直接拖文件替换。

---

## 8. 可调参数速查

| 想要的效果 | 改哪里 |
|---|---|
| 更响 / 更轻 | `config.h` → `MASTER_VOLUME` |
| 片段之间过渡更长 / 更短 | `config.h` → `CROSSFADE_SEC` |
| 只要更“纯正”的黎明 / 更宽的时间段 | `config.h` → `DAWN_ELEV_MIN`、`DAWN_ELEV_MAX` |
| 更干净（但能播的变少） | `clip_processor.h` → 调高 `minPostSnrDb` |
| 断档太多（串口频繁出现“从缓存补位”） | 调低 `minPostSnrDb`，或调小 `MAX_FLAC_BYTES`（只要短录音） |
| 降噪更狠 / 更温和 | `clip_processor.h` → `gateThreshDb`（越大越狠）、`floorDb`（越低越安静） |
| 整体响度目标 | `clip_processor.h` → `targetRmsDbfs` |
| 换引脚 | `config.h` → `PIN_*` |

---

## 9. 已知限制和下一步

- **还没在真板子上测试**：估计每段处理 1–3 s、下载 1–3 s，需要看串口日志确认是否跟得上播放速度。
- PSRAM 余量不大（约 1.7 / 2 MB）。如果启动时报“PSRAM 分配失败”，先把 `CACHE_BYTES` 调小。
- HTTPS 用的是 `setInsecure()`（只读公开数据，省去维护根证书）。
- 黎明线经过大洋时站点很少，会自动放宽窗口，必要时重播缓存。
- 板载按键 GPIO38 按 Feather V2 自带上拉设计。如果发现会自己乱切换，在 `config.h` 里把 `PIN_BUTTON` 设为 `-1`。
