#include "audio_out.h"

#include <ESP_I2S.h>
#include <esp_heap_caps.h>

#include "config.h"

namespace dawn {

namespace {
I2SClass g_i2s;
constexpr int kChunk = 256;
}  // namespace

bool AudioOut::begin(int bclk, int lrc, int dout, int rate, float ringSec, size_t cacheBytes) {
  rate_ = rate;
  cap_ = (size_t)(ringSec * rate);
  ring_ = (int16_t*)heap_caps_calloc(cap_, sizeof(int16_t), MALLOC_CAP_SPIRAM);
  poolCap_ = cacheBytes / sizeof(int16_t);
  pool_ = (int16_t*)heap_caps_malloc(poolCap_ * sizeof(int16_t), MALLOC_CAP_SPIRAM);
  if (!ring_ || !pool_) return false;
  cacheMtx_ = xSemaphoreCreateMutex();
  overlap_ = (size_t)(CROSSFADE_SEC * rate);
  guard_ = (size_t)(0.25f * rate);

  g_i2s.setPins(bclk, lrc, dout);
  // 立体声帧、左右声道相同：MAX98357A 默认输出 (L+R)/2，这样电平不减半
  if (!g_i2s.begin(I2S_MODE_STD, rate, I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_STEREO)) return false;
  xTaskCreatePinnedToCore(taskEntry, "audio", 4096, this, 10, nullptr, 1);
  return true;
}

float AudioOut::queuedSec() const { return (float)(wr_ - rd_) / rate_; }
size_t AudioOut::freeSamples() const { return cap_ - (wr_ - rd_); }

void AudioOut::clear() {
  clearReq_ = true;
  xSemaphoreTake(cacheMtx_, portMAX_DELAY);  // 关掉后缓存也作废（下次打开时黎明地区已经不同）
  cacheCount_ = 0;
  poolHead_ = 0;
  xSemaphoreGive(cacheMtx_);
}

bool AudioOut::push(const int16_t* s, size_t n, bool remember) {
  if (clearReq_) return false;
  uint32_t r = rd_, w = wr_;
  size_t queued = w - r;
  size_t ov = (queued > overlap_ + guard_) ? overlap_ : 0;
  if (n > cap_ || cap_ - queued < n - ov) return false;
  uint32_t start = w - ov;
  for (size_t i = 0; i < n; i++) {
    size_t idx = (start + i) % cap_;
    if (i < ov) {
      int v = ring_[idx] + s[i];
      ring_[idx] = (int16_t)(v > 32767 ? 32767 : (v < -32768 ? -32768 : v));
    } else {
      ring_[idx] = s[i];
    }
  }
  __sync_synchronize();
  wr_ = start + n;
  if (remember) cacheStore(s, n);
  return true;
}

void AudioOut::cacheStore(const int16_t* s, size_t n) {
  if (n > poolCap_ / 2) return;
  xSemaphoreTake(cacheMtx_, portMAX_DELAY);
  if (poolHead_ + n > poolCap_) poolHead_ = 0;  // 池内环形写入
  const uint32_t a = poolHead_, b = poolHead_ + n;
  for (int i = 0; i < cacheCount_; i++) {  // 被新数据覆盖的旧片段作废
    Clip& c = cache_[(cacheFirst_ + i) % kMaxCache];
    if (c.len && !(c.off + c.len <= a || c.off >= b)) c.len = 0;
  }
  while (cacheCount_ > 0 && (cache_[cacheFirst_].len == 0 || cacheCount_ == kMaxCache)) {
    cacheFirst_ = (cacheFirst_ + 1) % kMaxCache;
    cacheCount_--;
  }
  memcpy(pool_ + a, s, n * sizeof(int16_t));
  cache_[(cacheFirst_ + cacheCount_) % kMaxCache] = {a, (uint32_t)n, ++useCounter_};
  cacheCount_++;
  poolHead_ = b;
  xSemaphoreGive(cacheMtx_);
}

bool AudioOut::pushFromCache() {
  xSemaphoreTake(cacheMtx_, portMAX_DELAY);
  int best = -1;
  uint32_t bestUse = UINT32_MAX;
  for (int i = 0; i < cacheCount_; i++) {
    int k = (cacheFirst_ + i) % kMaxCache;
    if (cache_[k].len == 0) continue;
    if (cache_[k].lastUse < bestUse) { bestUse = cache_[k].lastUse; best = k; }  // 最久没播的
  }
  bool ok = false;
  if (best >= 0) {
    ok = push(pool_ + cache_[best].off, cache_[best].len, false);
    if (ok) cache_[best].lastUse = ++useCounter_;
  }
  xSemaphoreGive(cacheMtx_);
  return ok;
}

void AudioOut::taskEntry(void* arg) { static_cast<AudioOut*>(arg)->run(); }

void AudioOut::run() {
  static int16_t frame[kChunk * 2];
  const float rampStep = 1.f / (0.5f * rate_);  // 开/关时 0.5 s 淡入淡出
  for (;;) {
    if (clearReq_ && fadeGain_ <= 0.f) {
      rd_ = wr_;
      clearReq_ = false;
    }
    uint32_t r = rd_, w = wr_;
    size_t avail = w - r;
    size_t n = avail < (size_t)kChunk ? avail : kChunk;
    float target = (enabled_ && !clearReq_) ? MASTER_VOLUME : 0.f;
    for (int i = 0; i < kChunk; i++) {
      if (fadeGain_ < target) fadeGain_ = fminf(target, fadeGain_ + rampStep);
      else if (fadeGain_ > target) fadeGain_ = fmaxf(target, fadeGain_ - rampStep);
      int16_t v = 0;
      if ((size_t)i < n) v = (int16_t)(ring_[(r + i) % cap_] * fadeGain_);
      frame[2 * i] = v;
      frame[2 * i + 1] = v;
    }
    // 关闭状态下不消耗队列（保持暂停），打开时才前进
    if (enabled_ || fadeGain_ > 0.f) rd_ = r + n;
    g_i2s.write((const uint8_t*)frame, sizeof frame);  // 阻塞，按采样率节拍
  }
}

}  // namespace dawn
