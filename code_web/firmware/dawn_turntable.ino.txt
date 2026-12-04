/* 黎明鸟鸣唱片机 · v6 固件（30 cm 版）（Adafruit Feather ESP32 V2）
 *
 * 地图盘：28BYJ-48 + ULN2003，每秒算一次黎明经度，转到唱针底下。
 * 唱针灯：唱臂放到地图上就渐亮，放回托架就渐灭（ULN2003 第 5 路驱动，v6 新增）。
 * 声音：从 BirdWeather 取黎明经度带上的最新录音 → 板子上解码 FLAC → 降到 24 kHz
 *      → AI 小模型判断有没有鸟叫 → 剪掉没鸟的部分、音量拉到正常 → I2S 播放。
 *      下一段在当前这段播放时就准备好，中间不断。
 *
 * Arduino IDE 2 + ESP32 core 3.x；开发板选 Adafruit Feather ESP32 V2；Tools → PSRAM: Enabled。
 * 库：AccelStepper、ArduinoJson（v7）。不再需要 ESP32-audioI2S。
 * 这个文件夹里的 birddet.h / clipprep.h / bird_model.h / dr_flac.h 要和 .ino 放在一起。
 */
#include <WiFi.h>
#include <WiFiClientSecure.h>
#include <HTTPClient.h>
#include <ArduinoJson.h>
#include <AccelStepper.h>
#include <ESP_I2S.h>
#include <esp_heap_caps.h>

#define DR_FLAC_IMPLEMENTATION
#define DR_FLAC_NO_STDIO
#define DR_FLAC_NO_SIMD
#define DR_FLAC_NO_CRC
#include "dr_flac.h"
#include "birddet.h"
#include "clipprep.h"
#include "bird_model.h"

SET_LOOP_TASK_STACK_SIZE(16 * 1024);     // TLS + 解码需要比默认 8 KB 多的栈

const char* SSID = "你的 Wi-Fi";
const char* PASS = "你的密码";

#define PIN_ARM  A5    // 唱臂霍尔（GPIO4）
#define PIN_HOME A1    // 零点霍尔（GPIO25）
#define I2S_BCLK 33
#define I2S_LRC  32
#define I2S_DIN  27
#define PIN_LED  SCK   // 唱针灯（GPIO5）→ ULN2003 第 5 路 IN5；OUT5 接 LED 负极

const float VOLUME      = 0.5;          // 0–1；处理后每段峰值都在 −3 dB，这里只管整体音量
const float MAP_RATIO   = 120.0 / 10;   // 地图盘半径 / 驱动轮半径（Ø240 地图盘，Ø20 驱动轮）
const float STEPS_28BYJ = 4076;         // 半步/圈
const float STYLUS_DEG  = -10;          // 唱针所在角度：3 点钟为 0°，逆时针为正（校准用）
const int   MAP_DIR     = -1;           // 地图转反了就改成 1
const int   LED_MAX     = 255;          // 唱针灯最大亮度 0–255（嫌亮就调小；电流上限由 10 Ω 电阻决定，约 80 mA）
const long  REV = lround(MAP_RATIO * STEPS_28BYJ);
const int   MAX_SAMPLES = BD_SR * 15;   // 每段最长 15 秒（BirdWeather 大多是 3/9/15 秒）

AccelStepper mapM(AccelStepper::HALF4WIRE, TX, MISO, RX, MOSI);   // IN1, IN3, IN2, IN4
I2SClass i2s;

/* ---------------- 小工具 ---------------- */
bool readLow(int pin) {                  // 连读 3 次都是低电平才算（去抖）
  for (int i = 0; i < 3; i++) { if (digitalRead(pin) == HIGH) return false; delayMicroseconds(200); }
  return true;
}

