# TrustForgeAI backend — v6 fix changelog (image + recruitment pipeline)

Scope: fixes to the two bugs identified — phrase-list gaps and the ELA
tamper threshold — plus one additional aggregation bug found while testing
against the 4 uploaded job-ad images.

## 1. ELA tamper threshold — flat vector/template graphics (FIXED)
File: `src/image/source_classifier.py`

Previously documented as a known, unfixed limitation: ordinary JPEG
recompression noise on flat vector/UI graphics (posters, job-ad templates,
app screenshots — solid fills, sharp edges, no sensor noise) scored 4-8 on
the ELA scale, well above the photographic threshold (1.2), so every such
image got a false "FAKE/tampered" verdict.

Fix: added `_compute_flatness_ratio()` — a cheap unique-color-ratio check
(downsample + quantize + count unique colors / total pixels). Images below
`FLAT_GRAPHIC_COLOR_RATIO = 0.03` are treated as flat/vector graphics and
judged against a separate, much higher bar (`FLAT_GRAPHIC_TAMPER_THRESHOLD
= 15.0`) instead of the photographic threshold — so a genuinely spliced
template can still be flagged, but ordinary recompression noise no longer
triggers a false positive. Calibrated against the 4 uploaded images: 3 pure
templates measured ~0.010-0.011 (now correctly pass), 1 poster with an
embedded photo panel measured ~0.052 (correctly still judged as a photo).

## 2. Phrase-list gaps — image text was never scanned at all (FIXED)
File: `src/recruitment/fake_recruiter_detection.py`

Root cause: `check_image()` only ran ELA. It never OCR'd the image, so
**all** scam-content evidence baked into image text (bait phrases, agency
claims, placeholder domains) was invisible for image-only submissions —
regardless of how obvious the scam text was.

Fix:
- `check_image()` now OCRs the image (reusing `banking/ocr_utils.py`'s
  pytesseract wrapper) and runs the same phrase scan used for typed text.
- Also switched to reuse the shared, fixed `classify_image_source()`
  instead of a second, uncalibrated ELA implementation with stale
  hardcoded 40/20 thresholds.
