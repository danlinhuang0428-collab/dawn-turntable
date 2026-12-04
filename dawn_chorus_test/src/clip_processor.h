// clip_processor.h — 纯 C++（不依赖 Arduino），ESP32 与电脑测试共用同一份代码
//
// 处理流程（每段 BirdWeather 录音）：
//   FLAC 解码 → 混成单声道 → 抗混叠低通 + 重采样到 24 kHz → 250 Hz 高通
//   → STFT 第 1 遍：逐频点统计噪声底（分位数直方图）
//   → STFT 第 2 遍：谱门限降噪（软阈值 + 时间释放平滑，原地 overlap-add）
//   → 质量判定（SNR / 活动帧比例 / 宽带噪声比例 / 削波）——纯杂音直接丢弃
//   → 按 BirdNET 给出的检测时间窗 + 实际鸟鸣能量裁剪
//   → 响度归一化（只按“有鸟鸣的帧”计算 RMS）+ 软限幅 + 淡入淡出
#pragma once
#include <stddef.h>
#include <stdint.h>

namespace dawn {

constexpr int kOutRate = 24000;   // 输出采样率：鸟鸣主要在 1–10 kHz，24 kHz 足够
constexpr int kFFT = 512;         // 21.3 ms 帧
constexpr int kHop = kFFT / 2;    // 50% 重叠，sqrt-Hann 分析/合成窗
constexpr int kBins = kFFT / 2 + 1;
constexpr int kMaxWins = 4;

struct Window {
  float start, end;  // 秒，相对 soundscape 文件开头（来自 API 的 startTime/endTime）
};

struct ProcessParams {
  float maxRegionSec = 10.0f;   // 最多解码分析多少秒（决定工作缓冲大小）
  float contextSec = 2.5f;      // 检测窗前后额外保留的上下文（用于估噪声）
  float hpHz = 250.0f;          // 高通，去风噪/交通低频
  float bandLoHz = 900.0f;      // 鸟鸣能量统计频带
  float bandHiHz = 11000.0f;
  float noisePercentile = 0.40f;  // 每个频点取 40% 分位数作为噪声底
  float gateThreshDb = 10.0f;     // 高于噪声底多少 dB 才算信号（平稳噪声误开概率 <1%）
  float gateKneeDb = 6.0f;        // 软阈值过渡宽度
  float floorDb = -30.0f;         // 噪声被压到多少 dB（不是 0，避免“音乐噪声”）
  float releasePerHop = 0.82f;    // 门限释放（每 10.7 ms 衰减系数）
  float expanderDb = -12.0f;      // 两段鸟鸣之间（无活动帧）再额外压低多少 dB
  int expanderLookAhead = 3;      // 帧：鸟鸣开始前提前打开（约 32 ms）
  int expanderHold = 8;           // 帧：鸟鸣结束后保持（约 85 ms）
  float activeExcessDb = 4.0f;    // 判定“活动帧”：带内有 >= activeMinBins 个频点高出阈值 4 dB
  int activeMinBins = 4;
  // 质量判定
  float minSnrDb = 6.0f;        // 降噪前 SNR 下限（低于它基本是纯杂音）
  float minPostSnrDb = 16.0f;   // 降噪后 鸟鸣/残余背景 下限
  float minActiveFrac = 0.10f;
  float maxBroadbandFrac = 0.35f;
  float maxClipFrac = 0.002f;
  // 裁剪
  float searchPadSec = 1.0f;    // 在检测窗外 1 s 内继续寻找鸟鸣起止
  float padBeforeSec = 0.20f;
  float padAfterSec = 0.45f;
  float minSegSec = 1.5f;
  float maxSegSec = 8.0f;
  // 响度
  float targetRmsDbfs = -20.0f;  // 鸟鸣帧的目标 RMS
  float maxGainDb = 32.0f;
  float maxDriveIntoLimiter = 2.0f;  // 峰值最多推进限幅器 2 倍（约 6 dB）
  float fadeInSec = 0.05f;
  float fadeOutSec = 0.25f;
};

struct ProcessResult {
  bool ok = false;
  const char* reason = "";
  int srcRate = 0, srcChannels = 0, srcBits = 0;
  float snrDb = 0;       // 降噪前：检测窗内鸟鸣能量(90%分位) 相对 噪声底
  float postSnrDb = 0;   // 降噪后：鸟鸣帧 RMS 相对 残余背景 RMS（最接近“听起来干不干净”）
  float activeFrac = 0, broadbandFrac = 0, clipFrac = 0;
  float gainDb = 0;
  float segStartSec = 0;   // 相对原始文件
  size_t segOffset = 0;    // 输出在工作缓冲中的起点（样本）
  size_t segLen = 0;       // 输出样本数（24 kHz, int16, 单声道）
};

typedef void* (*AllocFn)(size_t);

class ClipProcessor {
 public:
  // 一次性分配所有缓冲（ESP32 上传入 ps_malloc，全部放 PSRAM）
  bool begin(AllocFn alloc, const ProcessParams& p);
  size_t workCapacity() const { return workCap_; }

  // 解码并处理。成功时输出位于 work()[segOffset .. segOffset+segLen)
  ProcessResult process(const uint8_t* flac, size_t flacLen, const Window* wins, int nWins);
  const int16_t* work() const { return work_; }
  // 调试：解码后、降噪前的音频拷贝到这里（电脑端画频谱图用；ESP32 上为空）
  int16_t* debugTap = nullptr;
  size_t debugTapLen = 0;
  float debugRegionStart = 0;
  ProcessParams& params() { return p_; }

 private:
  bool decode(const uint8_t* flac, size_t flacLen, const Window* wins, int nWins, ProcessResult& r,
              float& regionStartSec, size_t& len);
  void stft(size_t len, bool apply);
  void fft(float* re, float* im, bool inverse);

  ProcessParams p_;
  int16_t* work_ = nullptr;
  size_t workCap_ = 0;
  uint16_t* hist_ = nullptr;   // kBins * 256
  float* thrDb_ = nullptr;     // kBins
  float* gain_ = nullptr;      // kBins（上一帧的门限增益，用于释放平滑）
  float* re_ = nullptr;
  float* im_ = nullptr;
  float* win_ = nullptr;
  float* ola_ = nullptr;       // kHop 重叠相加尾巴
  float* twr_ = nullptr;
  float* twi_ = nullptr;
  uint16_t* bitrev_ = nullptr;
  // 每帧统计
  float* frameBandDb_ = nullptr;   // 原始带内能量 (dB)
  uint8_t* frameFlags_ = nullptr;  // bit0 活动, bit1 宽带
  int maxFrames_ = 0;
  int nFrames_ = 0;
  float noiseBandDb_ = 0;          // 噪声底的带内总能量 (dB)
  int binLo_ = 0, binHi_ = 0, binHp_ = 0;
};

}  // namespace dawn
