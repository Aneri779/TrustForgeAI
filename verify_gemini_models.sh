#!/bin/bash
# Run this LOCALLY (not in a sandboxed environment) with your real GEMINI_API_KEY
# to find out which of the 7 configured models your key can actually call.
# Usage: GEMINI_API_KEY=your_key ./verify_gemini_models.sh

KEY="${GEMINI_API_KEY:?Set GEMINI_API_KEY env var first}"

for m in gemini-2.5-flash gemini-2.0-flash gemini-flash-latest gemini-2.5-pro \
         gemini-2.0-flash-lite gemini-flash-lite-latest gemini-pro-latest; do
  code=$(curl -s -o /tmp/gemini_resp.json -w "%{http_code}" \
    -X POST "https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${KEY}" \
    -H "Content-Type: application/json" \
    -d '{"contents":[{"parts":[{"text":"Reply with just: ok"}]}]}')
  echo "=== $m -> HTTP $code ==="
  cat /tmp/gemini_resp.json
  echo
  echo
  sleep 1  # avoid tripping RPM on the working model while testing the rest
done
