/* bird_model.h — 占位文件：还没训练模型。
 * 运行 ai/train.py 之后会被自动覆盖成真正的模型。
 * 在那之前，固件用 BirdNET 给的时间窗口来剪辑（仍然会跳过太小声的录音、把音量拉到正常）。 */
#pragma once
#define BIRD_MODEL_TRAINED 0
static const float BIRD_THR  = 0.5f;
static const float BIRD_KEEP = 0.25f;
static const float* const BIRD_W = 0;