float dawnLongitude(time_t t) {          // 地方太阳时 06:00 所在的经度
  struct tm g; gmtime_r(&t, &g);
  float B = 2 * PI * (g.tm_yday + 1 - 81) / 364.0;
  float eot = 9.87 * sin(2 * B) - 7.53 * cos(B) - 1.5 * sin(B);    // 均时差（分钟）
  float lon = (6 - g.tm_hour - g.tm_min / 60.0 - g.tm_sec / 3600.0 - eot / 60) * 15;
  while (lon <= -180) lon += 360; while (lon > 180) lon -= 360;
  return lon;
}

/* ---------------- 地图盘 ---------------- */
void homeMap() {                         // 开机找零点：一直转到磁铁经过霍尔（最多约 2 分钟）
  mapM.enableOutputs();
  mapM.setMaxSpeed(500); mapM.setAcceleration(400);
  mapM.move(MAP_DIR * REV * 1.1);
  while (!readLow(PIN_HOME) && mapM.distanceToGo() != 0) mapM.run();
  mapM.setCurrentPosition(0);
  mapM.setMaxSpeed(300); mapM.setAcceleration(200);
  mapM.disableOutputs();
  Serial.println("home");
}

void updateMap() {                       // 地图盘角度 = 唱针角度 − 黎明经度；0 步 = 磁铁对准霍尔
  float discDeg = fmod(STYLUS_DEG - dawnLongitude(time(nullptr)) + 720.0, 360.0);
  long target = MAP_DIR * lround(discDeg / 360.0 * REV);
  long cur = mapM.currentPosition();
  while (target - cur >  REV / 2) target -= REV;    // 走最近的方向
  while (target - cur < -REV / 2) target += REV;
  mapM.moveTo(target);
}

bool motorOn = false, lastHome = true;
uint32_t lastMapCalc = 0, lastLed = 0;
int ledLevel = 0;
void serviceLed() {                      // 唱臂在地图上 → 0.3 秒渐亮；抬起 → 渐灭
  if (millis() - lastLed < 10) return;
  lastLed = millis();
  int target = readLow(PIN_ARM) ? LED_MAX : 0;
  if (ledLevel == target) return;
  ledLevel += (target > ledLevel) ? min(8, target - ledLevel) : -min(8, ledLevel - target);
  analogWrite(PIN_LED, ledLevel);
}
void stopPlayback();
extern volatile bool playing;
void serviceMap() {                      // 主循环里经常调用；准备下一段音频时也会穿插调用
  serviceLed();
  if (playing && !readLow(PIN_ARM)) stopPlayback();                 // 唱臂一抬起就停，哪怕正在下载
  bool home = readLow(PIN_HOME);
  if (home && !lastHome) { mapM.setCurrentPosition(0); lastMapCalc = 0; Serial.println("home"); }  // 每圈校零
  lastHome = home;
  if (millis() - lastMapCalc > 1000) { updateMap(); lastMapCalc = millis(); }
  if (mapM.distanceToGo() != 0) {        // 要走才给电机通电，走完就断电
    if (!motorOn) { mapM.enableOutputs(); motorOn = true; }
    mapM.run();
  } else if (motorOn) { mapM.disableOutputs(); motorOn = false; }
}

/* ---------------- 播放列表 ---------------- */
struct Item { String url, species; cp_win win[6]; int nw; };
std::vector<Item> playlist;
size_t nextItem = 0;
uint32_t played[48]; int playedN = 0;    // 最近播过的录音（URL 的哈希），避免重复

uint32_t hashStr(const String& s) { uint32_t h = 2166136261u; for (size_t i = 0; i < s.length(); i++) h = (h ^ (uint8_t)s[i]) * 16777619u; return h; }
bool wasPlayed(uint32_t h) { for (int i = 0; i < playedN && i < 48; i++) if (played[i] == h) return true; return false; }
void markPlayed(uint32_t h) { played[playedN++ % 48] = h; }

