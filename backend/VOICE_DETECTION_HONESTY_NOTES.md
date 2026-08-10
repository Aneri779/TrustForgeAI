# Voice Clone Detection — Honesty Notes (as of this session)

This file documents everything found/changed in the voice detection pipeline
during testing, so nobody downstream mistakes the current state for more
than it is.

## What's in this build

`src/voice/voice_scam_detection.py` uses `voice_scam_4class_model_v2.pkl`
(RandomForest, 4-class: human_real / human_fake / ai_real / ai_fake), plus a
**review-flag layer** that surfaces the model's runner-up class and
confidence margin instead of only returning a single top-1 label.

## v2 model — what changed from the original

1. **Dropped `duration_sec` as a feature.** It leaked ~7 points of reported
   accuracy from clip-length alone (ablation: 0.927 -> 0.863 macro-F1),
   which doesn't generalize since training clips were 2-6s and real-world
   audio is commonly 10-90s+.
2. **Added 5 real labeled samples** (1 human_real, 1 human_fake, 4 ai_real/
   ai_fake spanning OpenAI TTS and ElevenLabs PVC) to the original 400-row
   dataset, to close a blind spot where the model had never seen modern
   high-fidelity TTS.

## Review-flag layer — what it does and doesn't do

Surfaces `top1_class`, `top2_class`, `confidence_margin`, and a
`review_flag` (`none` / `note` / `review_recommended`) based on how far
apart the top two class probabilities are.

**Tested against 7 labeled files. Honest result: margin is NOT a reliable
predictor of correctness.**

| File | Margin | Top-1 correct? |
|---|---|---|
| original.m4a | 78.0 | correct |
| synthetic_1 | 84.7 | correct |
| openai-fm-ash-calm | 44.3 | correct |
| ElevenLabs_11_41_38 | 30.3 | correct |
| ElevenLabs_11_43_20 | 42.3 | correct |
| ElevenLabs_12_03_06 | **45.3** | **WRONG** |
| ElevenLabs_12_03_59 | 37.0 | WRONG |

`ElevenLabs_12_03_06` was wrong with a *higher* margin than three separate
correct predictions. This means the underlying classifier is sometimes
**confidently wrong**, not just uncertainly wrong — the review-flag layer
catches roughly half of borderline misses (the ones where the model itself
is unsure) but cannot catch a confident wrong answer. Don't rely on
`review_flag == "none"` as proof of correctness.

## Pretrained wav2vec2 checkpoint — tried and rejected

A user-provided checkpoint (`motheecreator/Deepfake-audio-detection`
fine-tune) was tested and found to be non-functional: its transformer
layers progressively collapse every timestep to a near-identical vector by
the final layer (time-variance 0.15 at layer 0 -> 0.00009 at layer 12),
so the classification head receives no usable signal regardless of input
audio. Verified via layer-by-layer hidden-state analysis — this is not a
preprocessing bug, the checkpoint's weights themselves are degenerate at
the representation level. **Not included in this build.**

## Fine-tuning attempt on our own 7 samples — tried and rejected

Attempted linear-probe classification on frozen wav2vec2 layer-4 embeddings
(pre-collapse, shown to retain content signal) using leave-one-out
cross-validation, the only honest validation method with n=7. Result:
1/7 (14.3%) — barely above chance for a 4-class problem. Root cause: 3 of
4 classes had exactly 1 labeled example, so leave-one-out necessarily
trains with zero examples of the held-out class on those folds. This is a
data volume problem, not fixable by technique.

## What would actually get this to 70-80%+ real-world accuracy

Dozens-to-hundreds of labeled real audio samples per class, across multiple
TTS/voice-clone engines (ElevenLabs, OpenAI, Play.ht, Resemble.ai, Descript
Overdub, etc.), with held-out speakers/scripts in the test set. Nothing
short of real data volume closes this gap — every technique tried this
session (feature engineering, pretrained embeddings, fine-tuning) hit the
same ceiling for the same underlying reason.
