// clip_processor.cpp — 见 clip_processor.h 顶部的流程说明
#include "clip_processor.h"

#include <math.h>
#include <string.h>

#define DR_FLAC_NO_STDIO
#define DR_FLAC_NO_OGG
#define DR_FLAC_NO_CRC
#define DR_FLAC_IMPLEMENTATION
#include "dr_flac.h"

namespace dawn {

namespace {

constexpr int kFirTaps = 31;
constexpr int kDecFrames = 1024;
constexpr int kMaxCh = 2;

inline float fastLog2(float x) {
  union {
    float f;
    uint32_t i;
  } v{x};
  float e = (float)((int)((v.i >> 23) & 255) - 128);
  v.i = (v.i & 0x007FFFFF) | 0x3F800000;
  float m = v.f;
  return e + (-0.34484843f * m + 2.02466578f) * m - 0.67487759f;
}
inline float powToDb(float p) { return 3.0103f * fastLog2(p + 1e-14f); }
inline float dbToPow(float db) { return powf(10.f, db * 0.1f); }
inline float clampf(float x, float a, float b) { return x < a ? a : (x > b ? b : x); }

struct Biquad {
  float b0, b1, b2, a1, a2, z1 = 0, z2 = 0;
  void highpass(float fc, float fs) {
    float w = 2.f * (float)M_PI * fc / fs, c = cosf(w), s = sinf(w), alpha = s / (2.f * 0.7071f);
    float a0 = 1 + alpha;
    b0 = (1 + c) / 2 / a0;
    b1 = -(1 + c) / a0;
    b2 = (1 + c) / 2 / a0;
    a1 = -2 * c / a0;
    a2 = (1 - alpha) / a0;
  }
  inline float run(float x) {
    float y = b0 * x + z1;
    z1 = b1 * x - a1 * y + z2;
    z2 = b2 * x - a2 * y;
    return y;
  }
};

drflac_int32 g_decBuf[kDecFrames * kMaxCh];  // s32：保留 24-bit 录音的全部精度

}  // namespace

bool ClipProcessor::begin(AllocFn alloc, const ProcessParams& p) {
  p_ = p;
  workCap_ = (size_t)(p_.maxRegionSec * kOutRate) + kFFT;
  maxFrames_ = (int)(workCap_ / kHop) + 4;
  work_ = (int16_t*)alloc(workCap_ * sizeof(int16_t));
  hist_ = (uint16_t*)alloc(kBins * 256 * sizeof(uint16_t));
  thrDb_ = (float*)alloc(kBins * sizeof(float));
  gain_ = (float*)alloc(kBins * sizeof(float) * 2);  // 后半段做临时数组
  re_ = (float*)alloc(kFFT * sizeof(float));
  im_ = (float*)alloc(kFFT * sizeof(float));
  win_ = (float*)alloc(kFFT * sizeof(float));
  ola_ = (float*)alloc(kHop * sizeof(float));
  twr_ = (float*)alloc(kFFT / 2 * sizeof(float));
  twi_ = (float*)alloc(kFFT / 2 * sizeof(float));
  bitrev_ = (uint16_t*)alloc(kFFT * sizeof(uint16_t));
  frameBandDb_ = (float*)alloc(maxFrames_ * sizeof(float));
  frameFlags_ = (uint8_t*)alloc(maxFrames_);
  if (!work_ || !hist_ || !thrDb_ || !gain_ || !re_ || !im_ || !win_ || !ola_ || !twr_ || !twi_ ||
      !bitrev_ || !frameBandDb_ || !frameFlags_)
    return false;

  for (int n = 0; n < kFFT; n++) win_[n] = sinf((float)M_PI * n / kFFT);  // sqrt(Hann)，平方和恒为 1
  for (int k = 0; k < kFFT / 2; k++) {
    twr_[k] = cosf(2.f * (float)M_PI * k / kFFT);
    twi_[k] = -sinf(2.f * (float)M_PI * k / kFFT);
  }
  int bits = 0;
  while ((1 << bits) < kFFT) bits++;
  for (int i = 0; i < kFFT; i++) {
    int r = 0;
    for (int b = 0; b < bits; b++) r |= ((i >> b) & 1) << (bits - 1 - b);
    bitrev_[i] = (uint16_t)r;
  }
  const float binHz = (float)kOutRate / kFFT;
  binHp_ = (int)(p_.hpHz / binHz);
  binLo_ = (int)(p_.bandLoHz / binHz);
  binHi_ = (int)(p_.bandHiHz / binHz);
  if (binHi_ > kBins - 1) binHi_ = kBins - 1;
  return true;
}

void ClipProcessor::fft(float* re, float* im, bool inverse) {
  for (int i = 0; i < kFFT; i++) {
    int j = bitrev_[i];
    if (j > i) {
      float t = re[i]; re[i] = re[j]; re[j] = t;
      t = im[i]; im[i] = im[j]; im[j] = t;
    }
  }
  const float sgn = inverse ? -1.f : 1.f;
  for (int len = 2; len <= kFFT; len <<= 1) {
    int half = len >> 1, step = kFFT / len;
    for (int i = 0; i < kFFT; i += len) {
      for (int j = 0; j < half; j++) {
        float wr = twr_[j * step], wi = sgn * twi_[j * step];
        int a = i + j, b = a + half;
        float xr = re[b] * wr - im[b] * wi;
        float xi = re[b] * wi + im[b] * wr;
        re[b] = re[a] - xr; im[b] = im[a] - xi;
        re[a] += xr; im[a] += xi;
      }
    }
  }
}

bool ClipProcessor::decode(const uint8_t* flac, size_t flacLen, const Window* wins, int nWins,
                           ProcessResult& r, float& regionStartSec, size_t& len) {
  drflac* f = drflac_open_memory(flac, flacLen, nullptr);
  if (!f) { r.reason = "flac open failed"; return false; }
  r.srcRate = (int)f->sampleRate;
  r.srcChannels = f->channels;
  r.srcBits = f->bitsPerSample;
  if (f->channels < 1 || f->channels > kMaxCh || f->sampleRate < 8000) {
    drflac_close(f);
    r.reason = "unsupported format";
    return false;
  }
  const float sr = (float)f->sampleRate;

  // ---- 选择要解码的区域：检测窗 ± 上下文，总长 <= maxRegionSec ----
  float ws = 0, we = p_.maxRegionSec;
  if (nWins > 0) {
    ws = wins[0].start; we = wins[0].end;
    for (int i = 1; i < nWins; i++) {
      if (wins[i].start < ws) ws = wins[i].start;
      if (wins[i].end > we) we = wins[i].end;
    }
  }
  float rs = ws - p_.contextSec, re = we + p_.contextSec;
  if (rs < 0) { re -= rs; rs = 0; }
  if (re - rs > p_.maxRegionSec) {
    if (we - ws + 1.0f > p_.maxRegionSec) rs = ws > 0.5f ? ws - 0.5f : 0;
    else { float extra = p_.maxRegionSec - (we - ws); rs = ws - extra * 0.5f; if (rs < 0) rs = 0; }
    re = rs + p_.maxRegionSec;
  }
  regionStartSec = rs;
  uint64_t startFrame = (uint64_t)(rs * sr);
  if (startFrame > 0 && !drflac_seek_to_pcm_frame(f, startFrame)) { startFrame = 0; regionStartSec = 0; }
  const uint64_t regionFrames = (uint64_t)((re - regionStartSec) * sr) + 64;

  // ---- 预扫描：求区域峰值，算出前置增益（很多录音电平极低，直接存 int16 会丢掉分辨率）----
  float peakIn = 1.f;
  {
    uint64_t done = 0;
    while (done < regionFrames) {
      drflac_uint64 got = drflac_read_pcm_frames_s32(f, kDecFrames, g_decBuf);
      if (got == 0) break;
      for (drflac_uint64 i = 0; i < got * f->channels; i++) {
        float v = fabsf(g_decBuf[i] * (1.f / 65536.f));
        if (v > peakIn) peakIn = v;
      }
      done += got;
    }
    drflac_seek_to_pcm_frame(f, startFrame);
  }
  float preGain = 16000.f / peakIn;  // 峰值放到约 -6 dBFS
  if (preGain < 1.f) preGain = 1.f;
  if (preGain > 4096.f) preGain = 4096.f;

  // ---- 抗混叠 FIR（Blackman 窗 sinc）+ 线性插值重采样到 24 kHz ----
  float h[kFirTaps];
  const float fc = 0.45f * (sr < kOutRate ? sr : (float)kOutRate) / sr;  // 归一化截止
  float hs = 0;
  for (int i = 0; i < kFirTaps; i++) {
    float m = i - (kFirTaps - 1) * 0.5f;
    float sinc = (m == 0) ? 2 * fc : sinf(2 * (float)M_PI * fc * m) / ((float)M_PI * m);
    float w = 0.42f - 0.5f * cosf(2 * (float)M_PI * i / (kFirTaps - 1)) + 0.08f * cosf(4 * (float)M_PI * i / (kFirTaps - 1));
    h[i] = sinc * w;
    hs += h[i];
  }
  for (int i = 0; i < kFirTaps; i++) h[i] /= hs;
  float ring[kFirTaps] = {0};
  int ri = 0;
  const double step = sr / (double)kOutRate;
  double t = 0;            // 下一个输出样本在输入序列中的位置
  long n = -1;             // 当前输入样本序号
  float yPrev = 0, yCur = 0;
  Biquad hp;
  hp.highpass(p_.hpHz, (float)kOutRate);

  const size_t maxOut = (size_t)((re - regionStartSec) * kOutRate);
  const size_t cap = maxOut < workCap_ ? maxOut : workCap_;
  size_t out = 0, clipCount = 0, inCount = 0;
  const int ch = f->channels;
  const float inv = 1.f / ch;
  while (out < cap) {
    drflac_uint64 got = drflac_read_pcm_frames_s32(f, kDecFrames, g_decBuf);
    if (got == 0) break;
    for (drflac_uint64 i = 0; i < got && out < cap; i++) {
      float s = 0;
      for (int c = 0; c < ch; c++) {
        int32_t v = g_decBuf[i * ch + c];
        if (v >= 2143000000 || v <= -2143000000) clipCount++;
        s += v * (1.f / 65536.f);
      }
      s *= inv * preGain;
      inCount++;
      ring[ri] = s;
      float y = 0;
      int idx = ri;
      for (int k = 0; k < kFirTaps; k++) {
        y += h[k] * ring[idx];
        idx = idx == 0 ? kFirTaps - 1 : idx - 1;
      }
      ri = (ri + 1) % kFirTaps;
      n++;
      yPrev = yCur;
      yCur = y;
      while (t <= n && out < cap) {
        float frac = (float)(t - (n - 1));
        float v = (n == 0) ? yCur : yPrev + frac * (yCur - yPrev);
        v = hp.run(v);
        if (v > 32767.f) v = 32767.f;
        if (v < -32768.f) v = -32768.f;
        work_[out++] = (int16_t)lrintf(v);
        t += step;
      }
    }
  }
  drflac_close(f);
  r.clipFrac = inCount ? (float)clipCount / (inCount * ch) : 0;
  len = out;
  return true;
}

// 两遍 STFT。apply=false：统计；apply=true：谱门限 + 原地 overlap-add
void ClipProcessor::stft(size_t len, bool apply) {
  const float scale = 1.f / ((kFFT / (float)M_PI) * (kFFT / (float)M_PI));  // 满幅正弦 ≈ 0 dB
  const float floorLin = powf(10.f, p_.floorDb / 20.f);
  const float invKnee = 1.f / p_.gateKneeDb;
  float* g = gain_ + kBins;  // 临时
  nFrames_ = (int)((len + kHop - 1) / kHop) + 1;
  if (nFrames_ > maxFrames_) nFrames_ = maxFrames_;
  if (apply) {
    for (int k = 0; k < kBins; k++) gain_[k] = floorLin;
    memset(ola_, 0, kHop * sizeof(float));
  }
  const int bbNeed = (int)(0.6f * (binHi_ - binHp_));

  for (int m = 0; m < nFrames_; m++) {
    long s = (long)m * kHop - kHop;
    for (int i = 0; i < kFFT; i++) {
      long j = s + i;
      re_[i] = (j >= 0 && (size_t)j < len) ? work_[j] * (1.f / 32768.f) * win_[i] : 0.f;
      im_[i] = 0.f;
    }
    fft(re_, im_, false);

    if (!apply) {
      float band = 0;
      for (int k = 0; k < kBins; k++) {
        float pw = (re_[k] * re_[k] + im_[k] * im_[k]) * scale;
        if (k >= binLo_ && k <= binHi_) band += pw;
        int q = (int)((powToDb(pw) + 130.f) * 2.f);
        q = q < 0 ? 0 : (q > 255 ? 255 : q);
        hist_[k * 256 + q]++;
      }
      frameBandDb_[m] = powToDb(band);
      continue;
    }

    // ---- 第 2 遍：软阈值谱门限 ----
    int activeBins = 0, loudBins = 0;
    for (int k = 0; k < kBins; k++) {
      float pw = (re_[k] * re_[k] + im_[k] * im_[k]) * scale;
      float db = powToDb(pw);
      float x = (db - thrDb_[k]) * invKnee;
      x = clampf(x, 0.f, 1.f);
      x = x * x * (3.f - 2.f * x);
      float gk = floorLin + (1.f - floorLin) * x;
      if (k < binHp_ || k > binHi_ + 4) gk = floorLin;
      g[k] = gk;
      if (k >= binLo_ && k <= binHi_ && db > thrDb_[k] + p_.activeExcessDb) activeBins++;
      if (k >= binHp_ && k <= binHi_ && db > thrDb_[k] + 10.f) loudBins++;
    }
    uint8_t flags = 0;
    if (activeBins >= p_.activeMinBins) flags |= 1;
    if (loudBins >= bbNeed) flags |= 2;
    frameFlags_[m] = flags;
    // 频率方向 [1 2 1]/4 平滑 + 时间方向“快起慢落”
    float prev = g[0];
    for (int k = 0; k < kBins; k++) {
      float nx = (k + 1 < kBins) ? g[k + 1] : g[k];
      float sm = 0.25f * prev + 0.5f * g[k] + 0.25f * nx;
      prev = g[k];
      float rel = gain_[k] * p_.releasePerHop;
      gain_[k] = sm > rel ? sm : (rel > floorLin ? rel : floorLin);
    }
    for (int k = 0; k < kBins; k++) {
      re_[k] *= gain_[k];
      im_[k] *= gain_[k];
      if (k > 0 && k < kFFT / 2) {
        re_[kFFT - k] *= gain_[k];
        im_[kFFT - k] *= gain_[k];
      }
    }
    fft(re_, im_, true);
    const float invN = 1.f / kFFT;
    for (int i = 0; i < kHop; i++) {
      float y = ola_[i] + re_[i] * invN * win_[i];
      long j = s + i;
      if (j >= 0 && (size_t)j < len) {
        float v = y * 32768.f;
        work_[j] = (int16_t)clampf(v, -32768.f, 32767.f);
      }
      ola_[i] = re_[i + kHop] * invN * win_[i + kHop];
    }
  }
}

ProcessResult ClipProcessor::process(const uint8_t* flac, size_t flacLen, const Window* wins, int nWins) {
  ProcessResult r;
  float regionStart = 0;
  size_t len = 0;
  if (!decode(flac, flacLen, wins, nWins, r, regionStart, len)) return r;
  if (len < (size_t)kOutRate) { r.reason = "too short"; return r; }
  if (r.clipFrac > p_.maxClipFrac) { r.reason = "clipping"; return r; }
  if (debugTap) { memcpy(debugTap, work_, len * sizeof(int16_t)); debugTapLen = len; debugRegionStart = regionStart; }

  // ---- 第 1 遍：噪声底 ----
  memset(hist_, 0, kBins * 256 * sizeof(uint16_t));
  stft(len, false);
  const int target = (int)(p_.noisePercentile * nFrames_);
  float noiseBand = 0;
  for (int k = 0; k < kBins; k++) {
    int acc = 0, q = 0;
    for (; q < 255; q++) {
      acc += hist_[k * 256 + q];
      if (acc > target) break;
    }
    float nd = q * 0.5f - 130.f;
    thrDb_[k] = nd + p_.gateThreshDb;
    if (k >= binLo_ && k <= binHi_) noiseBand += dbToPow(nd);
  }
  noiseBandDb_ = powToDb(noiseBand);

  // ---- 第 2 遍：降噪 ----
  stft(len, true);

  // ---- 降噪后 SNR：活动帧 vs 远离活动帧(±3帧)的背景帧 ----
  {
    double sa = 0, sb = 0;
    long na = 0, nb = 0;
    for (int m = 1; m < nFrames_ - 1; m++) {
      long b = (long)m * kHop - kHop / 2, e = b + kHop;
      if (b < 0 || e > (long)len) continue;
      bool act = frameFlags_[m] & 1, near = false;
      for (int d = -3; d <= 3 && !near; d++) {
        int k = m + d;
        if (k >= 0 && k < nFrames_ && (frameFlags_[k] & 1)) near = true;
      }
      double s = 0;
      for (long i = b; i < e; i++) { double v = work_[i]; s += v * v; }
      if (act) { sa += s; na += e - b; }
      else if (!near) { sb += s; nb += e - b; }
    }
    double ra = na ? sa / na : 0, rb = nb ? sb / nb : 0;
    if (nb < kOutRate / 4) rb = 0;  // 背景帧太少时不可靠，后面用噪声底估计
    r.postSnrDb = (rb > 0 && ra > 0) ? (float)(10.0 * log10(ra / rb)) : 40.f;
  }

  // ---- 质量判定（只看检测窗内的帧）----
  const float fps = (float)kOutRate / kHop;  // 帧/秒；帧 m 中心在 m*hop
  auto frameOf = [&](float sec) {
    int f = (int)lrintf((sec - regionStart) * fps);
    return f < 0 ? 0 : (f >= nFrames_ ? nFrames_ - 1 : f);
  };
  int f0 = 0, f1 = nFrames_ - 1;
  if (nWins > 0) {
    float ws = wins[0].start, we = wins[0].end;
    for (int i = 1; i < nWins; i++) {
      if (wins[i].start < ws) ws = wins[i].start;
      if (wins[i].end > we) we = wins[i].end;
    }
    f0 = frameOf(ws);
    f1 = frameOf(we);
  }
  int total = 0, active = 0, broad = 0;
  // 90% 分位的带内能量：用 0.5 dB 直方图（复用 hist_ 前 256 个计数）
  uint16_t* h = hist_;
  memset(h, 0, 256 * sizeof(uint16_t));
  for (int m = f0; m <= f1; m++) {
    bool inWin = (nWins == 0);
    float tm = regionStart + m / fps;
    for (int i = 0; i < nWins && !inWin; i++) inWin = tm >= wins[i].start - 0.1f && tm <= wins[i].end + 0.1f;
    if (!inWin) continue;
    total++;
    if (frameFlags_[m] & 1) active++;
    if (frameFlags_[m] & 2) broad++;
    int q = (int)((frameBandDb_[m] + 130.f) * 2.f);
    h[q < 0 ? 0 : (q > 255 ? 255 : q)]++;
  }
  if (total == 0) { r.reason = "window outside audio"; return r; }
  {
    int acc = 0, q = 0, need = (int)(0.9f * total);
    for (; q < 255; q++) { acc += h[q]; if (acc > need) break; }
    r.snrDb = (q * 0.5f - 130.f) - noiseBandDb_;
  }
  r.activeFrac = (float)active / total;
  r.broadbandFrac = (float)broad / total;
  if (r.snrDb < p_.minSnrDb) { r.reason = "low SNR (noise only?)"; return r; }
  if (r.postSnrDb < p_.minPostSnrDb) { r.reason = "bird not clear after denoise"; return r; }
  if (r.activeFrac < p_.minActiveFrac) { r.reason = "too little bird activity"; return r; }
  if (r.broadbandFrac > p_.maxBroadbandFrac) { r.reason = "broadband noise (wind/rain/handling)"; return r; }

  // ---- 裁剪：在检测窗 ±searchPad 内找第一/最后一个活动帧 ----
  int sf0 = frameOf((nWins ? regionStart + f0 / fps : regionStart) - p_.searchPadSec);
  int sf1 = frameOf((nWins ? regionStart + f1 / fps : regionStart + len / (float)kOutRate) + p_.searchPadSec);
  int a0 = -1, a1 = -1;
  for (int m = sf0; m <= sf1; m++)
    if (frameFlags_[m] & 1) { if (a0 < 0) a0 = m; a1 = m; }
  if (a0 < 0) { r.reason = "no active frames"; return r; }
  const int maxSegFrames = (int)(p_.maxSegSec * fps);
  if (a1 - a0 > maxSegFrames) {  // 选活动帧最多的一段
    int best = a0, bestCnt = -1, cnt = 0;
    for (int m = a0; m <= a1; m++) {
      cnt += (frameFlags_[m] & 1);
      if (m - a0 >= maxSegFrames) cnt -= (frameFlags_[m - maxSegFrames] & 1);
      if (m - a0 >= maxSegFrames - 1 && cnt > bestCnt) { bestCnt = cnt; best = m - maxSegFrames + 1; }
    }
    a0 = best;
    a1 = best + maxSegFrames - 1;
    while (a1 > a0 && !(frameFlags_[a1] & 1)) a1--;
  }
  long segS = (long)a0 * kHop - kHop - (long)(p_.padBeforeSec * kOutRate);
  long segE = (long)a1 * kHop + kHop + (long)(p_.padAfterSec * kOutRate);
  long minLen = (long)(p_.minSegSec * kOutRate);
  if (segE - segS < minLen) {
    long d = (minLen - (segE - segS)) / 2;
    segS -= d;
    segE += d;
  }
  if (segS < 0) segS = 0;
  if (segE > (long)len) segE = (long)len;
  if (segE - segS > (long)(p_.maxSegSec * kOutRate) + 2 * kHop) segE = segS + (long)(p_.maxSegSec * kOutRate);
  if (segE - segS < kOutRate / 2) { r.reason = "segment too short"; return r; }

  // ---- 响度归一化：只统计活动帧 ----
  double ss = 0;
  long cntS = 0;
  int peak = 1;
  for (long i = segS; i < segE; i++) {
    int v = work_[i] < 0 ? -work_[i] : work_[i];
    if (v > peak) peak = v;
  }
  for (int m = a0; m <= a1; m++) {
    if (!(frameFlags_[m] & 1)) continue;
    long b = (long)m * kHop - kHop / 2, e = b + kHop;
    if (b < segS) b = segS;
    if (e > segE) e = segE;
    for (long i = b; i < e; i++) { double v = work_[i] / 32768.0; ss += v * v; }
    cntS += (e > b ? e - b : 0);
  }
  float rms = cntS ? (float)sqrt(ss / cntS) : 0.f;
  if (rms < 1e-5f) { r.reason = "silent after gating"; return r; }
  const float T = 0.6f, ceil_ = 0.97f;
  float gLin = powf(10.f, p_.targetRmsDbfs / 20.f) / rms;
  float gMax = powf(10.f, p_.maxGainDb / 20.f);
  if (gLin > gMax) gLin = gMax;
  float pk = peak / 32768.f;
  if (gLin * pk > p_.maxDriveIntoLimiter * T) gLin = p_.maxDriveIntoLimiter * T / pk;
  r.gainDb = 20.f * log10f(gLin);

  const long n = segE - segS;
  const long fin = (long)(p_.fadeInSec * kOutRate), fout = (long)(p_.fadeOutSec * kOutRate);
  // 帧级扩展器目标：附近有活动帧 = 1，否则 = expLo；逐样本一阶平滑（约 15 ms）
  const float expLo = powf(10.f, p_.expanderDb / 20.f);
  auto expTarget = [&](long sample) {
    int m = (int)((sample + kHop) / kHop);
    for (int d = -p_.expanderHold; d <= p_.expanderLookAhead; d++) {
      int k = m + d;
      if (k >= 0 && k < nFrames_ && (frameFlags_[k] & 1)) return 1.f;
    }
    return expLo;
  };
  const float expCoef = 1.f - expf(-1.f / (0.015f * kOutRate));
  float env = expTarget(segS);
  float tgt = env;
  for (long i = 0; i < n; i++) {
    if ((i & 63) == 0) tgt = expTarget(segS + i);
    env += (tgt - env) * expCoef;
    float y = work_[segS + i] / 32768.f * gLin * env;
    float ay = fabsf(y);
    if (ay > T) {  // tanh 软限幅
      float o = T + (ceil_ - T) * tanhf((ay - T) / (ceil_ - T));
      y = y < 0 ? -o : o;
    }
    float fade = 1.f;
    if (i < fin) fade = (float)i / fin;
    if (i > n - fout) fade = (float)(n - i) / fout;
    fade = fade * fade * (3.f - 2.f * fade);
    work_[segS + i] = (int16_t)lrintf(clampf(y * fade * 32767.f, -32767.f, 32767.f));
  }
  r.segOffset = (size_t)segS;
  r.segLen = (size_t)n;
  r.segStartSec = regionStart + segS / (float)kOutRate;
  r.ok = true;
  r.reason = "ok";
  return r;
}

}  // namespace dawn