void queryBand(float lonW, float lonE, int minutes) {
  char vars[200];
  snprintf(vars, sizeof vars, "{\"ne\":{\"lat\":72,\"lon\":%.2f},\"sw\":{\"lat\":-60,\"lon\":%.2f},\"m\":%d}", lonE, lonW, minutes);
  String body = String("{\"query\":\"query($ne:InputLocation,$sw:InputLocation,$m:Int){detections(first:40,"
    "period:{count:$m,unit:\\\"minute\\\"},ne:$ne,sw:$sw,timeOfDayGte:430,timeOfDayLte:800,"
    "validSoundscape:true,confidenceGte:0.7){nodes{species{commonName}soundscape{url startTime endTime}}}}\",\"variables\":") + vars + "}";
  WiFiClientSecure client; client.setInsecure();                 // 正式版建议换成根证书
  HTTPClient http; http.begin(client, "https://app.birdweather.com/graphql");
  http.addHeader("Content-Type", "application/json");
  http.setTimeout(10000);
  if (http.POST(body) == 200) {
    JsonDocument doc;
    if (!deserializeJson(doc, http.getString())) {
      for (JsonObject n : doc["data"]["detections"]["nodes"].as<JsonArray>()) {
        String url = n["soundscape"]["url"] | "";
        if (url.isEmpty()) continue;
        cp_win w = { n["soundscape"]["startTime"] | 0.0f, n["soundscape"]["endTime"] | 0.0f };
        Item* it = nullptr;                                       // 同一段录音常有好几条检测：合并
        for (auto& p : playlist) if (p.url == url) { it = &p; break; }
        if (!it) { playlist.push_back(Item{url, n["species"]["commonName"] | "", {}, 0}); it = &playlist.back(); }
        if (it->nw < 6) it->win[it->nw++] = w;
      }
    }
  }
  http.end();
}

void fetchBirds() {
  playlist.clear(); nextItem = 0;
  float lon = dawnLongitude(time(nullptr));
  for (int minutes : {15, 60}) {                                  // 15 分钟内没有就放宽到 60 分钟
    float w = lon - 10, e = lon + 10;
    if (w < -180) { queryBand(w + 360, 180, minutes); queryBand(-180, e, minutes); }   // 跨 ±180°：拆两次
    else if (e > 180) { queryBand(w, 180, minutes); queryBand(-180, e - 360, minutes); }
    else queryBand(w, e, minutes);
    if (!playlist.empty()) break;
  }
  Serial.printf("playlist: %d\n", (int)playlist.size());
}

/* ---------------- 下载 + 解码（边下边解，不存 FLAC 文件） ---------------- */
struct NetSrc { WiFiClient* s; int64_t pos, len; };

static size_t netRead(void* u, void* out, size_t n) {
  NetSrc* src = (NetSrc*)u; uint8_t* p = (uint8_t*)out; size_t got = 0; uint32_t t0 = millis();
  while (got < n && (src->len < 0 || src->pos < src->len) && millis() - t0 < 8000) {
    int a = src->s->available();
    if (a <= 0) { if (!src->s->connected()) break; delay(1); continue; }
    int r = src->s->read(p + got, min((size_t)a, n - got));
    if (r > 0) { got += r; src->pos += r; t0 = millis(); }
  }
  return got;
}
static drflac_bool32 netSeek(void* u, int offset, drflac_seek_origin origin) {   // 只能往前跳（读掉丢弃）
  NetSrc* src = (NetSrc*)u;
  int64_t target = origin == DRFLAC_SEEK_CUR ? src->pos + offset : origin == DRFLAC_SEEK_SET ? offset : -1;
  if (target < src->pos) return DRFLAC_FALSE;
  uint8_t junk[256];
  while (src->pos < target) { size_t k = netRead(u, junk, (size_t)min<int64_t>(sizeof junk, target - src->pos)); if (!k) return DRFLAC_FALSE; }
  return DRFLAC_TRUE;
}
static drflac_bool32 netTell(void* u, drflac_int64* c) { *c = ((NetSrc*)u)->pos; return DRFLAC_TRUE; }

