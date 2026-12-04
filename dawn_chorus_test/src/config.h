// config.h — 所有可调参数集中在这里
#pragma once

// ===== 硬件（Adafruit ESP32 Feather V2）=====
// I2S 功放：推荐 Adafruit MAX98357A（3W 单声道 I2S 功放）
// 放进唱片机仓库后，引脚改成和唱片机洞洞板一样（原来是 BCLK 14 / LRC 32 / DIN 33 / 开关 27），
// 这样面包板上的接线以后可以直接照搬到唱片机上。
#define PIN_I2S_BCLK 33   // MAX98357A BCLK（唱片机：Feather 33）
#define PIN_I2S_LRC 32    // MAX98357A LRC (WS)（唱片机：Feather 32）
#define PIN_I2S_DOUT 27   // MAX98357A DIN（唱片机：Feather 27）
// 开关：A5（GPIO4）接 GND = 播放。唱片机上这个脚接唱臂霍尔：唱臂放下 = 低电平 = 播放，逻辑一样
#define PIN_SWITCH 4
// 板载按键（GPIO38）也可以切换开/关；不需要可设为 -1
#define PIN_BUTTON 38
#define PIN_LED 13        // 板载红色 LED：亮 = 正在播放

// ===== 播放 =====
#define MASTER_VOLUME 0.8f        // 0.0–1.0
#define CROSSFADE_SEC 0.35f       // 相邻片段重叠（交叉淡化）时长
#define RING_SEC 6.0f             // 播放环形缓冲（秒）
#define CACHE_BYTES (448 * 1024)  // 最近处理好的片段缓存（断粮时补位，即“几分钟前的黎明鸟鸣”）
#define LOW_WATER_SEC 1.5f        // 缓冲低于此值且没有新片段 → 从缓存补位

// ===== 黎明判定（太阳高度角，度）=====
// 默认：民用晨光开始 (-6°) 到日出后约 45 分钟 (+10°)；数据少时逐级放宽
#define DAWN_ELEV_MIN -6.0f
#define DAWN_ELEV_MAX 10.0f
#define DAWN_WIDEN_STEPS 2        // 放宽到 (-8,+18) 再到 (-10,+28)
#define MIN_BAND_WIDTH_DEG 15.0f  // 每个纬度带的经度范围至少 15°（= 1 个时区）
#define MIN_CANDIDATES 6          // 少于这么多候选就放宽一级

// ===== API 预筛选 =====
#define MIN_CONFIDENCE 0.75f      // BirdNET 置信度下限
#define MAX_AGE_MIN 12            // 只用 12 分钟内的录音（允许一定处理延迟）
#define MAX_FLAC_BYTES (360 * 1024)  // 超过的录音直接跳过（多为 15 s 立体声）
#define REFRESH_SEC 120           // 每 2 分钟刷新一次候选列表
#define PER_BOX_FIRST 60          // 每个地理框取最新 60 条

// ===== 时区：只用于串口日志显示；逻辑全部用 UTC =====
#define NTP_SERVER "pool.ntp.org"
