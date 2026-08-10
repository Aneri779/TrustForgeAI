# TrustForge AI — Project (Frontend + Backend + LLM-based Detection)

## Overview

TrustForge AI is a monorepo containing a React/Vite frontend and a FastAPI backend.
The backend is designed around LLM-powered detection and analysis for multiple scam,
fraud, and multimedia threat domains.

## Repository structure

```
Project root/
├── frontend/                # React + Vite application
│   ├── src/
│   ├── public/
│   ├── package.json
│   ├── vite.config.js
│   └── README_frontend_original.md
│
└── backend/                 # FastAPI backend service
    ├── src/                 # app source code
    │   ├── admin/           # admin APIs, model registry, LLM provider config
    │   ├── apk/             # APK analysis + LLM malware reasoning
    │   ├── auth/            # authentication and user management
    │   ├── banking/         # banking scam detection APIs
    │   ├── core/            # shared utilities, LLM integration, database, config
    │   ├── image/           # image security and domain validation
    │   ├── recruitment/     # recruitment/job scam analysis
    │   ├── romance/         # romance scam/chat/profile analysis
    │   ├── trust_engine/    # unified fusion pipeline and trust scoring
    │   ├── video/           # video deepfake detection
    │   └── voice/           # voice clone and scam detection
    ├── .env.example         # recommended environment variables for Gemini/Groq
    ├── requirements.txt     # Python backend dependencies
    ├── Dockerfile           # containerization config
    ├── final_testmodel.py   # analysis/reporting helper script
    ├── voice_clone_detection.csv  # supplemental voice dataset artifact
    └── ...
```

## LLM-first architecture

This project is centered on LLM reasoning rather than a standalone dataset-trained
model library.

- `backend/src/core/llm.py` contains the core Gemini/Groq integration, prompt orchestration,
  quota tracking, and usage logging.
- Each module routes input through domain-specific analysis functions and uses LLMs
  such as Gemini and Groq for the primary verdict.
- Some modules may still use lightweight heuristics or supplemental classifier evidence,
  but the main trust decision is LLM-driven.

The current backend modules include:
- `banking` for banking scam and SMS analysis
- `recruitment` for fake job/recruiter and document verification
- `romance` for romance scam text and profile analysis
- `apk` for APK and malware vector analysis
- `video` for deepfake video evaluation
- `voice` for voice clone detection and voice scam analysis
- `image` for image security/domain validation
- `trust_engine` for unified fusion, scoring, and cross-module trust decisions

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

## Environment notes

- `GEMINI_API_KEY` and `GROQ_API_KEY` are required for full LLM-powered functionality.
- Without valid API keys, LLM analysis may fail or return incomplete results.
- The backend currently uses live LLM providers as the primary decision engine.

## Notes

- The previous README content describing `backend/datasets/` and `backend/ml_models/`
  does not reflect the current repository layout.
- The project now focuses on LLM model analysis, with the current codebase
  organized around FastAPI modules and shared LLM integration.