static void* psMalloc(size_t sz, void*) { return heap_caps_malloc(sz, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT); }
static void* psRealloc(void* p, size_t sz, void*) { return heap_caps_realloc(p, sz, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT); }
static void psFree(void* p, void*) { heap_caps_free(p); }
static const drflac_allocation_callbacks PS_ALLOC = { nullptr, psMalloc, psRealloc, psFree };

bd_rs* rs;                                // 重采样器（放 PSRAM）
float* feat; float* ftmp;                 // 特征缓冲

int downloadDecode(const String& url, int16_t* out, int maxout) {
  WiFiClientSecure client; client.setInsecure();
  HTTPClient http; http.begin(client, url); http.setTimeout(10000);
  int code = http.GET();
  if (code != 200) { http.end(); Serial.printf("GET %d\n", code); return -1; }
  NetSrc src = { http.getStreamPtr(), 0, http.getSize() };
  drflac* f = drflac_open(netRead, netSeek, netTell, &src, &PS_ALLOC);
  if (!f) { http.end(); Serial.println("flac open fail"); return -1; }
  bd_rs_init(rs, (int)f->sampleRate);
  static int16_t frames[1024 * 2], mono[1024];
  int ch = f->channels, no = 0;
  while (no < maxout) {
    drflac_uint64 got = ch <= 2 ? drflac_read_pcm_frames_s16(f, 1024, frames) : 0;
    if (got == 0) break;
    for (drflac_uint64 i = 0; i < got; i++) mono[i] = ch == 2 ? (frames[2 * i] + frames[2 * i + 1]) / 2 : frames[i];
    no += bd_rs_feed(rs, mono, (int)got, out + no, maxout - no);
    serviceMap();                         // 下载解码要一两秒，顺便照看一下地图盘
  }
  if (no < maxout) no += bd_rs_feed(rs, nullptr, 0, out + no, maxout - no);
  drflac_close(f);
  http.end();
  return no;
}

/* ---------------- 双缓冲播放 ---------------- */
struct Slot { int16_t* pcm; volatile int n; volatile bool ready; };
Slot slot[2];
int fillIdx = 0;                          // 主循环写这个
volatile int playIdx = 0;                 // 播放任务读这个
volatile bool playing = false, playerIdle = true;

void playerTask(void*) {
  static int16_t st[512 * 2];
  for (;;) {
    playerIdle = false;                   // 先标记“忙”，再检查（stopPlayback 靠这个等播放停下）
    Slot& s = slot[playIdx];
    if (!playing || !s.ready) { playerIdle = true; vTaskDelay(pdMS_TO_TICKS(20)); continue; }
    for (int pos = 0; pos < s.n && playing; pos += 512) {
      int k = min(512, s.n - pos);
      for (int i = 0; i < k; i++) { int16_t v = (int16_t)(s.pcm[pos + i] * VOLUME); st[2 * i] = v; st[2 * i + 1] = v; }  // 左右声道一样
      i2s.write((uint8_t*)st, k * 4);
    }
    memset(st, 0, sizeof st);
    for (int i = 0; i < 6; i++) i2s.write((uint8_t*)st, sizeof st);   // 段与段之间留约 0.25 秒静音
    if (playing) { s.ready = false; playIdx ^= 1; }   // 被打断的话由 stopPlayback 统一清空
  }
}

