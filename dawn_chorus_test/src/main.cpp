// Dawn Chorus — 打开开关，持续播放“此刻正处于黎明”地区的真实鸟鸣
// 硬件：Adafruit ESP32 Feather V2 (8MB Flash / 2MB PSRAM) + MAX98357A I2S 功放 + 喇叭 + 拨动开关
//
// 架构（两个 FreeRTOS 任务）：
//   core 0 "worker"：算黎明经度带 → BirdWeather GraphQL → 筛选/排序候选 → 下载 FLAC
//                    → clip_processor（降噪/裁剪/响度）→ 推入播放队列
//   core 1 "audio" ：环形缓冲 → 交叉淡化 → I2S，24 kHz
#include <Arduino.h>
#include <WiFi.h>
#include <esp_heap_caps.h>
#include <time.h>

#include "audio_out.h"
#include "birdweather.h"
#include "clip_processor.h"
#include "config.h"
#include "solar.h"

#if __has_include("secrets.h")
#include "secrets.h"
#else
#include "secrets_example.h"
#warning "未找到 secrets.h：请复制 secrets_example.h 为 secrets.h 并填写 Wi-Fi"
#endif

using namespace dawn;

static AudioOut g_audio;
static ClipProcessor g_proc;
static BirdWeather g_api;
static uint8_t* g_flac = nullptr;

static constexpr int kPool = 72;
static Candidate* g_pool = nullptr;  // PSRAM
static int g_poolN = 0;
static uint32_t g_lastRefresh = 0;
static int g_level = 0;

// 去重与多样性
static uint32_t g_played[512];
static int g_playedN = 0, g_playedHead = 0;
static uint32_t g_recentStations[4];
static uint32_t g_recentSpecies[6];

static volatile bool g_on = false;

static void* psAlloc(size_t n) { return heap_caps_malloc(n, MALLOC_CAP_SPIRAM); }

static bool wasPlayed(uint32_t h) {
  for (int i = 0; i < g_playedN; i++)
    if (g_played[i] == h) return true;
  return false;
}
static void markPlayed(uint32_t h) {
  g_played[g_playedHead] = h;
  g_playedHead = (g_playedHead + 1) % 512;
  if (g_playedN < 512) g_playedN++;
}

static void refreshCandidates() {
  time_t now = time(nullptr);
  for (int level = 0; level <= DAWN_WIDEN_STEPS; level++) {
    int n = g_api.fetch(now, level, g_pool, kPool);
    int fresh = 0;
    for (int i = 0; i < n; i++) fresh += !wasPlayed(g_pool[i].urlHash);
    float lo, hi;
    g_api.elevWindow(level, lo, hi);
    Serial.printf("[api] 太阳高度 %.0f°~%.0f°：%d 段录音，其中 %d 段没播过\n", lo, hi, n, fresh);
    g_poolN = n;
    g_level = level;
    if (fresh >= MIN_CANDIDATES) break;
  }
  g_lastRefresh = millis();
}

// 选下一段：置信度 + 站点/物种多样性 + 越新越好
static int pickCandidate() {
  time_t now = time(nullptr);
  int best = -1;
  float bestScore = -1e9;
  for (int i = 0; i < g_poolN; i++) {
    Candidate& c = g_pool[i];
    if (wasPlayed(c.urlHash)) continue;
    float s = c.conf;
    for (uint32_t st : g_recentStations) if (st == c.stationId) s -= 0.35f;
    uint32_t sp = fnv1a(c.species);
    for (uint32_t x : g_recentSpecies) if (x == sp) s -= 0.2f;
    s -= 0.02f * (now - c.ts) / 60.f;
    s += 0.05f * c.nWins;
    if (s > bestScore) { bestScore = s; best = i; }
  }
  return best;
}

static void rememberDiversity(const Candidate& c) {
  memmove(g_recentStations + 1, g_recentStations, sizeof(uint32_t) * 3);
  g_recentStations[0] = c.stationId;
  memmove(g_recentSpecies + 1, g_recentSpecies, sizeof(uint32_t) * 5);
  g_recentSpecies[0] = fnv1a(c.species);
}

