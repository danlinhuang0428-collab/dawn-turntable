/* clipprep.h — 拿到一段 24 kHz 录音之后：判断要不要播、剪掉没鸟的部分、把音量拉到正常
 *
 * 和 birddet.h 一样是纯 C，板子和电脑（ai/preview.py）共用。
 *
 *   1. 太小声（峰值 < −50 dB）→ 跳过：只剩几位有效数据，放大后全是数字噪音
 *   2. 有模型：每 1 秒块算“有鸟”概率；整段最高分 < BIRD_THR → 跳过
 *      没模型（还没训练）：用 BirdNET 给的 3 秒窗口代替
 *   3. 保留有鸟的块，前后各多留 0.5 秒，相邻的合并；每段 20 ms 淡入淡出，拼在一起
 *   4. 剩下不到 1 秒 → 跳过
 *   5. 峰值拉到 −3 dB（最多放大 45 dB）
 */
#ifndef CLIPPREP_H
#define CLIPPREP_H
#include "birddet.h"

#define CP_MIN_PEAK_DB  -50.0f
#define CP_TARGET_DB     -3.0f
#define CP_MAX_GAIN_DB   45.0f
#define CP_PAD_S          0.5f
#define CP_FADE_S         0.02f
#define CP_MIN_OUT_S      1.0f
#define CP_MAXP           64

#ifdef __cplusplus
extern "C" {
#endif

typedef struct { float a, b; } cp_win;           /* BirdNET 窗口（秒） */

enum { CP_OK = 0, CP_QUIET, CP_NOBIRD, CP_SHORT };
static const char* cp_reason[] = { "ok", "too quiet", "no bird", "too short" };

static float cp_peak_db(const int16_t* x, int n) {
  int m = 0; for (int i = 0; i < n; i++) { int a = x[i] < 0 ? -x[i] : x[i]; if (a > m) m = a; }
  return 20.f * log10f(m / 32768.f + 1e-9f);
}

/* pcm 原地改写。feat 至少 bd_frames(n)*BD_NMEL 个 float，tmp 至少 bd_frames(n) 个。
 * W == NULL 表示还没有训练好的模型。返回 CP_*；*n_out 是处理后的样本数；*score 是整段最高分（没模型时为 -1）。 */
static int cp_prepare(int16_t* pcm, int n, const float* W, float thr, float keep_thr,
                      const cp_win* wins, int nw, float* feat, float* tmp, int* n_out, float* score) {
  *n_out = 0; *score = -1;
  if (n <= 0 || cp_peak_db(pcm, n) < CP_MIN_PEAK_DB) return CP_QUIET;

  int T = bd_frames(n), P = bd_npatches(T);
  if (P > CP_MAXP) P = CP_MAXP;
  unsigned char keep[CP_MAXP];
  if (W) {
    float probs[CP_MAXP], best = 0;
    bd_logmel(pcm, n, feat);
    bd_normalize(feat, T, tmp);
    P = bd_detect(W, feat, T, probs, P);
    for (int i = 0; i < P; i++) if (probs[i] > best) best = probs[i];
    *score = best;
    if (best < thr) return CP_NOBIRD;
    for (int i = 0; i < P; i++) keep[i] = probs[i] >= keep_thr || probs[i] == best;
  } else {
    int any = 0;
    for (int i = 0; i < P; i++) {
      float a = i * 0.5f, b = a + 1.0f; keep[i] = 0;
      for (int k = 0; k < nw; k++) if (wins[k].a < b && wins[k].b > a) keep[i] = 1;
      any |= keep[i];
    }
    if (!any) for (int i = 0; i < P; i++) keep[i] = 1;   /* 没有窗口信息就整段保留 */
  }

  /* 块 → 样本区间（前后加 0.5 s），合并成若干段，原地往前拷 */
  const int pad = (int)(CP_PAD_S * BD_SR), fade = (int)(CP_FADE_S * BD_SR);
  int w = 0, i = 0;
  while (i < P) {
    if (!keep[i]) { i++; continue; }
    int j = i; while (j + 1 < P && keep[j + 1]) j++;
    int s = i * BD_STRIDE * BD_HOP - pad, e = (j * BD_STRIDE + BD_PATCH) * BD_HOP + pad;
    /* 和后面隔得很近（< 2×pad）的块并进来 */
    int k = j + 1;
    while (k < P) {
      if (!keep[k]) { k++; continue; }
      int s2 = k * BD_STRIDE * BD_HOP - pad;
      if (s2 <= e) { int j2 = k; while (j2 + 1 < P && keep[j2 + 1]) j2++; e = (j2 * BD_STRIDE + BD_PATCH) * BD_HOP + pad; j = j2; k = j2 + 1; }
      else break;
    }
    if (s < w) s = w;                     /* 不会和已经拷过的重叠（s ≥ w 保证原地拷贝安全） */
    if (s < 0) s = 0;
    if (e > n) e = n;
    int len = e - s;
    if (len > 0) {
      memmove(pcm + w, pcm + s, (size_t)len * sizeof(int16_t));
      int f = fade < len / 2 ? fade : len / 2;
      for (int t = 0; t < f; t++) {
        float g = (float)t / f;
        pcm[w + t] = (int16_t)(pcm[w + t] * g);
        pcm[w + len - 1 - t] = (int16_t)(pcm[w + len - 1 - t] * g);
      }
      w += len;
    }
    i = j + 1;
  }
  if (w < (int)(CP_MIN_OUT_S * BD_SR)) return CP_SHORT;

  /* 音量拉到 −3 dB */
  float pk = cp_peak_db(pcm, w);
  float gdb = CP_TARGET_DB - pk; if (gdb > CP_MAX_GAIN_DB) gdb = CP_MAX_GAIN_DB; if (gdb < 0) gdb = 0;
  float g = powf(10.f, gdb / 20.f);
  for (int t = 0; t < w; t++) { float v = pcm[t] * g; pcm[t] = (int16_t)(v > 32767.f ? 32767 : v < -32768.f ? -32768 : v); }
  *n_out = w;
  return CP_OK;
}

#ifdef __cplusplus
}
#endif
#endif
