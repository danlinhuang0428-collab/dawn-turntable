// solar.h — 太阳位置（精度约 0.5°，足够判断黎明）与“正在黎明的经度范围”
#pragma once
#include <math.h>
#include <time.h>

namespace dawn {

struct SunState {
  double decDeg;     // 太阳赤纬
  double subLonDeg;  // 太阳直射点经度（时角=0 的经度）
};

inline double wrap180(double x) {
  x = fmod(x + 180.0, 360.0);
  if (x < 0) x += 360.0;
  return x - 180.0;
}

inline SunState sunState(time_t t) {
  const double d2r = M_PI / 180.0;
  double n = (double)t / 86400.0 + 2440587.5 - 2451545.0;
  double L = fmod(280.460 + 0.9856474 * n, 360.0);
  double g = fmod(357.528 + 0.9856003 * n, 360.0) * d2r;
  double lam = (L + 1.915 * sin(g) + 0.020 * sin(2 * g)) * d2r;
  double eps = (23.439 - 0.0000004 * n) * d2r;
  double dec = asin(sin(eps) * sin(lam));
  double ra = atan2(cos(eps) * sin(lam), cos(lam)) / d2r;
  double gmst = fmod(280.46061837 + 360.98564736629 * n, 360.0);
  SunState s;
  s.decDeg = dec / d2r;
  s.subLonDeg = wrap180(ra - gmst);
  return s;
}

// 太阳高度角（度）与时角（度，<0 为上午）
inline void sunElevation(double lat, double lon, time_t t, float& elev, float& hourAngle) {
  const double d2r = M_PI / 180.0;
  SunState s = sunState(t);
  double ha = wrap180(lon - s.subLonDeg);
  double e = asin(sin(lat * d2r) * sin(s.decDeg * d2r) + cos(lat * d2r) * cos(s.decDeg * d2r) * cos(ha * d2r));
  elev = (float)(e / d2r);
  hourAngle = (float)ha;
}

// 在纬度 lat 上，太阳高度为 elev 时的“上午”时角（度，负数）；无解（极昼/极夜）返回 false
inline bool morningHourAngle(double lat, double elev, double decDeg, double& ha) {
  const double d2r = M_PI / 180.0;
  double c = (sin(elev * d2r) - sin(lat * d2r) * sin(decDeg * d2r)) / (cos(lat * d2r) * cos(decDeg * d2r));
  if (c > 1.0 || c < -1.0) return false;
  ha = -acos(c) / d2r;
  return true;
}

constexpr double kMaxDawnHa = 30.0;  // 黎明最长 2 小时（时角 30°），防止高纬冬季整个上午都算“黎明”

// 某地某时刻是否处于黎明：上午、太阳高度在 [elevMin, elevMax]、且距晨光开始不超过 2 小时
inline bool isDawn(double lat, double lon, time_t t, float elevMin, float elevMax, float* elevOut = nullptr) {
  float e, ha;
  sunElevation(lat, lon, t, e, ha);
  if (elevOut) *elevOut = e;
  if (ha > 0 || e < elevMin || e > elevMax) return false;
  double haStart;
  if (!morningHourAngle(lat, elevMin, sunState(t).decDeg, haStart)) return false;  // 极昼/极夜
  return ha - haStart <= kMaxDawnHa;
}

struct Box {
  float swLat, swLon, neLat, neLon;
};

// 计算当前时刻“正在黎明”的若干经纬度框（按纬度分带，跨 ±180° 自动拆分）
// 返回框的数量（<= maxBoxes）
inline int dawnBoxes(time_t now, float elevMin, float elevMax, float minWidthDeg, Box* out, int maxBoxes) {
  static const float bands[][2] = {{-50, -25}, {-25, 0}, {0, 25}, {25, 45}, {45, 62}};
  SunState s = sunState(now);
  int n = 0;
  for (auto& b : bands) {
    double west = 1e9, east = -1e9;
    bool any = false;
    for (int i = 0; i <= 2; i++) {
      double lat = b[0] + (b[1] - b[0]) * i / 2.0;
      double hLo, hHi;
      bool okLo = morningHourAngle(lat, elevMin, s.decDeg, hLo);
      bool okHi = morningHourAngle(lat, elevMax, s.decDeg, hHi);
      if (!okLo && !okHi) continue;
      if (!okLo) hLo = hHi - 20;  // 太阳整夜不低于 elevMin（高纬夏季）
      if (!okHi) hHi = hLo + kMaxDawnHa;  // 太阳整天不超过 elevMax（高纬冬季）→ 取晨光开始后 2 小时
      if (hHi > hLo + kMaxDawnHa) hHi = hLo + kMaxDawnHa;
      if (hHi > 0) hHi = 0;
      if (hLo < west) west = hLo;
      if (hHi > east) east = hHi;
      any = true;
    }
    if (!any) continue;
    west -= 3;
    east += 3;
    if (east - west < minWidthDeg) {
      double c = (east + west) / 2;
      west = c - minWidthDeg / 2;
      east = c + minWidthDeg / 2;
    }
    double w = wrap180(s.subLonDeg + west);
    double e = w + (east - west);
    if (e <= 180.0) {
      if (n < maxBoxes) out[n++] = {b[0], (float)w, b[1], (float)e};
    } else {  // 跨日期变更线
      if (n < maxBoxes) out[n++] = {b[0], (float)w, b[1], 180.f};
      if (n < maxBoxes) out[n++] = {b[0], -180.f, b[1], (float)(e - 360.0)};
    }
  }
  return n;
}

// "2026-12-03T14:05:08-06:00" → UTC 时间戳
inline time_t parseIso8601(const char* s) {
  int Y, M, D, h, m, sec;
  if (sscanf(s, "%d-%d-%dT%d:%d:%d", &Y, &M, &D, &h, &m, &sec) != 6) return 0;
  // days from civil (Howard Hinnant)
  Y -= M <= 2;
  long era = (Y >= 0 ? Y : Y - 399) / 400;
  unsigned yoe = (unsigned)(Y - era * 400);
  unsigned doy = (153 * (M + (M > 2 ? -3 : 9)) + 2) / 5 + D - 1;
  unsigned doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
  long days = era * 146097 + (long)doe - 719468;
  long t = days * 86400L + h * 3600L + m * 60L + sec;
  const char* tz = s + 19;
  while (*tz == '.' || (*tz >= '0' && *tz <= '9')) tz++;
  if (*tz == '+' || *tz == '-') {
    int oh = 0, om = 0;
    sscanf(tz + 1, "%d:%d", &oh, &om);
    long off = oh * 3600L + om * 60L;
    t += (*tz == '+') ? -off : off;
  }
  return (time_t)t;
}

}  // namespace dawn