static void workerTask(void*) {
  for (;;) {
    if (!g_on || WiFi.status() != WL_CONNECTED || time(nullptr) < 1700000000) {
      vTaskDelay(pdMS_TO_TICKS(200));
      continue;
    }
    // 处理速度跟不上时，先用缓存里“几分钟前”的黎明鸟鸣顶上，保证不断档
    if (g_audio.queuedSec() < LOW_WATER_SEC && g_audio.pushFromCache()) Serial.println("[play] 队列偏低，从缓存补位");
    if (g_poolN == 0 || millis() - g_lastRefresh > REFRESH_SEC * 1000UL) refreshCandidates();
    int idx = pickCandidate();
    if (idx < 0) {
      // 候选用完：用缓存补位，然后提前刷新
      if (millis() - g_lastRefresh > 20000) refreshCandidates();
      else vTaskDelay(pdMS_TO_TICKS(500));
      continue;
    }
    Candidate c = g_pool[idx];
    markPlayed(c.urlHash);

    uint32_t t0 = millis();
    size_t len = g_api.download(c.url, g_flac, MAX_FLAC_BYTES);
    if (!len) {
      Serial.printf("[dl] 失败 (%s): %s\n", g_api.lastError(), c.url);
      continue;
    }
    uint32_t t1 = millis();
    ProcessResult r = g_proc.process(g_flac, len, c.wins, c.nWins);
    uint32_t t2 = millis();
    if (!r.ok) {
      Serial.printf("[skip] %-26s %s  (SNR %.1f/%.1f dB, 下载 %lu ms, 处理 %lu ms)\n", c.species, r.reason, r.snrDb,
                    r.postSnrDb, (unsigned long)(t1 - t0), (unsigned long)(t2 - t1));
      continue;
    }
    // 等待播放队列有空位
    const int16_t* pcm = g_proc.work() + r.segOffset;
    while (g_on && !g_audio.push(pcm, r.segLen)) vTaskDelay(pdMS_TO_TICKS(50));
    if (!g_on) continue;
    rememberDiversity(c);
    long ago = (long)(time(nullptr) - c.ts);
    Serial.printf("[play] %-26s (%.2f) %6.2f,%7.2f 太阳 %+5.1f° %ld 分钟前录制 | %.1f s, 增益 %+.0f dB, SNR %.0f dB | "
                  "下载 %lu ms 处理 %lu ms, 队列 %.1f s, 缓存 %d 段\n",
                  c.species, c.conf, c.lat, c.lon, c.sunElev, ago / 60, r.segLen / (float)kOutRate, r.gainDb,
                  r.postSnrDb, (unsigned long)(t1 - t0), (unsigned long)(t2 - t1), g_audio.queuedSec(),
                  g_audio.cachedClips());
  }
}

// 开关：A5 / GPIO4 接地=开（唱片机上是唱臂霍尔），或板载按键（GPIO38 按一下切换）
static bool readSwitch() {
  static bool btnToggle = false, lastBtn = true;
  static uint32_t lastBtnMs = 0;
#if PIN_BUTTON >= 0
  bool b = digitalRead(PIN_BUTTON);
  if (!b && lastBtn && millis() - lastBtnMs > 250) {
    btnToggle = !btnToggle;
    lastBtnMs = millis();
  }
  lastBtn = b;
#endif
  bool sw = digitalRead(PIN_SWITCH) == LOW;
  return sw ^ btnToggle;
}

void setup() {
  Serial.begin(115200);
  delay(300);
  Serial.println("\n=== Dawn Chorus / 黎明鸟鸣 ===");
  pinMode(PIN_SWITCH, INPUT_PULLUP);
#if PIN_BUTTON >= 0
  pinMode(PIN_BUTTON, INPUT);
#endif
  pinMode(PIN_LED, OUTPUT);

  if (!psramFound()) Serial.println("!! 没有检测到 PSRAM（Feather V2 应有 2MB）");
  g_flac = (uint8_t*)psAlloc(MAX_FLAC_BYTES);
  g_pool = (Candidate*)psAlloc(sizeof(Candidate) * kPool);
  ProcessParams p;  // 默认参数已在电脑上用真实录音调好
  if (!g_flac || !g_pool || !g_proc.begin(psAlloc, p)) {
    Serial.println("!! PSRAM 分配失败");
    for (;;) delay(1000);
  }
  if (!g_audio.begin(PIN_I2S_BCLK, PIN_I2S_LRC, PIN_I2S_DOUT, kOutRate, RING_SEC, CACHE_BYTES)) {
    Serial.println("!! I2S/音频缓冲初始化失败");
    for (;;) delay(1000);
  }
  Serial.printf("PSRAM 剩余 %u KB，内部 RAM 剩余 %u KB\n", heap_caps_get_free_size(MALLOC_CAP_SPIRAM) / 1024,
                heap_caps_get_free_size(MALLOC_CAP_INTERNAL) / 1024);

  WiFi.mode(WIFI_STA);
  WiFi.setSleep(false);  // 关闭省电，下载更快、音频不卡
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  Serial.print("连接 Wi-Fi");
  for (int i = 0; i < 60 && WiFi.status() != WL_CONNECTED; i++) {
    delay(500);
    Serial.print('.');
  }
  Serial.println(WiFi.status() == WL_CONNECTED ? " OK" : " 失败（会在后台继续重试）");
  configTime(0, 0, NTP_SERVER, "time.google.com");

  xTaskCreatePinnedToCore(workerTask, "worker", 16384, nullptr, 2, nullptr, 0);
}

void loop() {
  static bool last = false;
  static uint32_t lastStatus = 0;
  bool on = readSwitch();
  if (on != last) {
    last = on;
    g_on = on;
    g_audio.setEnabled(on);
    if (!on) g_audio.clear();
    digitalWrite(PIN_LED, on);
    Serial.println(on ? "[开关] 开：开始播放黎明鸟鸣" : "[开关] 关");
  }
  if (WiFi.status() != WL_CONNECTED && millis() % 10000 < 20) WiFi.reconnect();
  if (on && millis() - lastStatus > 30000) {
    lastStatus = millis();
    time_t now = time(nullptr);
    SunState s = sunState(now);
    Serial.printf("[状态] UTC %s 太阳直射经度 %.1f°，黎明窗口等级 %d，队列 %.1f s\n", ctime(&now), s.subLonDeg, g_level,
                  g_audio.queuedSec());
  }
  delay(20);
}
