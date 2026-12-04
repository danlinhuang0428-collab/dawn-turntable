/* birddet.h — 鸟叫检测：重采样 + 对数梅尔频谱 + 小 CNN
 *
 * 板子（ESP32）和电脑（训练脚本通过 ctypes 调用）用的是同一份代码，
 * 所以训练时看到的特征和板子上算出来的特征完全一样。
 *
 * 流程：任意采样率 int16 → 24 kHz → 每 10 ms 一帧、32 个梅尔频段（1–11 kHz）
 *      → 每个频段减去整段的第 20 百分位（去掉底噪和台站增益差异）
 *      → 每 1 秒一块（每 0.5 秒滑动一次）送进 CNN → 每块一个“有鸟”概率
 *
 * 纯 C99，不依赖任何库。权重是一个 float 数组（bird_model.h 里的 BIRD_W）。
 */
#ifndef BIRDDET_H
#define BIRDDET_H
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif

#define BD_SR      24000
#define BD_NFFT    512
#define BD_HOP     240          /* 10 ms */
#define BD_NMEL    32
#define BD_FMIN    1000.0f
#define BD_FMAX    11000.0f
#define BD_PATCH   100          /* 1 s = 100 帧 */
#define BD_STRIDE  50           /* 0.5 s */
#define BD_FLOOR_Q 0.20f        /* 底噪百分位 */

/* 网络结构（改这里必须同时改 train.py） */
#define BD_C1 8
#define BD_C2 16
#define BD_C3 32
#define BD_H1 16
#define BD_NW (BD_C1*9 + BD_C1 + BD_C2*BD_C1*9 + BD_C2 + BD_C3*BD_C2*9 + BD_C3 + BD_H1*BD_C3 + BD_H1 + BD_H1 + 1)

