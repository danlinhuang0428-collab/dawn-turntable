"""调用板子上同一份 C 代码（birddet.h + dr_flac.h）：解码、重采样、特征、CNN 前向。
第一次 import 时自动编译 libbirddet（需要 cc：Mac 装了 Xcode 命令行工具就有）。"""
import ctypes, os, subprocess, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'birddet_host.c')
LIB = os.path.join(HERE, 'build', 'libbirddet.so')
FW = os.path.join(HERE, '..', 'firmware', 'dawn_turntable')
DEPS = [SRC, os.path.join(FW, 'birddet.h'), os.path.join(FW, 'clipprep.h')]

SR, NMEL, PATCH, STRIDE, HOP = 24000, 32, 100, 50, 240
MAX_SEC = 15          # 和固件一致


def _build():
    os.makedirs(os.path.dirname(LIB), exist_ok=True)
    if os.path.exists(LIB) and all(os.path.getmtime(LIB) > os.path.getmtime(d) for d in DEPS):
        return
    cc = os.environ.get('CC', 'cc')
    cmd = [cc, '-O2', '-shared', '-fPIC', '-o', LIB, SRC]
    print('编译 libbirddet：', ' '.join(cmd), file=sys.stderr)
    subprocess.check_call(cmd, cwd=HERE)


_build()
_L = ctypes.CDLL(LIB)
_i16p = np.ctypeslib.ndpointer(np.int16, flags='C_CONTIGUOUS')
_f32p = np.ctypeslib.ndpointer(np.float32, flags='C_CONTIGUOUS')
_L.host_decode.argtypes = [ctypes.c_char_p, _i16p, ctypes.c_int]
_L.host_features.argtypes = [_i16p, ctypes.c_int, _f32p]
_L.host_patch_logit.argtypes = [_f32p, _f32p]; _L.host_patch_logit.restype = ctypes.c_float
_L.host_detect.argtypes = [_f32p, _f32p, ctypes.c_int, _f32p, ctypes.c_int]
_L.host_prepare.argtypes = [_i16p, ctypes.c_int, ctypes.c_void_p, ctypes.c_float, ctypes.c_float, ctypes.c_void_p, ctypes.c_int,
                           ctypes.POINTER(ctypes.c_int), ctypes.POINTER(ctypes.c_float)]
NW = _L.host_nw()
REASONS = ['播放', '太小声，跳过', '没有鸟叫，跳过', '剪完不到 1 秒，跳过']


def decode(path, max_sec=MAX_SEC):
    """FLAC → 24 kHz 单声道 int16（和板子一样，超过 max_sec 的部分截掉）"""
    out = np.zeros(SR * max_sec, np.int16)
    n = _L.host_decode(os.fsencode(path), out, len(out))
    if n < 0:
        raise IOError('解码失败: ' + path)
    return out[:n].copy()


def features(pcm):
    """→ [T, 32] float32，已经减过底噪"""
    pcm = np.ascontiguousarray(pcm, np.int16)
    T = _L.host_frames(len(pcm))
    f = np.zeros(T * NMEL, np.float32)
    _L.host_features(pcm, len(pcm), f)
    return f.reshape(T, NMEL)


def patches(feat):
    """[T,32] → [P,100,32]，和 bd_detect 的切法一样（不足 1 秒补 0）"""
    T = len(feat)
    P = 1 if T <= PATCH else 1 + (T - PATCH) // STRIDE
    out = np.zeros((P, PATCH, NMEL), np.float32)
    for i in range(P):
        seg = feat[i * STRIDE:i * STRIDE + PATCH]
        out[i, :len(seg)] = seg
    return out


def c_detect(W, feat):
    """用 C 版 CNN 算每块的概率（验证用，也是板子上的结果）"""
    W = np.ascontiguousarray(W, np.float32); feat = np.ascontiguousarray(feat, np.float32)
    probs = np.zeros(4096, np.float32)
    P = _L.host_detect(W, feat.reshape(-1), len(feat), probs, len(probs))
    return probs[:P].copy()


def load_model(path=os.path.join(FW, 'bird_model.h')):
    """读 bird_model.h → (W, thr, keep)；还没训练就返回 (None, 0, 0)"""
    import re
    t = open(path, encoding='utf-8').read()
    if not re.search(r'#define\s+BIRD_MODEL_TRAINED\s+1', t): return None, 0.0, 0.0
    thr = float(re.search(r'BIRD_THR\s*=\s*([-\d.e]+)', t).group(1))
    keep = float(re.search(r'BIRD_KEEP\s*=\s*([-\d.e]+)', t).group(1))
    body = t[t.index('BIRD_W['):]; body = body[body.index('{') + 1:body.index('}')]
    W = np.array([float(v) for v in re.findall(r'[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?', body)], np.float32)
    assert len(W) == NW, (len(W), NW)
    return W, thr, keep


def prepare(pcm, W=None, thr=0.0, keep=0.0, windows=()):
    """和板子一样处理：返回 (结果代码, 处理后的音频, 整段最高分)"""
    x = np.ascontiguousarray(pcm, np.int16).copy()
    wv = np.ascontiguousarray(np.array(windows, np.float32).reshape(-1)) if len(windows) else np.zeros(2, np.float32)
    Wc = np.ascontiguousarray(W, np.float32) if W is not None else None
    n_out, score = ctypes.c_int(0), ctypes.c_float(0)
    r = _L.host_prepare(x, len(x), Wc.ctypes.data if Wc is not None else None, thr, keep,
                        wv.ctypes.data, len(windows), ctypes.byref(n_out), ctypes.byref(score))
    return r, x[:n_out.value].copy(), score.value
