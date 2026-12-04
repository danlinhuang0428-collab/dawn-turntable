// 电脑端测试：用与 ESP32 完全相同的 clip_processor 处理真实 BirdWeather 录音
// 用法：每行 "<flac路径> <start秒> <end秒> [标签]" 从 stdin 读入
//   ./test_dsp out_dir < list.txt
// 输出：out_dir/NN_ok.wav（处理后的片段）以及 playlist.wav（模拟板子连续播放）
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <time.h>

#include "../src/clip_processor.h"

static void writeWav(const char* path, const int16_t* d, size_t n, int rate) {
  FILE* f = fopen(path, "wb");
  if (!f) return;
  uint32_t dataBytes = n * 2, riff = 36 + dataBytes, br = rate * 2, fmtLen = 16, sr = rate;
  uint16_t fmt = 1, ch = 1, ba = 2, bits = 16;
  fwrite("RIFF", 1, 4, f); fwrite(&riff, 4, 1, f); fwrite("WAVEfmt ", 1, 8, f);
  fwrite(&fmtLen, 4, 1, f); fwrite(&fmt, 2, 1, f); fwrite(&ch, 2, 1, f); fwrite(&sr, 4, 1, f);
  fwrite(&br, 4, 1, f); fwrite(&ba, 2, 1, f); fwrite(&bits, 2, 1, f);
  fwrite("data", 1, 4, f); fwrite(&dataBytes, 4, 1, f); fwrite(d, 2, n, f);
  fclose(f);
}

