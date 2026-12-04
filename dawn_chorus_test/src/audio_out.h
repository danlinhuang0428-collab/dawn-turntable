// audio_out.h — I2S 输出 + 环形缓冲（交叉淡化拼接）+ 最近片段缓存（断粮补位）
#pragma once
#include <Arduino.h>

namespace dawn {

class AudioOut {
 public:
  bool begin(int bclk, int lrc, int dout, int rate, float ringSec, size_t cacheBytes);
  // 处理线程调用：把一段片段拼进播放队列（与队尾重叠 crossfade 个样本）
  // 队列空间不足时返回 false（调用者稍后重试）
  bool push(const int16_t* s, size_t n, bool remember = true);
  // 从缓存里挑一段“最近没播过”的片段补位；返回是否成功
  bool pushFromCache();
  float queuedSec() const;
  size_t freeSamples() const;
  void setEnabled(bool on) { enabled_ = on; }
  bool enabled() const { return enabled_; }
  void clear();  // 关闭时清空队列
  int cachedClips() const { return cacheCount_; }

 private:
  static void taskEntry(void* arg);
  void run();
  void cacheStore(const int16_t* s, size_t n);

  int rate_ = 24000;
  int16_t* ring_ = nullptr;
  size_t cap_ = 0;
  volatile uint32_t rd_ = 0, wr_ = 0;
  volatile bool enabled_ = false;
  volatile bool clearReq_ = false;
  size_t overlap_ = 0, guard_ = 0;
  float fadeGain_ = 0;

  // 缓存：字节池里的环形 FIFO，存最近若干段（int16）
  struct Clip { uint32_t off, len; uint32_t lastUse; };
  static constexpr int kMaxCache = 24;
  int16_t* pool_ = nullptr;
  size_t poolCap_ = 0, poolHead_ = 0;
  Clip cache_[kMaxCache];
  int cacheCount_ = 0, cacheFirst_ = 0;
  uint32_t useCounter_ = 0;
  SemaphoreHandle_t cacheMtx_ = nullptr;
};

}  // namespace dawn