void prepareNext() {                      // 有空槽就准备下一段
  Slot& s = slot[fillIdx];
  if (s.ready) return;
  for (int tries = 0; tries < (int)playlist.size(); tries++) {
    if (playlist.empty()) return;
    Item& it = playlist[nextItem++ % playlist.size()];
    uint32_t h = hashStr(it.url);
    if (wasPlayed(h)) continue;
    markPlayed(h);
    int n = downloadDecode(it.url, s.pcm, MAX_SAMPLES);
    if (n <= 0 || !playing) return;
    int nOut; float score;
#if BIRD_MODEL_TRAINED
    int r = cp_prepare(s.pcm, n, BIRD_W, BIRD_THR, BIRD_KEEP, it.win, it.nw, feat, ftmp, &nOut, &score);
#else
    int r = cp_prepare(s.pcm, n, nullptr, 0, 0, it.win, it.nw, feat, ftmp, &nOut, &score);
#endif
    Serial.printf("%-28s %4.1fs → %4.1fs  score %.2f  %s\n", it.species.c_str(), n / (float)BD_SR, nOut / (float)BD_SR, score, cp_reason[r]);
    if (r == CP_OK && playing) { s.n = nOut; __sync_synchronize(); s.ready = true; fillIdx ^= 1; return; }
    if (!playing) return;
  }
  if (playedN > 0 && nextItem >= playlist.size()) playedN = 0;    // 这一批都播过了：下次允许重播
}

void stopPlayback() {
  playing = false;
  while (!playerIdle) delay(5);
  slot[0].ready = slot[1].ready = false; fillIdx = 0; playIdx = 0;
}

/* ---------------- setup / loop ---------------- */
void setup() {
  pinMode(PIN_LED, OUTPUT); digitalWrite(PIN_LED, LOW);           // 先关唱针灯（GPIO5 上电时可能闪一下）
  Serial.begin(115200);
  pinMode(PIN_ARM, INPUT_PULLUP); pinMode(PIN_HOME, INPUT_PULLUP);
  pinMode(LED_BUILTIN, OUTPUT);

  for (auto& s : slot) s.pcm = (int16_t*)heap_caps_malloc(MAX_SAMPLES * 2, MALLOC_CAP_SPIRAM);
  int maxT = bd_frames(MAX_SAMPLES);
  feat = (float*)heap_caps_malloc(maxT * BD_NMEL * 4, MALLOC_CAP_SPIRAM);
  ftmp = (float*)heap_caps_malloc(maxT * 4, MALLOC_CAP_SPIRAM);
  rs   = (bd_rs*)heap_caps_malloc(sizeof(bd_rs), MALLOC_CAP_SPIRAM);
  if (!slot[0].pcm || !slot[1].pcm || !feat || !ftmp || !rs) {
    Serial.println("PSRAM 不够：Tools → PSRAM 要选 Enabled");
    while (true) { digitalWrite(LED_BUILTIN, (millis() / 100) % 2); delay(10); }   // 快闪 = 内存错误
  }
  Serial.printf("PSRAM free %u\n", (unsigned)heap_caps_get_free_size(MALLOC_CAP_SPIRAM));

  WiFi.begin(SSID, PASS);
  WiFi.setSleep(false);                  // Wi-Fi 不休眠：播放更稳，电流也够让充电宝不自动关机
  while (WiFi.status() != WL_CONNECTED) delay(200);
  Serial.println("WiFi ok");
  configTime(0, 0, "pool.ntp.org");
  while (time(nullptr) < 1700000000) delay(200);
  Serial.println("time ok");

  i2s.setPins(I2S_BCLK, I2S_LRC, I2S_DIN);
  if (!i2s.begin(I2S_MODE_STD, BD_SR, I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_STEREO)) Serial.println("I2S fail");
  xTaskCreatePinnedToCore(playerTask, "player", 4096, nullptr, 3, nullptr, 1);   // 和主循环同一个核，优先级更高

  homeMap();
  Serial.println(BIRD_MODEL_TRAINED ? "bird model: trained" : "bird model: none (BirdNET windows)");
}

uint32_t lastFetch = 0;
void loop() {
  digitalWrite(LED_BUILTIN, (millis() % 2000) < 100);              // 心跳：每 2 秒闪一下
  serviceMap();

  if (readLow(PIN_ARM) && !playing) { playing = true; lastFetch = 0; }   // 抬起时的停止在 serviceMap() 里
  if (playing) {
    if (lastFetch == 0 || millis() - lastFetch > 60000) { fetchBirds(); lastFetch = millis(); }
    prepareNext();
  }
}
