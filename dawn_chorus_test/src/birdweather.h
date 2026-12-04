// birdweather.h — BirdWeather GraphQL：拉取“正在黎明”地区的最新检测，合并成候选音频
#pragma once
#include <Arduino.h>
#include <time.h>

#include "clip_processor.h"

namespace dawn {

struct Candidate {
  char url[128];
  char species[40];
  Window wins[kMaxWins];  // 同一段录音里的多个检测窗（合并）
  uint8_t nWins;
  float conf;
  float lat, lon;
  float sunElev;
  uint32_t stationId;
  uint32_t filesize;
  time_t ts;
  uint32_t urlHash;
};

uint32_t fnv1a(const char* s);

class BirdWeather {
 public:
  // 查询当前黎明区域；返回写入 out 的候选数量（已按 URL 去重、已做太阳高度过滤）
  // level：放宽等级（0 = 默认窗口）
  int fetch(time_t now, int level, Candidate* out, int maxOut);
  // 下载 FLAC 到 buf，返回字节数（0 = 失败）
  size_t download(const char* url, uint8_t* buf, size_t cap);
  void elevWindow(int level, float& lo, float& hi) const;
  const char* lastError() const { return err_; }

 private:
  int query(const String& body, time_t now, float eLo, float eHi, Candidate* out, int n, int maxOut);
  const char* err_ = "";
};

}  // namespace dawn