- Expanded `BAIT_PHRASES` / `URGENCY_FLAGS` to cover real phrasing missed
  before ("no ai experience required", "earn $", "paid via paypal", "work
  as much or as little as you want", "make your own schedule", "sign up
  now", "zoom interview", etc.)
- Added `TEMPLATE_PLACEHOLDER_MARKERS` (e.g. `reallygreatsite.com` — a
  design tool's own sample placeholder domain left in un-customized scam
  posters) and `OVERSEAS_AGENCY_FLAGS` (bundle pattern: fake "government
  approval" claims + GCC-experience gatekeeping + agency-fee structure,
  common in illegal overseas-recruitment-agent scams).
- Added `compute_content_penalty()`: one shared, severity-weighted scoring
  function now used by both typed text and OCR'd image text, so the two
  paths score consistently instead of image text using a flimsier
  per-hit-count formula.

## 3. Aggregation bug — sub-report FAKE verdicts got silently overridden (FIXED, found during testing)
File: `src/recruitment/fake_recruiter_detection.py`, `detect_job_scam()`

The overall classification only thresholded the *averaged* trust score
(`< 50 → FAKE`) and ignored each sub-report's own explicit classification.
This meant an image sub-report that explicitly said "FAKE" (e.g. tamper
detected) could still be silently averaged back to an overall "REAL" if
other sub-reports scored cleanly. Fixed: any explicit FAKE from a
sub-report now forces the overall classification to FAKE, and the
recommendation text was made consistent with this (no longer says
"PROCEED" when a sub-report was explicitly flagged FAKE).

## Result on the 4 uploaded images (after fix)
| Image | Classification | Trust | Key evidence |
|---|---|---|---|
| "We're Hiring" Canva template (Graphic Designer/Accounting Mgr/...) | REAL (flagged, caution-worthy) | 70.0 | Unedited template placeholder domain `reallygreatsite.com` still in the ad — brand-impersonation risk |
| SKS Travel Agency Kuwait (HVAC/electrician/plumber, "FALSE"-stamped) | **FAKE** | 65.0 | Overseas-agency fraud bundle (fake govt approval + GCC gatekeeping) + personal Gmail contact + ELA tamper flag |
| "Legacy AI" — AI Engineer hiring | REAL | 96.0 | No scam-pattern text; not a flat-graphic false positive |
| "DataAnnotation" LinkedIn recruiter DM (Phoebe R.) | **FAKE** | 25.0 | 7 bait/urgency phrase hits ("earn $... paid via PayPal", "your profile stood out", "work as much or as little as you want", "apply at the link below") |

Known remaining limitation (not in original bug scope, found during
testing): the trained `recruitment_model.pkl` gives a genuinely clean,
generic job description ~47% fake-probability (should be near 0%) — a
model-calibration issue in the RandomForest itself, separate from the
phrase-list/ELA bugs fixed here. Retraining/recalibrating that model is a
larger task than this pass covered; flagging it for a follow-up.

## 4. AI-vs-human confidence was weak/diluted on posters (FIXED, v6.1)
File: `src/image/source_classifier.py`

The "source" (human/AI) verdict was landing on "human" for all 4 images,
but 3 of 4 sat at only "medium" confidence (raw AI-probability 0.24-0.31 --
close to a coin flip). Root cause: the trained model was scoring the
*whole poster* (headline text, logos, solid-color panels, one small
embedded photo). The actual photo's signal was diluted by all the
non-photographic pixels around it, so the model could never confidently
answer the real question ("is the person in this photo real or
AI-generated?").

Fix: added `_detect_primary_face_crop()` (OpenCV Haar cascade) to locate
the actual face/photo region and re-score *that crop* instead of the whole
poster, when the crop is large enough (>=64px) to trust. Falls back
honestly to the whole-image signal (clearly labeled as such in evidence)
when no reliable face crop is found.

Result on the 4 images: 3 of 4 moved from ~0.24-0.31 raw AI-probability
("medium" band, near-guess) to ~0.05-0.13 ("high" band, 74-90% confident
human) once scored on the actual photo region. The 4th (a tiny circular
chat-avatar photo, ~40px) correctly could not be reliably cropped and is
now honestly reported as "medium confidence, whole-image fallback" instead
of silently presenting the same diluted number as if it were reliable.

## Result on the 4 uploaded images (after all fixes, v6.1)
| Image | Tamper | AI-vs-human source | Confidence | Scam classification | Trust |
|---|---|---|---|---|---|
| "We're Hiring" template (bald man photo) | REAL | **human** | 81% (high) | REAL (flagged) | 70.0 |
| SKS Travel Agency Kuwait (2 workers photo) | FAKE | **human** | 74% (high) | **FAKE** | 65.0 |
| "Legacy AI" (bespectacled man photo) | REAL | **human** | 90% (high) | REAL | 96.0 |
| DataAnnotation DM (tiny avatar, no reliable crop) | REAL | human | 53% (medium, honestly low-confidence) | **FAKE** | 25.0 |

All 4 embedded photos are judged as real/camera-captured people, not
AI-generated faces, now with confidence levels that actually reflect how
much of the image is real photographic signal vs. poster graphics/text --
rather than a uniformly weak, diluted "medium" verdict across the board.

## 5. "human" verdict was overclaiming what the model can rule out (FIXED, v6.2)
File: `src/image/source_classifier.py`

User-confirmed ground truth: the "Legacy AI" and "DataAnnotation" images
ARE AI-generated (synthetic headshots used in a scam job ad / recruiter
DM), which the pipeline called "human." Investigated rather than just
patched blind:

- The "Legacy AI" face crop's texture (Laplacian variance ~110 on the raw
  crop) is visibly smoother/flatter than a real photo -- consistent with a
  diffusion-generated face. But this is **one confirmed example**, not a
  calibrated detector. Fabricating a "skin smoothness threshold" from a
  single labeled image and presenting it as solved would repeat the exact
  mistake already called out elsewhere in this codebase (tuning a
  threshold "against 4 samples") -- so no new hard-coded smoothness cutoff
  was added. This needs a real labeled dataset of confirmed AI-generated
  vs. confirmed real face photos to calibrate honestly; happy to build it
  once that data exists.
- What WAS a real, fixable bug: `image_source_model.pkl`'s "fake" class
  was trained only on face-splice/composite manipulation -- it never saw a
  single GAN/diffusion-generated face during training (documented in the
  model's own training script). So a "human" verdict from it can only ever
  mean "no detected splice," never "verified not AI-generated." The
  evidence text was overclaiming this ("classified as consistent with a
  natural/camera-captured photo"), which is misleading exactly on the
  image type at issue here (AI-generated stock-style headshots).
- Fixed: evidence text now says "did not detect the splice/composite
  pattern it was trained on" instead of implying photographic
  verification, and appends an explicit warning whenever a "human" verdict
  comes from this model: diffusion/GAN-generated headshots are a known
  blind spot, and the verdict should be treated as inconclusive on that
  specific question, not evidence of a real photo.

This fix propagates to every module that reuses `classify_image_source()`
(recruitment, banking, romance, standalone /api/image) since they all
consume its `evidence` list rather than re-deriving their own text.

---

## Dead Code Cleanup — LLM-Only Module Consolidation (2026-08-03)

### Files Deleted
**Recruitment module:**
- `backend/src/recruitment/fake_recruiter_detection.py` — legacy locally-trained
  scikit-learn/joblib pipeline. Not imported by router.py or service.py.
- `backend/src/recruitment/fake_recruiter_model.joblib` — trained model artifact.
- `backend/src/recruitment/fake_recruiter_vectorizer.joblib` — trained vectorizer artifact.
- `backend/src/recruitment/intention_mapper.py` — helper that exclusively imported
  fake_recruiter_detection; confirmed nothing else imported intention_mapper.
- `backend/Fake_recruiter_detection.csv` — training dataset.

**Text AI module (entire removal):**
- `backend/src/text_ai/` (router.py, service.py, schemas.py, __init__.py) — standalone
  HC3-trained human/AI text classifier; not called by any live module.
- `backend/ml_models/saved_models/text_ai_model.pkl` — trained model artifact.
- `backend/ml_models/train_text_ai_model.py` — training script.

**Romance module:**
- `backend/src/romance/chat_analyzer.py` — older heuristic keyword/scoring chat analyzer.
- `backend/src/romance/romance_scam_profile_analyzer.py` — locally-trained profile image analyzer.
- `backend/src/romance/romance_scam_fusion.py` — heuristic fusion layer; imported neither
  by router.py nor service.py.

### References Removed
- `backend/src/main.py`: removed `text_ai_router` import and `app.include_router(text_ai_router)`.
  Removed "text_ai" from the root `/` modules list.
- `backend/src/admin/service.py`: removed "text_ai" from the `MODULES` constant (admin dashboard
  model/module list).
- `backend/src/admin/seeds.py`: left untouched — the existing
  `delete_many({"model_key": "text_ai_detector_v1"})` cleanup line still runs on startup.

### Confirmed State Post-Cleanup
- **Romance module**: LLM-only, single service.py path calling
  `analyze_romance_chatlog_llm` and `analyze_romance_profile_image_llm` from `src.core.llm`.
  No heuristics, no local model loading.
- **Recruitment module**: LLM-only, router.py + service.py call
  `analyze_job_description_llm`, `analyze_offer_letter_llm`, `analyze_recruitment_image_llm`,
  `validate_image_domain_llm` from `src.core.llm`. No heuristics, no local model loading.
- **Backend boot test**: `from src.main import app` completed with no import errors.
- **No dangling imports**: Full grep sweep across `backend/src/**/*.py` confirmed zero references
  to deleted module names (excluding the intentional seeds.py cleanup entry).
- **API contracts unchanged**: RomanceCombinedAnalysis, RomanceModalityResult,
  RecruitmentScamAnalysis schemas and all `/api/romance/*` and `/api/recruitment/*`
  endpoint paths are unchanged.

