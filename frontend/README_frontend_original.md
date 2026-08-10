# TrustForgeAI — Project SEM-4

AI-powered fraud & scam detection platform.
Stack: **FastAPI** (backend) + **MongoDB** (database) + **React / Vite** (frontend).

---

## 1. What was fixed

All 15 issues reported by the Pyrefly/Pylance diagnostics have been resolved:

| # | File | Issue | Fix |
|---|------|-------|-----|
| 1 | `backend/src/apk/apk_scanner.py:38` | `androguard.misc` not found | Package was already in `requirements.txt` — install deps (below) |
| 2 | `backend/src/apk/apk_scanner.py:50` | `ucimlrepo` not found | Package was already in `requirements.txt` — install deps |
| 3 | `backend/src/banking/bank_scam_detection.py:158` | `csr_matrix` "not callable" | `predict_scam()` guarded `hstack` for `None` but forgot `csr_matrix`; added the missing check |
| 4–5 | `backend/src/banking/bank_scam_detection.py:255` | `hstack`/`csr_matrix` "not callable" | `train_pipeline()` had no `None` guard at all for the scipy imports; added it |
| 6 | `backend/src/core/auth.py:11` | `jose` stub found but no source | `python-jose[cryptography]` was already in `requirements.txt` — install deps |
| 7 | `backend/src/core/config.py:6` | `pydantic_settings` not found | Already in `requirements.txt` — install deps |
| 8 | `backend/src/recruitment/fake_recruiter_detection.py:77-79` | `Series.str.cat(list[Series])` — no matching overload | Replaced with plain `+` string concatenation of the three columns |
| 9–10 | `backend/src/recruitment/fake_recruiter_detection.py:100` | `hstack`/`csr_matrix` "not callable" | `train_model()` had no guard for the scipy imports; added it |
| 11–12 | `backend/src/voice/voice_clone_detection.py:25,30` | `librosa` / `soundfile` not found | Were **missing** from `requirements.txt` — added them |
| 13–14 | `backend/src/voice/voice_clone_detection.py:206` | redundant `float()` calls | Removed — both branches already evaluate to `float` |
| 15 | `backend/src/romance/romance_scam_profile_analyzer.py:88` | redundant `float()` call | Removed — `sum(...) / len(...)` is already `float` in Python 3 |

None of these fixes change runtime behavior. The graceful-fallback logic (heuristics-only mode when an optional ML library isn't installed) is preserved exactly — it's just made explicit enough for the type checker to verify.

---

## 2. Prerequisites

- Python 3.10–3.12 (Python 3.14, seen in your diagnostics, is very new — some ML packages such as `scipy`/`librosa` may not yet ship pre-built wheels for it; 3.11 or 3.12 is recommended for a smooth install)
- Node.js 18+ and npm
- MongoDB running locally, or a connection string to a hosted instance (e.g. MongoDB Atlas)

---

## 3. Backend setup (FastAPI)

```bash
cd backend

# 1. Create and activate a virtual environment
python -m venv venv
venv\Scripts\activate          # Windows
source venv/bin/activate       # macOS/Linux

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment
copy .env.example .env         # Windows
cp .env.example .env           # macOS/Linux
# edit .env if your MongoDB URI / secret key differ from the defaults

# 4. Start MongoDB (if not already running)
mongod

# 5. Run the API (from the backend/ folder)
uvicorn src.main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`, with interactive docs at:
- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

### Notes
- `androguard`, `ucimlrepo`, `librosa`, `soundfile`, `python-jose`, `pydantic-settings`, etc. are heavy/optional libraries — the first `pip install -r requirements.txt` may take a few minutes.
- Every module (`apk`, `banking`, `voice`, `romance`, `recruitment`, ...) degrades gracefully: if an optional ML dependency isn't installed, the endpoint automatically falls back to rule-based heuristics instead of crashing.

---

## 4. Frontend setup (React + Vite)

The frontend app lives at the project root (`package.json`, `src/`, `index.html`).
(An unused, empty `my-react-app/` scaffold that shipped in the original zip has been removed for a cleaner package.)

```bash
# from the project root (Project SEM-4/)
npm install
npm run dev
```

The app runs at `http://localhost:5173` and is already configured (via `ALLOWED_ORIGINS` in the backend `.env`) to talk to the API at `http://localhost:8000`.

To build for production:

```bash
npm run build
npm run preview
```

---

## 5. Project structure

```
Project SEM-4/
├── backend/
│   ├── src/
│   │   ├── main.py            # FastAPI app entry point
│   │   ├── core/               # config, db, auth, utils
│   │   ├── apk/                 # APK scam scanner module
│   │   ├── banking/             # banking scam detector
│   │   ├── recruitment/         # fake recruiter detector
│   │   ├── romance/             # romance scam analyzer
│   │   ├── voice/                # voice clone detector
│   │   ├── video/                # deepfake video detector
│   │   ├── image/                # image analysis
│   │   └── trust_engine/         # scoring / recommendation engine
│   ├── requirements.txt
│   └── .env.example
├── src/                        # React frontend source
├── package.json
└── README.md
```

---

## 6. Running everything together

1. Start MongoDB.
2. In one terminal: start the backend (`uvicorn src.main:app --reload`, from `backend/`).
3. In another terminal: start the frontend (`npm run dev`, from the project root).
4. Open `http://localhost:5173` in your browser.
