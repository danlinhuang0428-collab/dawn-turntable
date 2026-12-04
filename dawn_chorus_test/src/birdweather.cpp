#include "birdweather.h"

#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <NetworkClientSecure.h>
#include <esp_heap_caps.h>

#include "config.h"
#include "solar.h"

namespace dawn {

namespace {

const char* kGraphql = "https://app.birdweather.com/graphql";

struct SpiRamAllocator : ArduinoJson::Allocator {
  void* allocate(size_t n) override { return heap_caps_malloc(n, MALLOC_CAP_SPIRAM); }
  void deallocate(void* p) override { heap_caps_free(p); }
  void* reallocate(void* p, size_t n) override { return heap_caps_realloc(p, n, MALLOC_CAP_SPIRAM); }
};
SpiRamAllocator g_spiAlloc;

// API 每个请求最多 3 个 detections 字段 → 每次最多 3 个地理框
constexpr int kBoxesPerRequest = 3;

}  // namespace

uint32_t fnv1a(const char* s) {
  uint32_t h = 2166136261u;
  while (*s) { h ^= (uint8_t)*s++; h *= 16777619u; }
  return h;
}

void BirdWeather::elevWindow(int level, float& lo, float& hi) const {
  static const float lv[][2] = {{DAWN_ELEV_MIN, DAWN_ELEV_MAX}, {-8, 18}, {-10, 28}};
  if (level < 0) level = 0;
  if (level > 2) level = 2;
  lo = lv[level][0];
  hi = lv[level][1];
}

int BirdWeather::fetch(time_t now, int level, Candidate* out, int maxOut) {
  float eLo, eHi;
  elevWindow(level, eLo, eHi);
  Box boxes[12];
  int nb = dawnBoxes(now, eLo, eHi, MIN_BAND_WIDTH_DEG, boxes, 12);
  int n = 0;
  for (int i = 0; i < nb; i += kBoxesPerRequest) {
    String q = "{\"query\":\"{";
    for (int j = i; j < nb && j < i + kBoxesPerRequest; j++) {
      char part[420];
      snprintf(part, sizeof part,
               " b%d: detections(first:%d, validSoundscape:true, confidenceGte:%.2f, "
               "period:{count:1,unit:\\\"hour\\\"}, sw:{lat:%.1f,lon:%.1f}, ne:{lat:%.1f,lon:%.1f}) "
               "{ nodes { timestamp confidence coords{lat lon} station{id} species{commonName} "
               "soundscape{url startTime endTime filesize} } }",
               j - i, PER_BOX_FIRST, MIN_CONFIDENCE, boxes[j].swLat, boxes[j].swLon, boxes[j].neLat, boxes[j].neLon);
      q += part;
    }
    q += " }\"}";
    n = query(q, now, eLo, eHi, out, n, maxOut);
  }
  return n;
}

int BirdWeather::query(const String& body, time_t now, float eLo, float eHi, Candidate* out, int n, int maxOut) {
  NetworkClientSecure client;
  client.setInsecure();  // 公共只读数据；省去根证书维护
  HTTPClient http;
  http.useHTTP10(true);  // 避免 chunked，便于流式解析
  http.setTimeout(20000);
  if (!http.begin(client, kGraphql)) { err_ = "http begin"; return n; }
  http.addHeader("Content-Type", "application/json");
  int code = http.POST(body);
  if (code != 200) {
    err_ = "graphql http error";
    Serial.printf("[api] HTTP %d\n", code);
    http.end();
    return n;
  }
  JsonDocument filter;
  JsonObject fn = filter["data"]["b0"]["nodes"][0].to<JsonObject>();
  fn["timestamp"] = true;
  fn["confidence"] = true;
  fn["coords"] = true;
  fn["station"]["id"] = true;
  fn["species"]["commonName"] = true;
  fn["soundscape"] = true;
  filter["data"]["b1"] = filter["data"]["b0"];
  filter["data"]["b2"] = filter["data"]["b0"];
  filter["errors"][0]["message"] = true;

  JsonDocument doc(&g_spiAlloc);
  DeserializationError e = deserializeJson(doc, http.getStream(), DeserializationOption::Filter(filter));
  http.end();
  if (e) {
    err_ = "json parse";
    Serial.printf("[api] JSON error: %s\n", e.c_str());
    return n;
  }
  if (doc["errors"][0]["message"].is<const char*>()) Serial.printf("[api] %s\n", (const char*)doc["errors"][0]["message"]);

  for (JsonPair box : doc["data"].as<JsonObject>()) {
    JsonArray nodes = box.value()["nodes"];
    for (JsonObject d : nodes) {
      const char* url = d["soundscape"]["url"] | "";
      if (!*url || strlen(url) >= sizeof(Candidate::url)) continue;
      time_t ts = parseIso8601(d["timestamp"] | "");
      if (ts == 0 || now - ts > MAX_AGE_MIN * 60 || ts - now > 120) continue;
      float lat = d["coords"]["lat"] | 0.f, lon = d["coords"]["lon"] | 0.f;
      float elev;
      if (!isDawn(lat, lon, ts, eLo, eHi, &elev)) continue;  // 录音时刻必须处于黎明（API 的地理框只是粗筛）
      uint32_t fsz = d["soundscape"]["filesize"] | 0;
      if (fsz == 0 || fsz > MAX_FLAC_BYTES) continue;
      float st = d["soundscape"]["startTime"] | 0.f, en = d["soundscape"]["endTime"] | 0.f;
      if (en <= st) continue;
      float conf = d["confidence"] | 0.f;
      uint32_t h = fnv1a(url);
      // 同一个 soundscape → 合并检测窗
      int k = 0;
      for (; k < n; k++)
        if (out[k].urlHash == h) break;
      if (k < n) {
        Candidate& c = out[k];
        bool dup = false;
        for (int w = 0; w < c.nWins; w++) dup |= (c.wins[w].start == st);
        if (!dup && c.nWins < kMaxWins) c.wins[c.nWins++] = {st, en};
        if (conf > c.conf) {
          c.conf = conf;
          strlcpy(c.species, d["species"]["commonName"] | "?", sizeof c.species);
        }
        continue;
      }
      if (n >= maxOut) continue;
      uint32_t sid = (uint32_t)atol(d["station"]["id"] | "0");
      int perStation = 0;
      for (int k2 = 0; k2 < n; k2++) perStation += (out[k2].stationId == sid);
      if (perStation >= 4) continue;  // 每个站点最多 4 段，避免一个“话痨”站点霸屏
      Candidate& c = out[n++];
      strlcpy(c.url, url, sizeof c.url);
      strlcpy(c.species, d["species"]["commonName"] | "?", sizeof c.species);
      c.wins[0] = {st, en};
      c.nWins = 1;
      c.conf = conf;
      c.lat = lat;
      c.lon = lon;
      c.sunElev = elev;
      c.stationId = sid;
      c.filesize = fsz;
      c.ts = ts;
      c.urlHash = h;
    }
  }
  return n;
}

size_t BirdWeather::download(const char* url, uint8_t* buf, size_t cap) {
  static NetworkClientSecure client;  // 复用 TLS 连接（同一 media 主机），省掉每次握手
  static bool init = false;
  if (!init) { client.setInsecure(); init = true; }
  HTTPClient http;
  http.useHTTP10(true);
  http.setReuse(true);
  http.setTimeout(15000);
  if (!http.begin(client, url)) { err_ = "dl begin"; return 0; }
  int code = http.GET();
  if (code != 200) {
    err_ = "dl http error";
    Serial.printf("[dl] HTTP %d\n", code);
    http.end();
    return 0;
  }
  int len = http.getSize();
  if (len <= 0 || (size_t)len > cap) {
    err_ = "dl size";
    http.end();
    return 0;
  }
  NetworkClient* s = http.getStreamPtr();
  size_t got = 0;
  uint32_t t0 = millis();
  while (got < (size_t)len && millis() - t0 < 20000) {
    size_t avail = s->available();
    if (!avail) {
      if (!s->connected()) break;
      delay(2);
      continue;
    }
    int r = s->read(buf + got, min(avail, (size_t)len - got));
    if (r > 0) got += r;
  }
  http.end();
  if (got != (size_t)len) { err_ = "dl short"; return 0; }
  return got;
}

}  // namespace dawn
