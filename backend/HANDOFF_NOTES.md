# TrustForgeAI Backend — Verified Status & Handoff Notes
_Last verified: 2026-07-15, tested end-to-end with a live server in a real environment (not just `py_compile`)._

## UPDATE (this session): romance module now produces a 4-class verdict

`detect_romance_scam()` now returns `four_class_label`
(`Human-Real`/`Human-Fake`/`AI-Real`/`AI-Fake`/`Unknown`), backed by two
NEW trained models replacing the previous untrained/off-domain signals:
- `romance_text_origin_model.pkl` — domain-matched text-origin detector
  (real OkCupid bios vs. template-generated romance/scam AI text)
- `image_source_model.pkl` — trained image AI-vs-human classifier
  (87.0% held-out accuracy, ROC-AUC 0.945), replacing the untrained
  frequency-heuristic thresholds that used to live in
  `src/image/source_classifier.py`

Full details, honest caveats, and the still-open limitation (no jointly-
labeled 4-class dataset exists, so the 4-class output is a fusion of two
separately-validated axes, not a jointly-trained classifier) are in
`ROMANCE_FOUR_CLASS_NOTES.md` (repo root of `backend/`). Run
`python ml_models/test_romance_4_scenarios.py` for an end-to-end smoke
test of all four quadrants.

## What was actually broken, and what I fixed

1. **MongoDB hang (confirmed root cause of the "silently hangs" issue you saw before).**
   `connect_to_mongo()` never verified the connection — it would hang forever on first real DB write if no MongoDB was reachable.
   **Fix:** `src/core/db.py` now pings Mongo with a 2s timeout and falls back to a working in-memory store (`src/core/memory_db.py`) if unreachable, so the app is always usable. Point `MONGO_URI` at a real MongoDB in production for persistence — the in-memory store does **not** persist across restarts.

2. **No admin/user role validation existed anywhere** (you asked for this specifically). There was no login/register route, no `users` collection, and no role field anywhere in the code.
   **Fix:** Added `src/auth/` (schemas, service, router) with:
   - `POST /api/auth/register`, `POST /api/auth/login` — real user accounts, bcrypt-hashed passwords, JWTs with a `role` claim.
   - First-ever registered user auto-becomes `admin`; every later registration is **forced** to `role="user"` server-side regardless of what the client sends — role escalation only via `POST /api/auth/promote` (admin-only).
   - `GET /api/auth/me`, `GET /api/auth/users` (admin-only).
   - The main scan gateway (`/api/analyze/*`) now requires auth (previously wide open) and tags every report with `user_id`/`user_email`.
   - Regular users' `/api/analyze/history` and `/api/analyze/{id}` only return their own reports; admins see everyone's. Tested and confirmed with cross-user 403s.

3. **Trust-fusion bug**: when a model had no real signal (e.g. OCR found no text in a banking screenshot, `confidence≈0`), the fusion formula treated that as **maximum risk** instead of "inconclusive" — produced `risk_score=100, verdict=DANGEROUS` from an empty image.
   **Fix:** `src/trust_engine/engine.py` now treats confidence below 0.15 as neutral (fused trust = 0.5) instead of feeding it through the threat/trust formula.

4. **Contradictory recommendation text**: any non-SAFE verdict (including the mid-tier `SUSPICIOUS`, which can include `is_threat=False` results) got the same alarmist "detected" language as a confirmed `DANGEROUS` finding — e.g. "no manipulation artifacts detected" alongside "Synthetic deepfake video detected." in the same report.
   **Fix:** `src/trust_engine/recommendation.py` now has three tiers: SAFE / hedged SUSPICIOUS ("possible", "not conclusive") / assertive DANGEROUS.

5. **Dataset audit** — moved genuinely unused files to `datasets/_unused_removed/` (not deleted, in case you want to double check):
   `bank_scam_dataset.csv` (v1, superseded by `_v2`), `fake_recruiter.csv` (v1, superseded), `video_deepfake_dataset.csv` (0 references), `romance_scam_profiles.csv` (0 references), `romance_scam_profiles_v2.csv` + `okcupid_sample_600.csv` (not consumed by any script in-repo), `image_manipulation.csv` (belongs to the stub `image` module below).

## What's still genuinely unimplemented — don't treat these as done

- **The `image` module is a stub.** `src/image/service.py` is a literal `# TODO`. It is *not* wired into the unified `/api/analyze` gateway — that's intentional, not an oversight. Its dataset is just metadata/filenames referencing an external image set (looks like CASIA2) that isn't bundled, so there's no way to train it without sourcing real images.
- **The romance-scam text model has real accuracy gaps.** A textbook scam bio (overseas military, widowed, asks for money) scored `SAFE` in testing. Worth a look at `ml_models/train_romance_model.py` and its training data before trusting this module in production.
- **The frontend is a fully disconnected mock.** `frontend/src/services/api.js` exists with the right endpoint shapes but is never imported by any page. Login is a hardcoded `email==='admin@trustforge.ai' && password==='admin'` check in `InvestigationContext.jsx`, and all dashboards/history use hardcoded mock arrays. None of it currently talks to this backend. You said you'd handle this wiring yourself — the real API contract below is what to wire against.
- **No live MongoDB in this sandbox** — I verified the fallback works, but you should point `MONGO_URI` at a real instance for anything beyond local testing/demo, since the in-memory store loses everything on restart.

## Real, tested API contract (for frontend wiring)

All `/api/analyze/*` and per-module routes require `Authorization: Bearer <token>`.

```
POST /api/auth/register   {email, password, full_name?}        -> {access_token, token_type, role, email}
POST /api/auth/login      {email, password}                    -> {access_token, token_type, role, email}
GET  /api/auth/me                                               -> {user_id, email, full_name, role}
GET  /api/auth/users                    (admin only)            -> [{user_id, email, full_name, role}, ...]
POST /api/auth/promote    {email, role} (admin only)            -> {user_id, email, full_name, role}

POST /api/analyze          multipart: module=<apk|voice|video|recruitment|banking|romance>, file=<binary>
POST /api/analyze/text?module=<banking|banking-url|romance|recruitment>   {text: "..."}
GET  /api/analyze/history?limit=50      -> own reports (all reports if admin)
GET  /api/analyze/{report_id}           -> 403 if not owner and not admin
GET  /api/text-ai/analyze (separate, not part of the unified gateway)     {text: "..."}
```

Every report includes: `trust_score`, `risk_score`, `confidence`, `verdict` (SAFE/SUSPICIOUS/DANGEROUS), `evidence[]`, `recommendation`, `final_decision`, `model_results` (per-model detail incl. `is_threat`), `pipeline_timeline`, `user_id`, `user_email`.

## Running it

```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install fastapi "uvicorn[standard]" pydantic pydantic-settings motor pymongo \
  "python-jose[cryptography]" "passlib[bcrypt]" python-multipart httpx pandas numpy \
  scikit-learn scipy joblib Pillow opencv-python-headless pytesseract androguard
uvicorn src.main:app --host 0.0.0.0 --port 8000
```
Set `MONGO_URI` in your environment/`.env` for a real database; otherwise it runs on the in-memory fallback automatically with a console warning.