// ---- 频谱图（BMP），上：降噪前；下：降噪后。红线=API 检测窗，青线=最终裁剪片段 ----
static void fftc(float* re, float* im, int n) {
  for (int i = 1, j = 0; i < n; i++) {
    int bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { float t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (int len = 2; len <= n; len <<= 1) {
    float a = -2 * M_PI / len;
    for (int i = 0; i < n; i += len)
      for (int k = 0; k < len / 2; k++) {
        float wr = cosf(a * k), wi = sinf(a * k);
        int p = i + k, q = p + len / 2;
        float xr = re[q] * wr - im[q] * wi, xi = re[q] * wi + im[q] * wr;
        re[q] = re[p] - xr; im[q] = im[p] - xi; re[p] += xr; im[p] += xi;
      }
  }
}
static void colormap(float t, uint8_t* bgr) {
  t = t < 0 ? 0 : (t > 1 ? 1 : t);
  float r = fminf(1, 1.6f * t), g = fmaxf(0, fminf(1, 1.8f * t - 0.6f)), b = fmaxf(0, fminf(1, 0.5f - fabsf(t - 0.25f) * 2)) + fmaxf(0, t - 0.85f) * 4;
  bgr[0] = (uint8_t)(fminf(1, b) * 255); bgr[1] = (uint8_t)(g * 255); bgr[2] = (uint8_t)(r * 255);
}
static void specImage(const char* path, const int16_t* a, const int16_t* b, size_t n, float regionStart, float ws,
                      float we, float segS, float segE) {
  const int N = 512, hop = 128, H = 128;  // 每行 2 个 bin 合并 → 0–12 kHz
  int W = (int)(n / hop);
  if (W < 1) return;
  int rowBytes = (W * 3 + 3) & ~3, imgH = 2 * H + 4;
  uint8_t* img = (uint8_t*)calloc(rowBytes * imgH, 1);
  float re[512], im[512];
  for (int half = 0; half < 2; half++) {
    const int16_t* x = half ? b : a;
    for (int c = 0; c < W; c++) {
      for (int i = 0; i < N; i++) {
        long j = (long)c * hop + i - N / 2;
        float w = 0.5f - 0.5f * cosf(2 * M_PI * i / N);
        re[i] = (j >= 0 && (size_t)j < n) ? x[j] / 32768.f * w : 0; im[i] = 0;
      }
      fftc(re, im, N);
      for (int y = 0; y < H; y++) {
        float p = re[2 * y] * re[2 * y] + im[2 * y] * im[2 * y] + re[2 * y + 1] * re[2 * y + 1] + im[2 * y + 1] * im[2 * y + 1];
        float db = 10 * log10f(p + 1e-12f);
        int row = half ? y : H + 4 + y;  // BMP 自下而上：下半张=降噪后
        colormap((db + 75) / 75, img + row * rowBytes + c * 3);
      }
    }
  }
  auto vline = [&](float sec, uint8_t B, uint8_t G, uint8_t R) {
    int c = (int)((sec - regionStart) * 24000 / hop);
    if (c < 0 || c >= W) return;
    for (int r = 0; r < imgH; r++) { uint8_t* px = img + r * rowBytes + c * 3; px[0] = B; px[1] = G; px[2] = R; }
  };
  vline(ws, 0, 0, 255); vline(we, 0, 0, 255);
  if (segE > segS) { vline(segS, 255, 255, 0); vline(segE, 255, 255, 0); }
  FILE* f = fopen(path, "wb");
  uint32_t dsz = rowBytes * imgH, fsz = 54 + dsz, off = 54, hsz = 40, zero = 0, res = 2835;
  int32_t w32 = W, h32 = imgH;
  uint16_t planes = 1, bpp = 24;
  fwrite("BM", 1, 2, f); fwrite(&fsz, 4, 1, f); fwrite(&zero, 4, 1, f); fwrite(&off, 4, 1, f);
  fwrite(&hsz, 4, 1, f); fwrite(&w32, 4, 1, f); fwrite(&h32, 4, 1, f); fwrite(&planes, 2, 1, f); fwrite(&bpp, 2, 1, f);
  fwrite(&zero, 4, 1, f); fwrite(&dsz, 4, 1, f); fwrite(&res, 4, 1, f); fwrite(&res, 4, 1, f); fwrite(&zero, 4, 1, f); fwrite(&zero, 4, 1, f);
  fwrite(img, 1, dsz, f);
  fclose(f);
  free(img);
}

int main(int argc, char** argv) {
  const char* outDir = argc > 1 ? argv[1] : ".";
  char pathBuf[1200];
  dawn::ProcessParams p;
  dawn::ClipProcessor proc;
  if (!proc.begin(malloc, p)) { fprintf(stderr, "alloc failed\n"); return 1; }
  proc.debugTap = (int16_t*)malloc(proc.workCapacity() * 2);
  size_t plCap = 24000 * 60 * 20, plLen = 0;
  int16_t* playlist = (int16_t*)calloc(plCap, 2);
  const size_t overlap = (size_t)(0.35f * dawn::kOutRate);
  char line[1024];
  int idx = 0, okCount = 0;
  printf("%-3s %-6s %-7s %-28s %6s %6s %6s %6s %6s %6s %5s %s\n", "#", "ok", "fmt", "file", "SNRdB", "post", "act", "bband",
         "gaindB", "len_s", "ms", "reason / label");
  while (fgets(line, sizeof line, stdin)) {
    char path[600], label[300] = "";
    float st, en;
    if (sscanf(line, "%599s %f %f %299[^\n]", path, &st, &en, label) < 3) continue;
    FILE* f = fopen(path, "rb");
    if (!f) continue;
    fseek(f, 0, SEEK_END);
    long sz = ftell(f);
    fseek(f, 0, SEEK_SET);
    uint8_t* buf = (uint8_t*)malloc(sz);
    fread(buf, 1, sz, f);
    fclose(f);
    dawn::Window w{st, en};
    clock_t t0 = clock();
    dawn::ProcessResult r = proc.process(buf, sz, &w, 1);
    free(buf);
    double ms = (clock() - t0) * 1000.0 / CLOCKS_PER_SEC;
    const char* base = strrchr(path, '/');
    base = base ? base + 1 : path;
    char fmt[16];
    snprintf(fmt, sizeof fmt, "%dk%dc%d", r.srcRate / 1000, r.srcChannels, r.srcBits);
    printf("%-3d %-6s %-7s %-28s %6.1f %6.1f %6.2f %6.2f %6.1f %6.2f %5.0f %s | %s\n", idx, r.ok ? "OK" : "REJECT", fmt, base,
           r.snrDb, r.postSnrDb, r.activeFrac, r.broadbandFrac, r.gainDb, r.segLen / (float)dawn::kOutRate, ms, r.reason, label);
    if (proc.debugTapLen) {
      snprintf(pathBuf, sizeof pathBuf, "%s/%02d_spec.bmp", outDir, idx);
      float ss = r.ok ? r.segStartSec : 0, se = r.ok ? r.segStartSec + r.segLen / 24000.f : 0;
      { char wp[1300]; snprintf(wp, sizeof wp, "%s/%02d_before.wav", outDir, idx); writeWav(wp, proc.debugTap, proc.debugTapLen, 24000);
        snprintf(wp, sizeof wp, "%s/%02d_afterfull.wav", outDir, idx); writeWav(wp, proc.work(), proc.debugTapLen, 24000); }
      specImage(pathBuf, proc.debugTap, proc.work(), proc.debugTapLen, proc.debugRegionStart, st, en, ss, se);
      proc.debugTapLen = 0;
    }
    if (r.ok) {
      okCount++;
      const int16_t* s = proc.work() + r.segOffset;
      snprintf(pathBuf, sizeof pathBuf, "%s/%02d_ok.wav", outDir, idx);
      writeWav(pathBuf, s, r.segLen, dawn::kOutRate);
      // 模拟播放器：与上一段交叉重叠 overlap 个样本
      size_t start = plLen > overlap ? plLen - overlap : 0;
      if (start + r.segLen > plCap) continue;
      if (plLen < start + r.segLen) plLen = start + r.segLen;
      for (size_t i = 0; i < r.segLen; i++) {
        int v = playlist[start + i] + s[i];
        playlist[start + i] = (int16_t)(v > 32767 ? 32767 : (v < -32768 ? -32768 : v));
      }
    }
    idx++;
  }
  snprintf(pathBuf, sizeof pathBuf, "%s/playlist.wav", outDir);
  writeWav(pathBuf, playlist, plLen, dawn::kOutRate);
  printf("\n%d / %d clips accepted, playlist %.1f s\n", okCount, idx, plLen / (float)dawn::kOutRate);
  return 0;
}
