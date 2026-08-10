# TrustForge AI — Project (Frontend + Backend + Trained Models)

## Structure

```
Project_SEM-4_updated/
├── frontend/            # React + Vite app (was at repo root, now separated)
│   ├── src/
│   ├── public/
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
└── backend/              # FastAPI app
    ├── src/               # existing rule-based detection services + API routers
    ├── datasets/          # all provided CSVs, one folder per module
    │   ├── banking/bank_scam_dataset.csv
    │   ├── recruitment/fake_recruiter.csv
    │   ├── video/video_deepfake_dataset.csv
    │   ├── apk/apk_scanner.csv
    │   ├── romance/romance_scam_conversations.csv
    │   ├── romance/romance_scam_profiles.csv
    │   ├── voice/voice_clone_detection.csv
    │   └── image/image_manipulation.csv   (supplementary, see note below)
    ├── ml_models/         # <-- NEW: the 6 trained models + final_testmodel
    │   ├── train_banking_model.py
    │   ├── train_recruitment_model.py
    │   ├── train_video_model.py
    │   ├── train_apk_model.py
    │   ├── train_romance_model.py
    │   ├── train_voice_model.py
    │   ├── final_testmodel.py
    │   ├── run_all.sh
    │   ├── saved_models/  (*.pkl, already trained and included)
    │   ├── reports/       (*.json metrics, already generated and included)
    │   └── README.md      (full results table + honest notes on accuracy)
    ├── final_testmodel.py (original rule-based smoke-test, unchanged)
    └── requirements.txt
```

## Running the frontend

```bash
cd frontend
npm install
npm run dev
```

## Running the backend API

```bash
cd backend
pip install -r requirements.txt
uvicorn src.main:app --reload
```

## Training / testing the 6 ML models

Models are already trained and included under `backend/ml_models/saved_models/`.
To retrain from scratch:

```bash
cd backend/ml_models
bash run_all.sh
```

See `backend/ml_models/README.md` for the full accuracy table and — importantly —
an honest breakdown of which results are on real, both-classes-present data
vs. where a dataset limitation required a documented workaround (voice) or
produced a genuinely hard, non-100% result (apk). Please read it before
quoting "100% accuracy" anywhere official — 4 of 6 modules earned it on real
data, 1 (voice) required synthetic negative examples, and 1 (apk) tops out
at ~37% because that dataset's features don't separate its 4 classes well,
no matter which algorithm is used.

## Note on `image_manipulation.csv`

This file was provided but isn't one of the six TrustForge AI modules
(voice / video / banking / romance / recruitment / apk). It's also
single-class (every row is `label=1`, i.e. all "manipulated") so it can't
be used to train a real two-class classifier as-is. It's included in
`datasets/image/` for completeness, but no model was trained on it — see
`backend/ml_models/README.md` for the same caveat applied to the voice
dataset, which had the same single-class issue but was addressed there
with a documented synthetic-augmentation workaround.
