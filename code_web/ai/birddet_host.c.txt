/* 电脑端：把板子上用的同一份 birddet.h + dr_flac.h 编译成动态库，给 train.py 调用。
 * 编译：cc -O2 -shared -fPIC -o libbirddet.so birddet_host.c   （train.py 会自动编译） */
#define DR_FLAC_IMPLEMENTATION
#define DR_FLAC_NO_STDIO_DEFAULT 0
#include "../firmware/dawn_turntable/dr_flac.h"
#include "../firmware/dawn_turntable/birddet.h"
#include "../firmware/dawn_turntable/clipprep.h"
#include <stdio.h>

static bd_rs RS;

/* 解码 FLAC 文件（任意采样率/声道）→ 24 kHz 单声道 int16。返回样本数，失败返回 -1。 */
int host_decode(const char* path, int16_t* out, int maxout) {
  drflac* f = drflac_open_file(path, NULL);
  if (!f) return -1;
  bd_rs_init(&RS, (int)f->sampleRate);
  int ch = f->channels, no = 0;
  int16_t buf[4096 * 8], mono[4096];
  for (;;) {
    drflac_uint64 got = drflac_read_pcm_frames_s16(f, 4096, buf);
    if (got == 0) break;
    for (drflac_uint64 i = 0; i < got; i++) { int s = 0; for (int c = 0; c < ch; c++) s += buf[i * ch + c]; mono[i] = (int16_t)(s / ch); }
    no += bd_rs_feed(&RS, mono, (int)got, out + no, maxout - no);
    if (no >= maxout) break;
  }
  if (no < maxout) no += bd_rs_feed(&RS, NULL, 0, out + no, maxout - no);
  drflac_close(f);
  return no;
}

int host_frames(int n) { return bd_frames(n); }
int host_npatches(int T) { return bd_npatches(T); }
int host_nw(void) { return BD_NW; }

void host_features(const int16_t* pcm, int n, float* feat) {
  int T = bd_frames(n);
  float* tmp = (float*)malloc(sizeof(float) * T);
  bd_logmel(pcm, n, feat);
  bd_normalize(feat, T, tmp);
  free(tmp);
}

float host_patch_logit(const float* W, const float* patch) { return bd_patch_logit(W, patch); }
int host_detect(const float* W, const float* feat, int T, float* probs, int maxp) { return bd_detect(W, feat, T, probs, maxp); }

/* 和板子一样处理一段录音（判断 + 剪辑 + 音量）。W == NULL 表示没模型，用 wins（BirdNET 窗口，a0,b0,a1,b1,…）。 */
int host_prepare(int16_t* pcm, int n, const float* W, float thr, float keep, const float* wins, int nw, int* n_out, float* score) {
  int T = bd_frames(n);
  float* feat = (float*)malloc(sizeof(float) * T * BD_NMEL); float* tmp = (float*)malloc(sizeof(float) * T);
  int r = cp_prepare(pcm, n, W, thr, keep, (const cp_win*)wins, nw, feat, tmp, n_out, score);
  free(feat); free(tmp);
  return r;
}