#ifdef __cplusplus
extern "C" {
#endif

/* ---------------- 重采样（流式，任意采样率 → 24 kHz） ---------------- */
#define BD_RS_HALF   16          /* 每边 16 个点，共 32 点的加窗 sinc */
#define BD_RS_PHASES 64
#define BD_RS_BUF    4096

typedef struct {
  double step, c;                /* step = 输入采样率/24000；c = 下一个输出点在输入里的位置 */
  int64_t x0;                    /* buf[0] 的输入下标 */
  int nx;
  float buf[BD_RS_BUF];
  float tab[BD_RS_PHASES + 1][2 * BD_RS_HALF];
} bd_rs;

static void bd_rs_init(bd_rs* r, int sr) {
  memset(r, 0, sizeof *r);
  r->step = (double)sr / BD_SR;
  double fc = 11000.0 / sr;                       /* 低通截止（归一化） */
  if (fc > 0.5) fc = 0.5;
  for (int p = 0; p <= BD_RS_PHASES; p++) {
    double frac = (double)p / BD_RS_PHASES, s = 0;
    for (int j = 0; j < 2 * BD_RS_HALF; j++) {
      double d = (j - BD_RS_HALF + 1) - frac;     /* 采样点到输出位置的距离 */
      double x = 2 * fc * d;
      double h = (fabs(x) < 1e-9) ? 2 * fc : sin(M_PI * x) / (M_PI * d);
      double w = 0.5 + 0.5 * cos(M_PI * d / (BD_RS_HALF + 0.5));   /* Hann 窗 */
      r->tab[p][j] = (float)(h * w); s += h * w;
    }
    for (int j = 0; j < 2 * BD_RS_HALF; j++) r->tab[p][j] /= (float)s;
  }
  r->x0 = -(BD_RS_HALF - 1);                      /* 开头补 15 个 0 */
  r->nx = BD_RS_HALF - 1;
}

/* 处理一批输入；in == NULL 表示结束（补 0 把尾巴输出完）。返回写进 out 的个数。 */
static int bd_rs_feed(bd_rs* r, const int16_t* in, int n, int16_t* out, int maxout) {
  int no = 0, done = 0, flush = (in == NULL);
  if (flush) n = 2 * BD_RS_HALF;
  for (;;) {
    while (done < n && r->nx < BD_RS_BUF) { r->buf[r->nx++] = flush ? 0.f : in[done] / 32768.f; done++; }
    for (;;) {
      int64_t ic = (int64_t)floor(r->c);
      if (ic + BD_RS_HALF >= r->x0 + r->nx || no >= maxout) break;
      double frac = r->c - ic;
      const float* k = r->tab[(int)(frac * BD_RS_PHASES + 0.5)];
      const float* x = r->buf + (ic - BD_RS_HALF + 1 - r->x0);
      float acc = 0;
      for (int j = 0; j < 2 * BD_RS_HALF; j++) acc += k[j] * x[j];
      float v = acc * 32768.f;
      out[no++] = (int16_t)(v > 32767.f ? 32767 : v < -32768.f ? -32768 : lrintf(v));
      r->c += r->step;
    }
    /* 丢掉不再需要的旧样本 */
    int64_t keep = (int64_t)floor(r->c) - BD_RS_HALF + 1;
    int drop = (int)(keep - r->x0);
    if (drop > 0) {
      if (drop > r->nx) drop = r->nx;
      memmove(r->buf, r->buf + drop, (r->nx - drop) * sizeof(float));
      r->nx -= drop; r->x0 += drop;
    }
    if (done >= n || no >= maxout) break;
  }
  return no;
}

/* ---------------- 对数梅尔频谱 ---------------- */
typedef struct { float win[BD_NFFT]; float cs[BD_NFFT / 2], sn[BD_NFFT / 2];
                 int16_t mlo[BD_NMEL], mhi[BD_NMEL]; float mw[BD_NMEL][64]; int ready; } bd_tables;
static bd_tables bd_T;

static float bd_hz2mel(float f) { return 2595.f * log10f(1.f + f / 700.f); }
static float bd_mel2hz(float m) { return 700.f * (powf(10.f, m / 2595.f) - 1.f); }

static void bd_init_tables(void) {
  if (bd_T.ready) return;
  for (int i = 0; i < BD_NFFT; i++) bd_T.win[i] = 0.5f - 0.5f * cosf(2 * (float)M_PI * i / BD_NFFT);
  for (int i = 0; i < BD_NFFT / 2; i++) { bd_T.cs[i] = cosf(2 * (float)M_PI * i / BD_NFFT); bd_T.sn[i] = -sinf(2 * (float)M_PI * i / BD_NFFT); }
  float m0 = bd_hz2mel(BD_FMIN), m1 = bd_hz2mel(BD_FMAX), pts[BD_NMEL + 2];
  for (int i = 0; i < BD_NMEL + 2; i++) pts[i] = bd_mel2hz(m0 + (m1 - m0) * i / (BD_NMEL + 1)) * BD_NFFT / BD_SR;
  for (int m = 0; m < BD_NMEL; m++) {
    float l = pts[m], c = pts[m + 1], h = pts[m + 2];
    int lo = (int)ceilf(l), hi = (int)floorf(h);
    if (hi - lo + 1 > 64) hi = lo + 63;
    bd_T.mlo[m] = (int16_t)lo; bd_T.mhi[m] = (int16_t)hi;
    for (int k = lo; k <= hi; k++) bd_T.mw[m][k - lo] = (k <= c) ? (k - l) / (c - l) : (h - k) / (h - c);
  }
  bd_T.ready = 1;
}

static void bd_fft(float* re, float* im) {          /* 原地 512 点 FFT */
  const int N = BD_NFFT;
  for (int i = 1, j = 0; i < N; i++) {
    int bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit;
    if (i < j) { float t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (int len = 2; len <= N; len <<= 1) {
    int st = N / len;
    for (int i = 0; i < N; i += len)
      for (int k = 0; k < len / 2; k++) {
        float wr = bd_T.cs[k * st], wi = bd_T.sn[k * st];
        float* ar = re + i + k; float* ai = im + i + k; float* br = re + i + k + len / 2; float* bi = im + i + k + len / 2;
        float tr = *br * wr - *bi * wi, ti = *br * wi + *bi * wr;
        *br = *ar - tr; *bi = *ai - ti; *ar += tr; *ai += ti;
      }
  }
}

static int bd_frames(int n) { return n < BD_NFFT ? 1 : 1 + (n - BD_NFFT) / BD_HOP; }

/* pcm: 24 kHz 单声道；feat: T*BD_NMEL（T = bd_frames(n)） */
static void bd_logmel(const int16_t* pcm, int n, float* feat) {
  bd_init_tables();
  int T = bd_frames(n);
  static float re[BD_NFFT], im[BD_NFFT], p[BD_NFFT / 2 + 1];   /* static：板子主循环的栈只有几 KB */
  for (int t = 0; t < T; t++) {
    int s = t * BD_HOP;
    for (int i = 0; i < BD_NFFT; i++) { re[i] = (s + i < n ? pcm[s + i] / 32768.f : 0.f) * bd_T.win[i]; im[i] = 0; }
    bd_fft(re, im);
    for (int k = 0; k <= BD_NFFT / 2; k++) p[k] = re[k] * re[k] + im[k] * im[k];
    for (int m = 0; m < BD_NMEL; m++) {
      float e = 0;
      for (int k = bd_T.mlo[m]; k <= bd_T.mhi[m]; k++) e += p[k] * bd_T.mw[m][k - bd_T.mlo[m]];
      feat[t * BD_NMEL + m] = logf(e + 1e-8f);
    }
  }
}

static int bd_cmpf(const void* a, const void* b) { float x = *(const float*)a, y = *(const float*)b; return (x > y) - (x < y); }

/* 每个频段减去整段的第 20 百分位；tmp 至少 T 个 float */
static void bd_normalize(float* feat, int T, float* tmp) {
  for (int m = 0; m < BD_NMEL; m++) {
    for (int t = 0; t < T; t++) tmp[t] = feat[t * BD_NMEL + m];
    qsort(tmp, T, sizeof(float), bd_cmpf);
    float q = tmp[(int)(BD_FLOOR_Q * (T - 1))];
    for (int t = 0; t < T; t++) feat[t * BD_NMEL + m] -= q;
  }
}

/* ---------------- CNN ---------------- */
/* 3×3 卷积（补零）+ ReLU，可选 2×2 最大池化。x: [ci][H][W] → y: [co][H/p][W/p]
 * y == NULL 时不存输出，只把每个通道的全局最大值写进 gmax[co]（省一块 25 KB 的缓冲） */
static void bd_conv(const float* x, int ci, int H, int W, const float* w, const float* b, int co, int pool, float* y, float* gmax) {
  if (!y) for (int o = 0; o < co; o++) gmax[o] = 0;
  int Ho = H / pool, Wo = W / pool;
  for (int o = 0; o < co; o++)
    for (int i = 0; i < Ho; i++)
      for (int j = 0; j < Wo; j++) {
        float best = 0;                                       /* ReLU 之后最小就是 0 */
        for (int di = 0; di < pool; di++)
          for (int dj = 0; dj < pool; dj++) {
            int r = i * pool + di, c = j * pool + dj;
            float acc = b[o];
            for (int k = 0; k < ci; k++) {
              const float* wk = w + (o * ci + k) * 9; const float* xk = x + k * H * W;
              for (int u = -1; u <= 1; u++) {
                int rr = r + u; if (rr < 0 || rr >= H) continue;
                for (int v = -1; v <= 1; v++) {
                  int cc = c + v; if (cc < 0 || cc >= W) continue;
                  acc += wk[(u + 1) * 3 + (v + 1)] * xk[rr * W + cc];
                }
              }
            }
            if (acc > best) best = acc;
          }
        if (y) y[(o * Ho + i) * Wo + j] = best; else if (best > gmax[o]) gmax[o] = best;
      }
}

/* 一块 1 秒特征 [100][32] → logit */
static float bd_patch_logit(const float* W, const float* patch) {
  static float a1[BD_C1 * 50 * 16], a2[BD_C2 * 25 * 8];
  const float *w1 = W, *b1 = w1 + BD_C1 * 9, *w2 = b1 + BD_C1, *b2 = w2 + BD_C2 * BD_C1 * 9,
              *w3 = b2 + BD_C2, *b3 = w3 + BD_C3 * BD_C2 * 9, *f1 = b3 + BD_C3, *g1 = f1 + BD_H1 * BD_C3,
              *f2 = g1 + BD_H1, *g2 = f2 + BD_H1;
  float g[BD_C3], h[BD_H1];
  bd_conv(patch, 1, BD_PATCH, BD_NMEL, w1, b1, BD_C1, 2, a1, 0);
  bd_conv(a1, BD_C1, 50, 16, w2, b2, BD_C2, 2, a2, 0);
  bd_conv(a2, BD_C2, 25, 8, w3, b3, BD_C3, 1, 0, g);
  for (int i = 0; i < BD_H1; i++) { float s = g1[i]; for (int c = 0; c < BD_C3; c++) s += f1[i * BD_C3 + c] * g[c]; h[i] = s > 0 ? s : 0; }
  float z = g2[0]; for (int i = 0; i < BD_H1; i++) z += f2[i] * h[i];
  return z;
}

static int bd_npatches(int T) { return T <= BD_PATCH ? 1 : 1 + (T - BD_PATCH) / BD_STRIDE; }

/* 整段：feat 已经 normalize 过。probs[i] 是第 i 块（起点 i*0.5 s，长 1 s）有鸟的概率。返回块数。 */
static int bd_detect(const float* W, const float* feat, int T, float* probs, int maxp) {
  static float patch[BD_PATCH * BD_NMEL];
  int P = bd_npatches(T); if (P > maxp) P = maxp;
  for (int i = 0; i < P; i++) {
    int s = i * BD_STRIDE;
    for (int t = 0; t < BD_PATCH; t++)
      for (int m = 0; m < BD_NMEL; m++) patch[t * BD_NMEL + m] = (s + t < T) ? feat[(s + t) * BD_NMEL + m] : 0.f;
    probs[i] = 1.f / (1.f + expf(-bd_patch_logit(W, patch)));
  }
  return P;
}

#ifdef __cplusplus
}
#endif
#endif
