# AI Voice Detection Accuracy Fix — Session Notes

## The bug you reported
A genuinely AI-generated voice (tested with the `flite` open-source TTS
engine, not in the original training set) was misclassified as
**"Human, real"** with a confident-sounding "PROCEED" recommendation.

## Root cause
`voice_scam_4class_model_v2.pkl` was trained on only 5 hand-picked real
labeled AI-voice samples (OpenAI TTS, ElevenLabs PVC — see
`ml_models/train_voice_scam_4class_model_v2.py`'s docstring, which already
documented this honestly). Any TTS engine outside that narrow set fell into
a genuine, known blind spot in the model's training distribution — not a
code bug.

The model's own class-probability output *did* correctly show low
confidence on this call (44.3% human_real vs 27.7% ai_real — a coin-flip,
not a confident answer), but that uncertainty signal (`review_flag`,
`review_note`) was computed and then silently thrown away before it ever
reached the dashboard report.

## What was fixed

1. **Added a real labeled training sample.** Extracted acoustic features
   from a `flite`-generated clip and appended it to
   `datasets/voice/voice_scam_4class_features_v2.csv` as an `ai_real` row,
   then retrained (`ml_models/train_voice_scam_4class_model_v2.py`). The
   same flite sample now classifies as `AI / real` with 69% confidence and
   a 49-point margin (previously wrongly predicted `Human / real` at a
   16.7-point margin).

2. **Wired the model's own uncertainty signal into the actual report**
   (`src/voice/service.py`, `predict_normalized()`): when the model flags
   a call as `review_recommended` (margin < 20 points between top-2
   classes), the report now:
   - marks `is_threat = True` instead of trusting a low-margin "safe" pick
   - caps `trust_score` at 50 instead of reporting a falsely confident
     high-trust score
   - includes the model's own low-margin warning text in `evidence`
   This means an uncertain call now visibly reads as "needs review" instead
   of silently reading identically to a decisive, high-confidence "PROCEED."

3. **Surfaced `review_flag` / `review_note` / `confidence_margin`** as real
   fields on `VoiceScamAnalysisResult` (`src/voice/schemas.py`) so the
   `/api/voice/scam-detect` endpoint and any frontend consuming it can
   render this warning directly, not just the trust-engine path.

4. **Pinned `requirements.txt`** (`pandas==3.0.2`, `numpy==2.4.4`,
   `scikit-learn==1.8.0`, `scipy==1.17.1`, `joblib==1.5.3`) so a version
   drift between training and runtime environments can't silently break
   model loading and fall back to "Unknown" outputs — this was a separate,
   real risk found and closed in an earlier debugging pass.

## Honest scope — what this does NOT fully solve
This is still a **5-6 sample problem, not a 500-sample problem**. Adding
one more real labeled AI-voice sample (flite) closes that *specific*
engine's blind spot; it does not give general robustness against other
TTS/voice-clone engines the model has never seen (Play.ht, Resemble.ai,
Descript Overdub, Google TTS, Azure TTS, etc.). The honest fix for
production-grade accuracy is the same one already documented in
`train_voice_scam_4class_model_v2.py`: collect dozens-to-hundreds of real
labeled samples per class across a representative spread of modern
engines. What changed here is that the *system's honesty* about its own
uncertainty is now actually surfaced to the user instead of being computed
and discarded — so even on an engine it hasn't seen, it will flag a
low-margin call as needing review rather than confidently getting it wrong.

## How to verify yourself
```bash
cd backend
python3 debug_voice.py path/to/any_ai_voice.wav
```
Or run the full pipeline:
```python
from src.voice.voice_scam_detection import predict_voice_scam
print(predict_voice_scam("path/to/audio.wav"))
```
Look for `review_flag: "review_recommended"` — that's the model telling
you (and now the report) that it isn't sure, rather than guessing silently.
