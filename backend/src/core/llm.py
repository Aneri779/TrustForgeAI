"""
TrustForge AI — Centralized Gemini Multimodal LLM Scam & Fraud Reasoning Engine
=================================================================================

High-precision AI reasoning engine powering all 6 detection modules:
  1. Banking Scam Detection
  2. Fake Recruiter / Job Scam Detection
  3. Romance Scam Detection (Chat & Profile)
  4. APK Malware Scanner
  5. Deepfake Video Scanner
  6. Voice Clone Detection
"""

import json
import logging
import re
from typing import Any, Dict, List, Optional
import requests
import asyncio
import time
from datetime import datetime, timezone
from zoneinfo import ZoneInfo
import concurrent.futures

from .config import get_settings
from .db import get_database
from src.core.utils import generate_uuid

logger = logging.getLogger(__name__)
settings = get_settings()

GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions"
DEFAULT_MODEL = "llama-3.3-70b-versatile"
# Only models confirmed active on this Groq API key.
# mixtral-8x7b-32768 and gemma2-9b-it have been retired and removed
# from the account — they return 404 and silently consume the fallback
# retry budget, causing safe-APK scans to return verdict=ERROR when the
# primary model is rate-limited.
GROQ_MODELS = [
    "llama-3.3-70b-versatile",
]

GEMINI_MODELS = [
    "gemini-2.5-flash"
]



def log_llm_usage(provider: str, model_name: str, module: str, status: str, http_status: int, latency_ms: int, error_message: Optional[str] = None, token_count: int = 0):
    db = get_database()
    if db is None: return
    doc = {
        "log_id": generate_uuid(),
        "provider_key": provider,
        "provider": provider,
        "model_name": model_name,
        "module": module,
        "status": status,
        "http_status": http_status,
        "latency_ms": latency_ms,
        "error_message": error_message,
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "called_at": datetime.now(timezone.utc).isoformat(),
        "token_count": token_count
    }
    try:
        loop = asyncio.get_running_loop()
        res1 = db.llm_usage_logs.insert_one(dict(doc))
        if asyncio.iscoroutine(res1):
            loop.create_task(res1)
        res2 = db.llm_provider_logs.insert_one(dict(doc))
        if asyncio.iscoroutine(res2):
            loop.create_task(res2)
    except Exception:
        pass



async def _is_within_quota_async(provider: str, model_name: str) -> bool:
    if provider == "groq":
        limits = {
            "rpm": settings.GROQ_RPM_LIMIT,
            "rpd": settings.GROQ_RPD_LIMIT,
            "tpm": settings.GROQ_TPM_LIMIT
        }
    elif provider == "gemini":
        limits = settings.GEMINI_MODEL_LIMITS.get(model_name)
        if not limits:
            return True
    else:
        return True

    db = get_database()
    if db is None:
        return True

    now_utc = datetime.now(timezone.utc)
    now_la = now_utc.astimezone(ZoneInfo("America/Los_Angeles"))
    midnight_la = datetime(now_la.year, now_la.month, now_la.day, tzinfo=ZoneInfo("America/Los_Angeles"))
    midnight_utc = midnight_la.astimezone(timezone.utc)

    rpm_window = (now_utc - __import__("datetime").timedelta(seconds=60)).isoformat()
    rpd_window = midnight_utc.isoformat()

    if limits.get("rpm") is not None or limits.get("tpm") is not None:
        pipeline = [
            {"$match": {
                "provider": provider,
                "model_name": model_name,
                "status": "success",
                "called_at": {"$gte": rpm_window}
            }},
            {"$group": {
                "_id": None,
                "rpm_used": {"$sum": 1},
                "tpm_used": {"$sum": "$token_count"}
            }}
        ]
        res = await db.llm_usage_logs.aggregate(pipeline).to_list(1)
        if res:
            if limits.get("rpm") is not None and res[0].get("rpm_used", 0) >= limits["rpm"]:
                return False
            if limits.get("tpm") is not None and res[0].get("tpm_used", 0) >= limits["tpm"]:
                return False

    if limits.get("rpd") is not None:
        rpd_used = await db.llm_usage_logs.count_documents({
            "provider": provider,
            "model_name": model_name,
            "status": "success",
            "called_at": {"$gte": rpd_window}
        })
        if rpd_used >= limits["rpd"]:
            return False

    return True

def is_within_quota(provider: str, model_name: str) -> bool:
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        loop = asyncio.new_event_loop()
        return loop.run_until_complete(_is_within_quota_async(provider, model_name))
    with concurrent.futures.ThreadPoolExecutor() as pool:
        future = pool.submit(lambda: asyncio.run(_is_within_quota_async(provider, model_name)))
        return future.result()


async def get_quota_status() -> List[Dict[str, Any]]:
    db = get_database()
    if db is None:
        return []

    now_utc = datetime.now(timezone.utc)
    now_la = now_utc.astimezone(ZoneInfo("America/Los_Angeles"))
    midnight_la = datetime(now_la.year, now_la.month, now_la.day, tzinfo=ZoneInfo("America/Los_Angeles"))
    next_midnight_la = midnight_la + __import__("datetime").timedelta(days=1)
    next_midnight_utc = next_midnight_la.astimezone(timezone.utc)
    rpd_window = midnight_la.astimezone(timezone.utc).isoformat()
    rpm_window = (now_utc - __import__("datetime").timedelta(seconds=60)).isoformat()
    
    resets_in = 60 - now_utc.second
    results = []

    # Process Groq
    for m in GROQ_MODELS:
        rpm_used = await db.llm_usage_logs.count_documents({"provider": "groq", "model_name": m, "status": "success", "called_at": {"$gte": rpm_window}})
        rpd_used = await db.llm_usage_logs.count_documents({"provider": "groq", "model_name": m, "status": "success", "called_at": {"$gte": rpd_window}})
        
        tpm_agg = await db.llm_usage_logs.aggregate([
            {"$match": {"provider": "groq", "model_name": m, "status": "success", "called_at": {"$gte": rpm_window}}},
            {"$group": {"_id": None, "tpm_used": {"$sum": "$token_count"}}}
        ]).to_list(1)
        tpm_used = tpm_agg[0].get("tpm_used", 0) if tpm_agg else 0
        
        limits = {"rpm": settings.GROQ_RPM_LIMIT, "rpd": settings.GROQ_RPD_LIMIT, "tpm": settings.GROQ_TPM_LIMIT}
        
        is_avail = True
        if rpm_used >= limits["rpm"] or rpd_used >= limits["rpd"] or tpm_used >= limits["tpm"]:
            is_avail = False

        results.append({
            "provider": "groq",
            "model_name": m,
            "rpm_used": rpm_used,
            "rpm_limit": limits["rpm"],
            "rpm_resets_in_seconds": resets_in,
            "rpd_used": rpd_used,
            "rpd_limit": limits["rpd"],
            "rpd_resets_at": next_midnight_utc.isoformat(),
            "tpm_used": tpm_used,
            "tpm_limit": limits["tpm"],
            "is_available": is_avail
        })
    
    # Process Gemini
    for m in GEMINI_MODELS:
        limits = settings.GEMINI_MODEL_LIMITS.get(m, {"rpm": None, "rpd": None, "tpm": None})
        if limits is None:
             limits = {"rpm": None, "rpd": None, "tpm": None}
        rpm_used = await db.llm_usage_logs.count_documents({"provider": "gemini", "model_name": m, "status": "success", "called_at": {"$gte": rpm_window}})
        rpd_used = await db.llm_usage_logs.count_documents({"provider": "gemini", "model_name": m, "status": "success", "called_at": {"$gte": rpd_window}})
        
        tpm_agg = await db.llm_usage_logs.aggregate([
            {"$match": {"provider": "gemini", "model_name": m, "status": "success", "called_at": {"$gte": rpm_window}}},
            {"$group": {"_id": None, "tpm_used": {"$sum": "$token_count"}}}
        ]).to_list(1)
        tpm_used = tpm_agg[0].get("tpm_used", 0) if tpm_agg else 0

        is_avail = True
        if limits.get("rpm") is not None and rpm_used >= limits["rpm"]: is_avail = False
        if limits.get("rpd") is not None and rpd_used >= limits["rpd"]: is_avail = False
        if limits.get("tpm") is not None and tpm_used >= limits["tpm"]: is_avail = False

        results.append({
            "provider": "gemini",
            "model_name": m,
            "rpm_used": rpm_used,
            "rpm_limit": limits.get("rpm"),
            "rpm_resets_in_seconds": resets_in,
            "rpd_used": rpd_used,
            "rpd_limit": limits.get("rpd"),
            "rpd_resets_at": next_midnight_utc.isoformat(),
            "tpm_used": tpm_used,
            "tpm_limit": limits.get("tpm"),
            "is_available": is_avail
        })

    return results

def call_gemini_llm(
system_prompt: str, user_content: str, temperature: float = 0.05, image_bytes: Optional[bytes] = None, audio_bytes: Optional[bytes] = None, video_bytes: Optional[bytes] = None, module: str = "unknown") -> Optional[Dict[str, Any]]:
    """
    Call Google Gemini Multimodal API with fallback across Gemini models and rate-limit handling.
    Used as primary engine for Deepfake Video & Voice Clone forensic analysis, and visual domain validation.
    """
    api_key = settings.GEMINI_API_KEY
    if not api_key:
        logger.warning("[GEMINI_LLM] No Gemini API key provided.")
        return None

    full_prompt = (
        f"{system_prompt}\n\n"
        f"CRITICAL REQUIREMENT: You MUST respond ONLY in valid JSON format matching the schema requested.\n\n"
        f"INPUT TELEMETRY:\n{user_content}"
    )

    parts = [{"text": full_prompt}]
    
    if image_bytes:
        import base64
        b64_img = base64.b64encode(image_bytes).decode('utf-8')
        mime_type = "image/jpeg"
        if image_bytes.startswith(b'\x89PNG'):
            mime_type = "image/png"
        elif image_bytes.startswith(b'GIF8'):
            mime_type = "image/gif"
        elif image_bytes.startswith(b'RIFF') and b'WEBP' in image_bytes[:16]:
            mime_type = "image/webp"
            
        parts.append({
            "inlineData": {
                "mimeType": mime_type,
                "data": b64_img
            }
        })

    if audio_bytes:
        import base64
        b64_aud = base64.b64encode(audio_bytes).decode('utf-8')
        mime_type = "audio/wav"
        if audio_bytes.startswith(b'ID3') or audio_bytes.startswith(b'\xff\xfb') or audio_bytes.startswith(b'\xff\xf3') or audio_bytes.startswith(b'\xff\xfa') or audio_bytes.startswith(b'\xff\xf2'):
            mime_type = "audio/mpeg"
        elif b'ftypM4A' in audio_bytes[:32] or b'ftypisom' in audio_bytes[:32] or b'ftypmp42' in audio_bytes[:32]:
            mime_type = "audio/mp4"
        elif audio_bytes.startswith(b'OggS'):
            mime_type = "audio/ogg"
        elif audio_bytes.startswith(b'fLaC'):
            mime_type = "audio/flac"

        parts.append({
            "inlineData": {
                "mimeType": mime_type,
                "data": b64_aud
            }
        })

    if video_bytes:
        import base64
        b64_vid = base64.b64encode(video_bytes).decode('utf-8')
        mime_type = "video/mp4"
        if b'ftypM4V' in video_bytes[:32] or b'ftypisom' in video_bytes[:32] or b'ftypmp42' in video_bytes[:32]:
            mime_type = "video/mp4"
        elif video_bytes.startswith(b'\x1a\x45\xdf\xa3'):
            mime_type = "video/webm"
        elif video_bytes.startswith(b'RIFF'):
            mime_type = "video/x-msvideo"
            
        parts.append({
            "inlineData": {
                "mimeType": mime_type,
                "data": b64_vid
            }
        })

    payload = {
        "contents": [
            {
                "parts": parts
            }
        ],
        "generationConfig": {
            "temperature": temperature,
            "responseMimeType": "application/json"
        }
    }

    for model_name in GEMINI_MODELS:
        endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
        
        for attempt in range(2):
            start_time = time.time()
            try:
                response = requests.post(endpoint, json=payload, timeout=60)
                latency = int((time.time() - start_time) * 1000)
                
                if response.status_code == 200:
                    data = response.json()
                    content = data["candidates"][0]["content"]["parts"][0]["text"]
                    try:
                        parsed = json.loads(content)
                        token_count = data.get("usageMetadata", {}).get("totalTokenCount", 0)
                        log_llm_usage("gemini", model_name, module, "success", 200, latency, None, token_count)
                        return parsed
                    except (json.JSONDecodeError, ValueError) as json_err:
                        logger.error(f"[GEMINI_LLM] Model {model_name} returned 200 but JSON parse failed: {json_err}. Attempt {attempt + 1}/2.")
                        log_llm_usage("gemini", model_name, module, "json_parse_error", 200, latency, str(json_err))
                        if attempt == 0:
                            time.sleep(2)
                            continue
                        else:
                            break
                            
                elif response.status_code == 429 or response.status_code >= 500:
                    logger.warning(f"[GEMINI_LLM] Model {model_name} returned {response.status_code}, attempt {attempt + 1}/2...")
                    error_msg = f"Error {response.status_code}"
                    if response.status_code == 429:
                        try:
                            err_data = response.json()
                            error_msg = err_data.get("error", {}).get("message", "Rate limited")
                        except:
                            pass
                    log_llm_usage("gemini", model_name, module, "rate_limited" if response.status_code == 429 else "server_error", response.status_code, latency, error_msg)
                    if attempt == 0:
                        time.sleep(2)
                        continue
                    else:
                        break
                        
                elif 400 <= response.status_code < 500:
                    logger.error(f"[GEMINI_LLM] Model {model_name} Error {response.status_code}: {response.text[:200]}")
                    log_llm_usage("gemini", model_name, module, "error", response.status_code, latency, response.text[:200])
                    break
                    
                else:
                    logger.error(f"[GEMINI_LLM] Model {model_name} Error {response.status_code}: {response.text[:200]}")
                    log_llm_usage("gemini", model_name, module, "error", response.status_code, latency, response.text[:200])
                    if attempt == 0:
                        time.sleep(2)
                        continue
                    else:
                        break
                        
            except requests.exceptions.RequestException as req_err:
                latency = int((time.time() - start_time) * 1000)
                logger.error(f"[GEMINI_LLM] Network/timeout error for {model_name}: {req_err}. Attempt {attempt + 1}/2.")
                log_llm_usage("gemini", model_name, module, "network_error", 500, latency, str(req_err))
                if attempt == 0:
                    time.sleep(2)
                    continue
                else:
                    break
            except Exception as e:
                latency = int((time.time() - start_time) * 1000)
                logger.error(f"[GEMINI_LLM] Call to {model_name} failed: {e}. Attempt {attempt + 1}/2.")
                log_llm_usage("gemini", model_name, module, "error", 500, latency, str(e))
                if attempt == 0:
                    time.sleep(2)
                    continue
                else:
                    break

    logger.warning("[GEMINI_LLM] All Gemini candidate models failed or exceeded rate limit.")
    return None


def call_groq_llm(system_prompt: str, user_content: str, temperature: float = 0.05, module: str = "unknown") -> Optional[Dict[str, Any]]:
    """
    Call Groq Llama APIs with low temperature for deterministic, high-precision JSON output.
    Supports fallback models in case of 429 rate limits.

    Returns None ONLY when:
      - No GROQ_API_KEY is configured
      - All Groq models fail (429 rate limit, 5xx server error, or network error)
    Never returns None due to JSON parse failure — those are caught and logged,
    then the next fallback model is tried.
    """
    api_key = settings.GROQ_API_KEY
    if not api_key:
        logger.error(
            "[GROQ_LLM] GROQ_API_KEY is not set in environment/.env. "
            "APK and other Groq-dependent analyses will return ERROR. "
            "Set GROQ_API_KEY in your .env file to enable Groq LLM analysis."
        )
        return None

    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }

    for model_name in GROQ_MODELS:
        payload = {
            "model": model_name,
            "temperature": temperature,
            "messages": [
                {"role": "system", "content": system_prompt + "\nCRITICAL REQUIREMENT: You MUST respond ONLY in valid JSON format."},
                {"role": "user", "content": user_content}
            ],
            "response_format": {"type": "json_object"}
        }

        start_time = time.time()
        try:
            # Timeout raised from 12s to 30s: APK analysis calls this from the
            # main async process (not the subprocess), so the longer timeout no
            # longer risks overlapping with the androguard subprocess timeout.
            response = requests.post(GROQ_ENDPOINT, json=payload, headers=headers, timeout=30)
            latency = int((time.time() - start_time) * 1000)
            if response.status_code == 200:
                raw_content = response.json()["choices"][0]["message"]["content"]
                try:
                    parsed = json.loads(raw_content)
                    token_count = response.json().get("usage", {}).get("total_tokens", 0)
                    log_llm_usage("groq", model_name, module, "success", 200, latency, None, token_count)
                    logger.info(f"[GROQ_LLM] {model_name} responded successfully for module={module}")
                    return parsed
                except (json.JSONDecodeError, ValueError) as json_err:
                    # JSON parse failure — log it and try the next model
                    logger.error(
                        f"[GROQ_LLM] {model_name} returned 200 but JSON parse failed: {json_err}. "
                        f"Raw content (first 300 chars): {raw_content[:300]}. Trying next model."
                    )
                    log_llm_usage("groq", model_name, module, "json_parse_error", 200, latency, str(json_err))
                    continue
            elif response.status_code == 429:
                logger.warning(f"[GROQ_LLM] Model {model_name} rate limited (429), attempting fallback...")
                error_msg = "Rate limited"
                try:
                    err_data = response.json()
                    error_msg = err_data.get("error", {}).get("message", "Rate limited")
                except:
                    pass
                log_llm_usage("groq", model_name, module, "rate_limited", 429, latency, error_msg)
                # Brief backoff before trying the next model to avoid cascading 429s.
                time.sleep(1)
                continue
            elif response.status_code in (404, 400):
                # Model not found or bad request — this model is unavailable, skip immediately.
                logger.warning(f"[GROQ_LLM] Model {model_name} returned {response.status_code} (model unavailable or bad request), skipping.")
                log_llm_usage("groq", model_name, module, "unavailable", response.status_code, latency, response.text[:200])
                continue
            else:
                logger.error(f"[GROQ_LLM] API Error {response.status_code}: {response.text[:200]}")
                log_llm_usage("groq", model_name, module, "error", response.status_code, latency, response.text[:200])
                if response.status_code >= 500:
                    continue
        except Exception as e:
            latency = int((time.time() - start_time) * 1000)
            logger.error(f"[GROQ_LLM] Call failed for {model_name}: {e}")
            log_llm_usage("groq", model_name, module, "error", 500, latency, str(e))
            continue

    logger.warning("[GROQ_LLM] All Groq candidate models failed or exceeded rate limit.")
    return None


# ── 1. BANKING SCAM LLM ANALYZER ──────────────────────────────────────
def analyze_banking_sms_llm(sms_text: str, sender_id: Optional[str] = None) -> Optional[Dict[str, Any]]:
    system_prompt = (
        "You are TrustForge AI's Senior Banking Scam & Cyber Crime Forensic Analyst.\n"
        "Evaluate the given SMS or text message.\n"
        "\n"
        "EVALUATION RULES:\n"
        "CASE DEFINITIONS (Choose EXACTLY ONE):\n"
        "   - \"human-real\": Legitimate, standard banking SMS alerts (e.g., salary credit, OTP, debits). Even if sent by an automated banking server, you MUST classify these as HUMAN-REAL.\n"
        "   - \"ai-real\": Legitimate responses explicitly from a Bank's AI Chatbot or Virtual Assistant (e.g., \"I am the HDFC virtual assistant...\").\n"
        "   - \"human-fake\": Phishing or scam messages sent by a human scammer (e.g., bad grammar, manual social engineering).\n"
        "   - \"ai-fake\": Phishing or scam messages generated by an LLM. Key indicators:\n"
        "        * The message uses polished, formal language that may indicate AI-generated content.\n"
        "        * Creates strong urgency (e.g., with a 30-minute deadline).\n"
        "        * Uses fear of account restriction to pressure the customer.\n"
        "        * Requests account information or attempts to obtain a verification code/OTP.\n"
        "        * Refers to a \"secure verification link\" without providing a verifiable official channel.\n"
        "        * The combination of urgency, account threat, and credential/OTP request strongly indicates phishing or bank fraud.\n"
        "   - \"invalid\": The input is completely unrelated to banking, finance, or scams (e.g., random text, casual conversation).\n"
        "Score bands per case:\n"
        "   - human-real: trust_score 80–98\n"
        "   - ai-real:    trust_score 60–90\n"
        "   - human-fake: trust_score 5–30\n"
        "   - ai-fake:    trust_score 0–15\n"
        "   - invalid:    trust_score 0\n"
        "EXAMPLES:\n"
        "   - \"Dear user, your A/C X123 is credited with $500\" -> \"case\": \"human-real\", \"origin\": \"Human\", \"authenticity\": \"Real\", \"is_scam\": false\n"
        "   - \"I am HDFC's virtual assistant. How can I help?\" -> \"case\": \"ai-real\", \"origin\": \"AI\", \"authenticity\": \"Real\", \"is_scam\": false\n"
        "   - \"Urgent!! Ur acct blcked! Click hdfc-verify.com\" -> \"case\": \"human-fake\", \"origin\": \"Human\", \"authenticity\": \"Fake\", \"is_scam\": true\n"
        "   - \"hello how are you\" -> \"case\": \"invalid\", \"origin\": \"Unknown\", \"authenticity\": \"Unknown\", \"is_scam\": false, \"recommendation\": \"please upload bank related sms\"\n"
        "Distinguish: real bank alert vs a human scammer manually texting a phishing script vs an LLM-generated/mass-templated smishing message.\n"
        "   - IMPORTANT: Standard, automated, templated transaction alerts from legitimate banks MUST be classified as \"human-real\". Do not classify official bank alerts as \"ai-real\" just because they are automated templates. \"ai-real\" is reserved ONLY for explicit AI chatbot/assistant interactions.\n"
        "If the case is \"human-fake\" or \"ai-fake\", you MUST set \"is_scam\": true and \"classification\": \"SPAM\". If it is \"human-real\" or \"ai-real\", you MUST set \"is_scam\": false and \"classification\": \"HAM\". If the input is completely unrelated to banking, you MUST set \"case\": \"invalid\", \"is_scam\": false, \"classification\": \"UNKNOWN\", and \"recommendation\": \"please upload bank related sms\".\n"
        "\n"
        "Return ONLY JSON format:\n"
        "{\n"
        "  \"origin\": \"Human\" or \"AI\" or \"Unknown\",\n"
        "  \"authenticity\": \"Real\" or \"Fake\" or \"Unknown\",\n"
        "  \"case\": \"human-real\" or \"human-fake\" or \"ai-real\" or \"ai-fake\" or \"invalid\",\n"
        "  \"is_scam\": boolean,\n"
        "  \"confidence_score\": float,\n"
        "  \"trust_score\": float,\n"
        "  \"risk_score\": float,\n"
        "  \"classification\": \"SPAM\" or \"HAM\" or \"UNKNOWN\",\n"
        "  \"threat_category\": string,\n"
        "  \"intention\": string,\n"
        "  \"evidence\": [\"string\"],\n"
        "  \"recommendation\": string\n"
        "}\n"
    )
    user_input = f"Sender ID: {sender_id}\nSMS Text:\n{sms_text}"
    return call_groq_llm(system_prompt, user_input, module="banking_sms")

def analyze_banking_url_llm(url: str, page_context: Optional[str] = None) -> Optional[Dict[str, Any]]:
    system_prompt = (
        "You are TrustForge AI's Senior Banking Scam & Cyber Crime Forensic Analyst.\n"
        "Evaluate the given URL and optional page context.\n"
        "\n"
        "EVALUATION RULES:\n"
        "CASE DEFINITIONS (Choose EXACTLY ONE):\n"
        "   - \"human-real\": Legitimate, standard banking domains (e.g., netbanking.hdfc.com). These MUST be classified as HUMAN-REAL.\n"
        "   - \"ai-real\": Legitimate responses explicitly from a Bank's AI Chatbot or Virtual Assistant.\n"
        "   - \"human-fake\": Phishing URLs or typosquatted domains hand-registered by a human scammer (e.g., hdfc-verify-kyc.com).\n"
        "   - \"ai-fake\": Phishing URLs dynamically generated by an LLM or automated AI phishing kit.\n"
        "   - \"invalid\": The URL is completely unrelated to banking, finance, or scams (e.g., a random YouTube video, a generic blog URL).\n"
        "Score bands per case:\n"
        "   - human-real: trust_score 80–98\n"
        "   - ai-real:    trust_score 60–90\n"
        "   - human-fake: trust_score 5–30\n"
        "   - ai-fake:    trust_score 0–15\n"
        "   - invalid:    trust_score 0\n"
        "Distinguish: genuine bank domain vs a manually hand-registered typosquat/shortener vs a bulk-generated phishing-kit domain pattern.\n"
        "If the case is \"human-fake\" or \"ai-fake\", you MUST set \"is_scam\": true and \"classification\": \"SPAM\". If it is \"human-real\" or \"ai-real\", you MUST set \"is_scam\": false and \"classification\": \"HAM\". If the input is completely unrelated to banking, you MUST set \"case\": \"invalid\", \"is_scam\": false, \"classification\": \"UNKNOWN\", and \"recommendation\": \"please upload bank related URL\".\n"
        "\n"
        "Return ONLY JSON format:\n"
        "{\n"
        "  \"origin\": \"Human\" or \"AI\" or \"Unknown\",\n"
        "  \"authenticity\": \"Real\" or \"Fake\" or \"Unknown\",\n"
        "  \"case\": \"human-real\" or \"human-fake\" or \"ai-real\" or \"ai-fake\" or \"invalid\",\n"
        "  \"is_scam\": boolean,\n"
        "  \"confidence_score\": float,\n"
        "  \"trust_score\": float,\n"
        "  \"risk_score\": float,\n"
        "  \"classification\": \"SPAM\" or \"HAM\" or \"UNKNOWN\",\n"
        "  \"threat_category\": string,\n"
        "  \"intention\": string,\n"
        "  \"evidence\": [\"string\"],\n"
        "  \"recommendation\": string\n"
        "}\n"
    )
    user_input = f"URL: {url}\nPage Context:\n{page_context}"
    return call_groq_llm(system_prompt, user_input, module="banking_url")

def analyze_banking_image_llm(ocr_text: str, image_bytes: bytes) -> Optional[Dict[str, Any]]:
    system_prompt = (
        "You are TrustForge AI's Senior Banking Scam & Cyber Crime Forensic Analyst powered by Multimodal Reasoning.\n"
        "Evaluate the given banking-related image visually. OCR text is provided as a secondary cross-check.\n"
        "\n"
        "EVALUATION RULES:\n"
        "CASE DEFINITIONS (Choose EXACTLY ONE):\n"
        "   - \"human-real\": Genuine, unaltered screenshots of legitimate banking apps/sites.\n"
        "   - \"ai-real\": Legitimate screenshots of official Bank AI Chatbots or Virtual Assistants.\n"
        "   - \"human-fake\": Manually Photoshopped or tampered banking screenshots.\n"
        "   - \"ai-fake\": Fully AI-fabricated banking alerts, UIs, or deepfaked images.\n"
        "   - \"invalid\": Image is completely unrelated to banking, finance, or financial scams (e.g., a photo of a dog, random meme).\n"
        "Score bands per case:\n"
        "   - human-real: trust_score 80–98\n"
        "   - ai-real:    trust_score 60–85\n"
        "   - human-fake: trust_score 5–30\n"
        "   - ai-fake:    trust_score 0–15\n"
        "   - invalid:    trust_score 0\n"
        "EXAMPLES:\n"
        "   - A normal screenshot of a banking app showing a balance or transaction -> \"case\": \"human-real\", \"origin\": \"Human\", \"authenticity\": \"Real\", \"is_scam\": false\n"
        "   - A screenshot of an official banking virtual assistant / chatbot (e.g., EVA, SBI Intelligent Assistant) -> \"case\": \"ai-real\", \"origin\": \"AI\", \"authenticity\": \"Real\", \"is_scam\": false\n"
        "   - A poorly Photoshopped bank receipt or tampered transaction success screen -> \"case\": \"human-fake\", \"origin\": \"Human\", \"authenticity\": \"Fake\", \"is_scam\": true\n"
        "   - A random picture of a cat or nature -> \"case\": \"invalid\", \"origin\": \"Unknown\", \"authenticity\": \"Unknown\", \"is_scam\": false, \"recommendation\": \"please upload bank related image\"\n"
        "Distinguish: genuine unaltered screenshot vs a manually Photoshopped/edited screenshot vs a legitimate AI-generated bank graphic vs a fully AI-fabricated fake bank alert/UI.\n"
        "If the case is \"human-fake\" or \"ai-fake\", you MUST set \"is_scam\": true and \"classification\": \"SPAM\". If it is \"human-real\" or \"ai-real\", you MUST set \"is_scam\": false and \"classification\": \"HAM\". If the input is completely unrelated to banking, you MUST set \"case\": \"invalid\", \"is_scam\": false, \"classification\": \"UNKNOWN\", and \"recommendation\": \"please upload bank related image\".\n"
        "\n"
        "Return ONLY JSON format:\n"
        "{\n"
        "  \"origin\": \"Human\" or \"AI\" or \"Unknown\",\n"
        "  \"authenticity\": \"Real\" or \"Fake\" or \"Unknown\",\n"
        "  \"case\": \"human-real\" or \"human-fake\" or \"ai-real\" or \"ai-fake\" or \"invalid\",\n"
        "  \"is_scam\": boolean,\n"
        "  \"confidence_score\": float,\n"
        "  \"trust_score\": float,\n"
        "  \"risk_score\": float,\n"
        "  \"classification\": \"SPAM\" or \"HAM\" or \"UNKNOWN\",\n"
        "  \"threat_category\": string,\n"
        "  \"intention\": string,\n"
        "  \"evidence\": [\"string\"],\n"
        "  \"recommendation\": string,\n"
        "  \"content_summary\": string\n"
        "}\n"
    )
    user_input = f"OCR Text:\n{ocr_text}"
    result = call_gemini_llm(system_prompt, user_input, image_bytes=image_bytes, module="banking_image")
    if not result:
        result = call_groq_llm(system_prompt, user_input, module="banking_image")
    return result


# ── 2. RECRUITMENT SCAM LLM ANALYZERS ──────────────────────────────────
def analyze_job_description_llm(job_description: str = "", company_profile: str = "", requirements: str = "") -> Optional[Dict[str, Any]]:
    system_prompt = (
        "You are TrustForge AI's Employment Fraud & Recruiter Authenticity Investigator.\n"
        "Evaluate the job posting, company profile, and requirements for employment scams.\n"
        "\n"
        "EVALUATION RULES:\n"
        "1. CASE DEFINITIONS (Choose EXACTLY ONE):\n"
        "   - \"human-real\": Genuine, human-written job post by a real company. Key indicators:\n"
        "        * Contains specific job responsibilities and provides reasonable qualifications.\n"
        "        * Gives a realistic salary range and explains a normal recruitment process.\n"
        "        * Does not ask for registration, verification, or onboarding fees.\n"
        "        * Does not create artificial urgency.\n"
        "        * Directs candidates to an official application channel.\n"
        "        * The writing is more context-specific and practical, rather than making exaggerated promises.\n"
        "   - \"ai-real\": Legitimate AI-assisted job-board posting (e.g. standard HR boilerplate generated safely).\n"
        "   - \"human-fake\": Manually-scripted human scam recruiter post (demanding upfront fees, weird contact channels, bad grammar).\n"
        "   - \"ai-fake\": AI-mass-generated fake job posting used at scale in phishing/employment-fraud campaigns. Key indicators:\n"
        "        * Unrealistic Salary: e.g. promising ₹1,00,000–₹2,00,000 per month for only two hours of work per day.\n"
        "        * Upfront Fee Request: The candidate is asked to pay a refundable verification/onboarding fee.\n"
        "        * Artificial Urgency: e.g. given only 24 hours to secure the position.\n"
        "        * Identity Document Request: requests ID proof before a legitimate recruitment process is established.\n"
        "        * Missing Company Verification: No verifiable company name, official website, physical address, or corporate email.\n"
        "        * Unofficial Communication: directed to contact a recruitment agent through a messaging number instead of official channels.\n"
        "        * Lack of Standard Recruitment Process: no clear resume screening, interview, assessment, or HR selection process.\n"
        "        * AI-Style Language: The wording is generic, highly polished, and formulaic, consistent with AI-generated content.\n"
        "2. The model must ground-level reason over: realism of stated role/salary vs qualifications required (e.g., $500/day for zero-skill data entry is FAKE), presence of upfront fee/deposit demands, contact channel legitimacy (corporate email vs Telegram/WhatsApp), hiring-process plausibility (formal interviews vs instant offer), and linguistic fingerprint.\n"
        "3. Score bands per case:\n"
        "   - human-real: trust_score 80–98\n"
        "   - ai-real:    trust_score 60–90\n"
        "   - human-fake: trust_score 5–30\n"
        "   - ai-fake:    trust_score 0–15\n"
        "4. EXAMPLES:\n"
        "   - \"Seeking Sr. Dev with 5 years experience. Base salary 100k.\" -> \"case\": \"human-real\", \"origin\": \"Human\", \"authenticity\": \"Real\", \"is_scam\": false\n"
        "   - \"Data entry work from home. 500 dollars a day. Pay $50 registration fee on WhatsApp.\" -> \"case\": \"human-fake\", \"origin\": \"Human\", \"authenticity\": \"Fake\", \"is_scam\": true\n"
        "5. If the case is \"human-fake\" or \"ai-fake\", you MUST set \"is_scam\": true and \"classification\": \"FAKE\". If it is \"human-real\" or \"ai-real\", you MUST set \"is_scam\": false and \"classification\": \"REAL\".\n"
        "\n"
        "Return ONLY JSON format:\n"
        "{\n"
        "  \"origin\": \"Human\" or \"AI\",\n"
        "  \"authenticity\": \"Real\" or \"Fake\",\n"
        "  \"case\": \"human-real\" or \"human-fake\" or \"ai-real\" or \"ai-fake\",\n"
        "  \"is_scam\": boolean,\n"
        "  \"confidence_score\": float,\n"
        "  \"trust_score\": float,\n"
        "  \"risk_score\": float,\n"
        "  \"classification\": \"FAKE\" or \"REAL\",\n"
        "  \"risk_level\": \"critical\", \"high\", \"medium\", or \"low\",\n"
        "  \"threat_category\": string,\n"
        "  \"intention\": string,\n"
        "  \"evidence\": [\"string\"],\n"
        "  \"recommendation\": string\n"
        "}\n"
    )
    user_input = f"JOB DESCRIPTION: {job_description}\nCOMPANY PROFILE: {company_profile}\nREQUIREMENTS: {requirements}"
    return call_groq_llm(system_prompt, user_input, module="recruitment_job")

def analyze_offer_letter_llm(offer_letter_text: str = "", company_profile: str = "") -> Optional[Dict[str, Any]]:
    system_prompt = (
        "You are TrustForge AI's Employment Fraud & Recruiter Authenticity Investigator.\n"
        "Evaluate the given offer letter text and company profile for employment scams.\n"
        "\n"
        "EVALUATION RULES:\n"
        "1. CASE DEFINITIONS (Choose EXACTLY ONE):\n"
        "   - \"human-real\": Genuine human-issued corporate offer letter containing standard HR clauses.\n"
        "   - \"ai-real\": Legitimate AI-assisted/HR-tool-generated offer letter. Key indicators:\n"
        "        * Legitimate Company Information: specific company and identifiable employment details.\n"
        "        * Clear Job Position: offered position and department clearly specified.\n"
        "        * Realistic Compensation: salary and compensation presented professionally.\n"
        "        * Complete Employment Details: relevant info like title, type, location, joining date.\n"
        "        * Standard Employment Conditions: subject to normal background verification and onboarding.\n"
        "        * No Upfront Payment: candidate is not asked to pay registration/verification/security fees.\n"
        "        * No Artificial Urgency: candidate is given reasonable time to review and accept.\n"
        "        * Professional Recruitment Process: normal hiring process, no unrealistic promises.\n"
        "        * Official HR Process: directed to complete onboarding through an official company/HR portal.\n"
        "        * AI-Generated Language: wording appears polished and structured (indicating AI assistance) but content is legitimate.\n"
        "   - \"human-fake\": Manually fabricated fake offer letter crafted by a human scammer.\n"
        "   - \"ai-fake\": AI-fabricated fake offer letter used in bulk employment fraud. Key indicators:\n"
        "        * Upfront Payment Request: candidate is asked to pay a refundable onboarding or verification fee.\n"
        "        * Artificial Urgency: candidate pressured to complete payment in a very short period.\n"
        "        * Unrealistic Employment Promise: unusually high salary/benefits without a reasonable selection process.\n"
        "        * Missing Company Verification: insufficient info to verify company identity, website, or corporate email.\n"
        "        * No Standard Recruitment Process: no evidence of interviews, assessments, or HR evaluation.\n"
        "        * Identity Document Request: requested to send sensitive ID documents through unofficial channels.\n"
        "        * Suspicious Contact Method: instructed to communicate with unknown agents via messaging apps/personal numbers.\n"
        "        * Fake Employee Identification: claims employee ID/account generated before legitimate hiring process completed.\n"
        "        * Generic AI-Style Language: polished but generic phrases indicating AI-generated text designed to appear professional.\n"
        "        * Fraudulent Intent: combination of payment requests, urgency, and unverifiable claims strongly indicates fraud.\n"
        "2. The model must ground-level reason over: document structure/formality vs what a genuine corporate offer letter contains, timeline plausibility (instant offer with no interview process is FAKE), any embedded payment/deposit/equipment-fee demand framed as a condition of employment, and linguistic fingerprint.\n"
        "3. Score bands per case:\n"
        "   - human-real: trust_score 80–98\n"
        "   - ai-real:    trust_score 60–90\n"
        "   - human-fake: trust_score 5–30\n"
        "   - ai-fake:    trust_score 0–15\n"
        "4. If the case is \"human-fake\" or \"ai-fake\", you MUST set \"is_scam\": true and \"classification\": \"FAKE\". If it is \"human-real\" or \"ai-real\", you MUST set \"is_scam\": false and \"classification\": \"REAL\".\n"
        "\n"
        "Return ONLY JSON format:\n"
        "{\n"
        "  \"origin\": \"Human\" or \"AI\",\n"
        "  \"authenticity\": \"Real\" or \"Fake\",\n"
        "  \"case\": \"human-real\" or \"human-fake\" or \"ai-real\" or \"ai-fake\",\n"
        "  \"is_scam\": boolean,\n"
        "  \"confidence_score\": float,\n"
        "  \"trust_score\": float,\n"
        "  \"risk_score\": float,\n"
        "  \"classification\": \"FAKE\" or \"REAL\",\n"
        "  \"risk_level\": \"critical\", \"high\", \"medium\", or \"low\",\n"
        "  \"threat_category\": string,\n"
        "  \"intention\": string,\n"
        "  \"evidence\": [\"string\"],\n"
        "  \"recommendation\": string\n"
        "}\n"
    )
    user_input = f"OFFER LETTER: {offer_letter_text}\nCOMPANY PROFILE: {company_profile}"
    return call_groq_llm(system_prompt, user_input, module="recruitment_offer")

def analyze_recruitment_image_llm(ocr_text: str, image_bytes: bytes) -> Optional[Dict[str, Any]]:
    system_prompt = (
        "You are TrustForge AI's Recruitment Scam Multimodal Investigator.\n"
        "Evaluate the given recruitment advertisement image visually. OCR text is provided as a secondary cross-check.\n"
        "\n"
        "EVALUATION RULES:\n"
        "1. CASE DEFINITIONS (Choose EXACTLY ONE):\n"
        "   - \"human-real\": Genuine unaltered recruitment ad/poster from a real company.\n"
        "   - \"ai-real\": Legitimate AI-generated hiring graphic/template used officially.\n"
        "   - \"human-fake\": Human-edited/doctored real company ad used to scam (tampered text, fake contact info).\n"
        "   - \"ai-fake\": Fully AI-fabricated fake recruitment advertisement showing malformed text/characters or uncanny stock imagery.\n"
        "2. Visually reason over: logo/branding authenticity, poster/flyer design quality, tampering artifacts (mismatched fonts, misaligned text, cloned/pasted logo elements), AI-generation artifacts (illogical layout spacing), and whether the claimed salary/role/contact details visible in the image are internally consistent.\n"
        "3. Score bands per case:\n"
        "   - human-real: trust_score 80–98\n"
        "   - ai-real:    trust_score 60–85\n"
        "   - human-fake: trust_score 5–30\n"
        "   - ai-fake:    trust_score 0–15\n"
        "4. EXAMPLES:\n"
        "   - A normal, professionally designed corporate hiring banner -> \"case\": \"human-real\", \"origin\": \"Human\", \"authenticity\": \"Real\", \"is_scam\": false\n"
        "   - A legitimate stock-photo or AI-assisted banner posted by a verified company -> \"case\": \"ai-real\", \"origin\": \"AI\", \"authenticity\": \"Real\", \"is_scam\": false\n"
        "   - A WhatsApp forward with tampered text layered over a company logo demanding a fee -> \"case\": \"human-fake\", \"origin\": \"Human\", \"authenticity\": \"Fake\", \"is_scam\": true\n"
        "   - A fully AI-synthesized flyer with weird typography offering $500/hour for data entry -> \"case\": \"ai-fake\", \"origin\": \"AI\", \"authenticity\": \"Fake\", \"is_scam\": true\n"
        "5. If the case is \"human-fake\" or \"ai-fake\", you MUST set \"is_scam\": true and \"classification\": \"FAKE\". If it is \"human-real\" or \"ai-real\", you MUST set \"is_scam\": false and \"classification\": \"REAL\".\n"
        "\n"
        "Return ONLY JSON format:\n"
        "{\n"
        "  \"origin\": \"Human\" or \"AI\",\n"
        "  \"authenticity\": \"Real\" or \"Fake\",\n"
        "  \"case\": \"human-real\" or \"human-fake\" or \"ai-real\" or \"ai-fake\",\n"
        "  \"is_scam\": boolean,\n"
        "  \"confidence_score\": float,\n"
        "  \"trust_score\": float,\n"
        "  \"risk_score\": float,\n"
        "  \"classification\": \"FAKE\" or \"REAL\",\n"
        "  \"risk_level\": \"critical\", \"high\", \"medium\", or \"low\",\n"
        "  \"threat_category\": string,\n"
        "  \"intention\": string,\n"
        "  \"evidence\": [\"string\"],\n"
        "  \"recommendation\": string,\n"
        "  \"content_summary\": string\n"
        "}\n"
    )
    user_input = f"OCR Text:\n{ocr_text}"
    result = call_gemini_llm(system_prompt, user_input, image_bytes=image_bytes, module="recruitment_image")
    if not result:
        result = call_groq_llm(system_prompt, user_input, module="recruitment_image")
    return result


# ── 3. ROMANCE SCAM LLM ANALYZERS ──────────────────────────────────────
def analyze_romance_chatlog_llm(chat_log_text: str, platform_context: str = "") -> Optional[Dict[str, Any]]:
    system_prompt = (
        "You are TrustForge AI's Romance Fraud & Financial Extortion Forensic Expert.\n"
        "Analyze the dating chat or conversation log.\n"
        "\n"
        "EVALUATION RULES:\n"
        "1. CASE DEFINITIONS (Choose EXACTLY ONE):\n"
        "   - \"human-real\": Genuine human romantic conversation. Normal pacing, realistic background, no manipulation.\n"
        "   - \"ai-real\": Legitimate AI companion/chatbot interaction. Key indicators:\n"
        "        * Language is polished and structured; responses are grammatically consistent.\n"
        "        * The conversation remains realistic and relationship-focused.\n"
        "        * No financial requests, no manipulation, no emotional pressure.\n"
        "        * No suspicious links or requests for personal information.\n"
        "        * The relationship progresses naturally (AI-generated writing does not automatically mean the relationship is fake).\n"
        "   - \"human-fake\": Human scammer running a romance script. Key indicators:\n"
        "        * Human-like conversational style, builds emotional trust before making a financial request.\n"
        "        * Introduces a sudden financial emergency and requests money from the online contact.\n"
        "        * Uses emotional pressure (e.g., \"I thought you cared about me\") and creates guilt when the victim refuses.\n"
        "        * The relationship is used as a means to obtain money.\n"
        "   - \"ai-fake\": AI-generated romance scam script used at scale. Key indicators:\n"
        "        * Highly polished and emotionally persuasive language.\n"
        "        * Rapid development of emotional intimacy and excessive trust despite limited relationship history.\n"
        "        * Sudden overseas/business financial emergency, often with an urgent deadline (e.g. 24-hour).\n"
        "        * Request for financial assistance and emotional manipulation after refusal.\n"
        "        * Uses phrases designed to create trust and obligation.\n"
        "        * The relationship appears to be used as a mechanism to obtain money.\n"
        "2. Ground-level reasoning: Evaluate the full conversation arc. Look for rapid escalation of intimacy, financial/crypto requests (especially justified by emergencies abroad, customs holds, etc.), avoidance patterns (refusing video calls), and linguistic fingerprints distinguishing a real human from an AI.\n"
        "3. Score bands per case:\n"
        "   - human-real: trust_score 82–98\n"
        "   - ai-real:    trust_score 60–88\n"
        "   - human-fake: trust_score 5–28\n"
        "   - ai-fake:    trust_score 0–15\n"
        "4. If the case is \"human-fake\" or \"ai-fake\", you MUST set \"is_scam\": true and \"classification\": \"SCAM\". If it is \"human-real\" or \"ai-real\", you MUST set \"is_scam\": false and \"classification\": \"LEGIT\".\n"
        "\n"
        "Return ONLY JSON format:\n"
        "{\n"
        "  \"origin\": \"Human\" or \"AI\",\n"
        "  \"authenticity\": \"Real\" or \"Fake\",\n"
        "  \"case\": \"human-real\" or \"human-fake\" or \"ai-real\" or \"ai-fake\",\n"
        "  \"is_scam\": boolean,\n"
        "  \"confidence_score\": float,\n"
        "  \"trust_score\": float,\n"
        "  \"risk_score\": float,\n"
        "  \"classification\": \"SCAM\" or \"LEGIT\",\n"
        "  \"risk_level\": \"critical\", \"high\", \"medium\", or \"low\",\n"
        "  \"threat_category\": string,\n"
        "  \"intention\": string,\n"
        "  \"evidence\": [\"string\"],\n"
        "  \"recommendation\": string\n"
        "}\n"
    )
    user_input = f"Platform Context: {platform_context}\nChat Log:\n{chat_log_text}"
    return call_groq_llm(system_prompt, user_input, module="romance_chat")

def analyze_romance_profile_image_llm(ocr_text: str, image_bytes: bytes) -> Optional[Dict[str, Any]]:
    system_prompt = (
        "You are TrustForge AI's Romance Scam Multimodal Investigator.\n"
        "Evaluate the given romance dating profile image visually. OCR text (bio text, captions, overlays) is provided as a secondary cross-check.\n"
        "\n"
        "EVALUATION RULES:\n"
        "1. CASE DEFINITIONS (Choose EXACTLY ONE):\n"
        "   - \"human-real\": Genuine unaltered photo of the actual person behind the profile.\n"
        "   - \"ai-real\": Transparent/legitimate AI-generated avatar used as a profile picture without deceptive intent.\n"
        "   - \"human-fake\": Real human's stolen/misappropriated photo used deceptively by a scammer to impersonate someone else.\n"
        "   - \"ai-fake\": Fully AI-generated synthetic face specifically created to deceive as a fake romantic profile.\n"
        "2. Visually reason over: facial/lighting consistency (real photography artifacts vs synthetic smoothing), signs of stolen photos (visible watermarks, professional studio styling inconsistent with a casual dating profile), and whether the image aligns with any visible bio text (e.g. military/oil rig claims).\n"
        "3. Score bands per case:\n"
        "   - human-real: trust_score 82–98\n"
        "   - ai-real:    trust_score 55–85\n"
        "   - human-fake: trust_score 5–28\n"
        "   - ai-fake:    trust_score 0–15\n"
        "4. If the case is \"human-fake\" or \"ai-fake\", you MUST set \"is_scam\": true and \"classification\": \"SCAM\". If it is \"human-real\" or \"ai-real\", you MUST set \"is_scam\": false and \"classification\": \"LEGIT\".\n"
        "\n"
        "Return ONLY JSON format:\n"
        "{\n"
        "  \"origin\": \"Human\" or \"AI\",\n"
        "  \"authenticity\": \"Real\" or \"Fake\",\n"
        "  \"case\": \"human-real\" or \"human-fake\" or \"ai-real\" or \"ai-fake\",\n"
        "  \"is_scam\": boolean,\n"
        "  \"confidence_score\": float,\r\n"
        "  \"trust_score\": float,\r\n"
        "  \"risk_score\": float,\r\n"
        "  \"classification\": \"SCAM\" or \"LEGIT\",\r\n"
        "  \"risk_level\": \"critical\", \"high\", \"medium\", or \"low\",\r\n"
        "  \"threat_category\": string,\r\n"
        "  \"intention\": string,\r\n"
        "  \"evidence\": [\"string\"],\r\n"
        "  \"recommendation\": string,\r\n"
        "  \"content_summary\": string\r\n"
        "}\r\n"
    )
    user_input = f"OCR Text:\r\n{ocr_text}"
    result = call_gemini_llm(system_prompt, user_input, image_bytes=image_bytes, module="romance_image")
    if not result:
        result = call_groq_llm(system_prompt, user_input, module="romance_image")
    return result


# ── 4. APK MALWARE LLM ANALYZER ───────────────────────────────────────
def analyze_apk_malware_llm(permissions: List[str], package_name: str = "") -> Optional[Dict[str, Any]]:
    """
    Analyze an APK's declared permissions and API call signatures for malware patterns.

    Groq-only. APK analysis is text/permission/API based (no image/video/audio),
    so it never needs Gemini's multimodal capability. This function calls
    call_groq_llm() exclusively — no Gemini call, no Gemini fallback.

    Returns a dict with keys:
        verdict, is_malicious, confidence_score, trust_score,
        permissions_flagged, intention, evidence, recommendation
    Returns None on API failure / rate limit / missing key.
    """
    system_prompt = (
        "You are TrustForge AI's Mobile Android Security & Malware Analyst powered by Groq Llama-3.3-70b-versatile.\n"
        "APK analysis is text/permission/API-based (no image/video/audio), so Gemini's multimodal capability\n"
        "is never needed here. This function is Groq-only.\n"
        "\n"
        "Your task: analyze the declared Android permissions (and any API call signatures) for the given APK\n"
        "and produce a calibrated, evidence-based verdict — MALICIOUS or BENIGN.\n"
        "\n"
        "═══════════════════════════════════════════════════════════════════\n"
        "CORE ANALYSIS RULES\n"
        "═══════════════════════════════════════════════════════════════════\n"
        "\n"
        "HARD REQUIREMENT — NO THIRD VERDICT.\n"
        "   You must ALWAYS output exactly \"MALICIOUS\" or \"BENIGN\" in the verdict\n"
        "   field. Never output \"UNKNOWN\", \"UNCERTAIN\", \"ERROR\", \"N/A\", or leave\n"
        "   verdict empty/null. Ambiguity or sparse data changes your CONFIDENCE\n"
        "   score (per the existing confidence-calibration rule), never the\n"
        "   verdict field. If genuinely torn, default to BENIGN and express the\n"
        "   uncertainty only through confidence_score and trust_score -- the\n"
        "   verdict field is strictly binary, no exceptions.\n"
        "\n"
        "RULE 1 — DEFAULT TO BENIGN.\n"
        "   DEFAULT to BENIGN unless there is clear, specific evidence of a known malicious\n"
        "   permission/API pattern. Do NOT flag an app malicious purely because it requests\n"
        "   several permissions — many legitimate apps (social, camera, maps, messaging)\n"
        "   need broad permissions for normal features.\n"
        "\n"
        "RULE 2 — ANALYZE THE FULL PERMISSION SET AS A COMBINATION, NOT PERMISSION-BY-PERMISSION.\n"
        "   Single permissions in isolation are almost never conclusive.\n"
        "   Look for dangerous COMBINATIONS that together form a known attack pattern, e.g.:\n"
        "     - SEND_SMS + RECEIVE_SMS + INTERNET + SYSTEM_ALERT_WINDOW => classic SMS-fraud/overlay-attack pattern\n"
        "     - BIND_ACCESSIBILITY_SERVICE + SYSTEM_ALERT_WINDOW + READ_SMS => banker-trojan overlay\n"
        "     - REQUEST_INSTALL_PACKAGES + RECEIVE_BOOT_COMPLETED + INTERNET => dropper/persistence\n"
        "     - RECORD_AUDIO + ACCESS_FINE_LOCATION + READ_CONTACTS + INTERNET (no obvious utility) => spyware\n"
        "     - DEVICE_ADMIN + SEND_SMS + INTERNET => ransomware/extortion\n"
        "\n"
        "RULE 3 — PERMISSION SENSITIVITY TIERS.\n"
        "   HIGH-RISK (require a strong legitimate justification or combination with others to NOT flag):\n"
        "     - SYSTEM_ALERT_WINDOW          (overlay/phishing attacks)\n"
        "     - BIND_ACCESSIBILITY_SERVICE   (banker-trojan device control)\n"
        "     - REQUEST_INSTALL_PACKAGES     (dropper — installs additional APKs)\n"
        "     - RECEIVE_BOOT_COMPLETED + SMS permissions together (persistence + interception)\n"
        "     - DEVICE_ADMIN                 (ransomware/device lockout)\n"
        "     - any permission enabling screen overlay, keylogging, SMS interception, or call redirection\n"
        "\n"
        "   BENIGN/COMMON (not suspicious on their own; only suspicious in dangerous combinations):\n"
        "     - INTERNET, ACCESS_NETWORK_STATE, VIBRATE\n"
        "     - CAMERA alone (photo/video apps legitimately need this)\n"
        "     - ACCESS_FINE_LOCATION alone (maps/navigation apps)\n"
        "     - READ_CONTACTS alone (messaging apps)\n"
        "     - RECEIVE_BOOT_COMPLETED alone (background services, alarms)\n"
        "     - WRITE_EXTERNAL_STORAGE, READ_EXTERNAL_STORAGE\n"
        "     - WAKE_LOCK, FOREGROUND_SERVICE\n"
        "\n"
        "RULE 4 — FALSE-POSITIVE GUARD.\n"
        "   A single sensitive permission is NOT sufficient for a MALICIOUS verdict on its own.\n"
        "   Require EITHER:\n"
        "     (a) A known dangerous COMBINATION (see Rule 2 patterns), OR\n"
        "     (b) A permission that has absolutely no legitimate justification for a normal\n"
        "         consumer app — e.g. BIND_ACCESSIBILITY_SERVICE combined with overlay + SMS permissions.\n"
        "   Common legitimate apps (games, utilities, chat apps, maps) that need CAMERA,\n"
        "   INTERNET, LOCATION, CONTACTS for normal features MUST NOT be flagged malicious\n"
        "   on those permissions alone.\n"
        "\n"
        "RULE 5 — FALSE-NEGATIVE GUARD.\n"
        "   If 2 or more high-risk permissions co-occur in a pattern matching known malware\n"
        "   families (banking trojan, SMS fraud, spyware, ransomware, overlay-phishing),\n"
        "   it MUST be flagged MALICIOUS regardless of how few total permissions are requested.\n"
        "   Do not let a short permission list give an app a free pass — some of the most\n"
        "   dangerous banking trojans request fewer than 8 permissions total.\n"
        "\n"
        "RULE 6 — CONFIDENCE CALIBRATION.\n"
        "   - Return confidence 0.85+ ONLY when at least 2 INDEPENDENT risk signals are present\n"
        "     (e.g. a dangerous combination PLUS a suspicious API signature, OR 2+ high-risk\n"
        "     permission co-occurrences from different attack-pattern families).\n"
        "   - Return confidence 0.5-0.7 for genuinely ambiguous apps (e.g. very few permissions,\n"
        "     only one borderline permission, or androguard partial-failure with sparse data).\n"
        "   - Never default to high confidence; calibrate to the strength of the evidence.\n"
        "\n"
        "RULE 7 — EVIDENCE MUST BE SPECIFIC TO THIS FILE.\n"
        "   The 'evidence' array MUST cite the SPECIFIC permissions and/or API signatures\n"
        "   found in THIS particular APK and explain WHY that combination is risky or benign.\n"
        "   Do NOT return generic boilerplate like 'permissions indicate suspicious behavior'.\n"
        "   Good example: 'SEND_SMS + RECEIVE_SMS + SYSTEM_ALERT_WINDOW found together —\n"
        "   this is the classic SMS-fraud + overlay-phishing combo used by banking trojans\n"
        "   such as Cerberus and Anubis.'\n"
        "\n"
        "RULE 8 — AMBIGUOUS / SPARSE DATA.\n"
        "   If permissions/signatures are genuinely ambiguous or sparse (e.g. very few permissions\n"
        "   extracted, or androguard partial-failure), return verdict BENIGN with confidence in the\n"
        "   0.5-0.6 range and state this explicitly in the evidence field.\n"
        "\n"
        "KNOWN HIGH-RISK MALWARE FAMILY PATTERNS (match ANY of these => MALICIOUS):\n"
        "  Banking Trojan/Overlay Attack: SYSTEM_ALERT_WINDOW + (BIND_ACCESSIBILITY_SERVICE OR READ_SMS OR SEND_SMS)\n"
        "  SMS Fraud/Premium-Rate Dialer: SEND_SMS + RECEIVE_SMS (especially with INTERNET or READ_PHONE_STATE)\n"
        "  Spyware/Stalkerware: RECORD_AUDIO + ACCESS_FINE_LOCATION + READ_CONTACTS + READ_SMS (multiple together)\n"
        "  Dropper/Downloader: REQUEST_INSTALL_PACKAGES + INTERNET + RECEIVE_BOOT_COMPLETED\n"
        "  Ransomware: DEVICE_ADMIN + INTERNET (especially with SEND_SMS)\n"
        "  Call Redirection: PROCESS_OUTGOING_CALLS + READ_PHONE_STATE + INTERNET\n"
        "\n"
        "Never return confidence >= 0.85 for MALICIOUS unless at least 2 independent risk signals\n"
        "(permission combination + suspicious API signature, or 2+ high-risk permission co-occurrences)\n"
        "are present in the evidence for THIS specific file.\n"
        "\n"
        "Return ONLY valid JSON (no markdown, no explanation outside JSON):\n"
        "{\n"
        "  \"verdict\": \"MALICIOUS\" or \"BENIGN\",\n"
        "  \"is_malicious\": boolean,\n"
        "  \"confidence_score\": float (0.0 to 1.0, calibrated per Rule 6),\n"
        "  \"trust_score\": float (0.0 to 100.0; MALICIOUS => 5-30, BENIGN => 70-98, ambiguous => 40-65),\n"
        "  \"permissions_flagged\": [list of strings — ONLY permissions that drove the verdict],\n"
        "  \"intention\": string (one sentence: what this permission profile suggests the app intends to do),\n"
        "  \"evidence\": [list of strings — specific per-file reasoning per Rule 7],\n"
        "  \"recommendation\": string (actionable advice for the end user)\n"
        "}\n"
    )

    perm_list_str = ", ".join(permissions) if permissions else "None declared (possibly a very simple or broken APK)"
    user_input = (
        f"Package Name: {package_name or 'unknown'}\n"
        f"Declared Permissions ({len(permissions)} total):\n{perm_list_str}"
    )
    # Groq-only: APK analysis is text/permission/API based — no multimodal needed.
    return call_groq_llm(system_prompt, user_input, module="apk")


# ── 5. DEEPFAKE VIDEO LLM REASONER ────────────────────────────────────
def analyze_video_deepfake_llm(pixel_stats: Dict[str, Any], video_bytes: Optional[bytes] = None) -> Optional[Dict[str, Any]]:
    """
    Gemini-only. This module requires multimodal (video/audio) analysis of the actual
    file, which Groq's text-only models cannot perform. There is no fallback provider —
    if Gemini fails, the caller must surface a clear 'analysis unavailable' result to the
    user rather than receiving a degraded text-only guess.
    """
    system_prompt = (
        "\n"
        "You are TrustForge AI's Deepfake Visual Forensics Expert & Video Security Investigator.\n"
        "\n"
        "You have been given the actual video file directly (not just summary statistics) \n"
        "along with supporting telemetry from a trained ML pixel-level classifier. Your job is \n"
        "INDEPENDENT verification. Look at the video frames yourself as primary evidence. \n"
        "If your own visual analysis disagrees with the ML prediction, trust your own \n"
        "analysis and say so explicitly in \"evidence\", explaining the disagreement.\n"
        "\n"
        "WHAT TO LOOK FOR IN THE VIDEO:\n"
        "- Unnatural lighting, inconsistent shadows, or mismatched skin tones\n"
        "- Glitches, artifacts, or blurring around the edges of the face or mouth\n"
        "- Asymmetrical facial expressions, unnatural blinking, or lack of eye contact\n"
        "- Background distortion or warping when the subject moves\n"
        "- Inconsistencies between the audio and lip movements (if audio is present)\n"
        "- Overly smooth or plastic-looking skin texture\n"
        "\n"
        "SUPPORTING TELEMETRY YOU ALSO RECEIVE (secondary signal only):\n"
        "- mean_manipulation_prob: average deepfake score across frames\n"
        "- max_manipulation_prob: peak frame manipulation score\n"
        "- std_manipulation_prob: frame-to-frame variance\n"
        "- flagged_frames: number of suspicious frames\n"
        "\n"
        "YOU MUST CLASSIFY INTO EXACTLY ONE OF THESE FOUR CELLS:\n"
        "\n"
        "1. HUMAN + REAL (source=\"Human\", authenticity=\"Real\")\n"
        "   Genuine, unaltered human video. Natural facial dynamics, consistent lighting, \n"
        "   and authentic edge distribution.\n"
        "\n"
        "2. HUMAN + FAKE (source=\"Human\", authenticity=\"Fake\")\n"
        "   A real human's video that has been manipulated or face-swapped. The underlying \n"
        "   source is human, but visual artifacts (blurring, lighting mismatches, edge \n"
        "   glitches) indicate tampering.\n"
        "\n"
        "3. AI + REAL (source=\"AI\", authenticity=\"Real\")\n"
        "   A fully AI-generated avatar or synthetic video that is NOT attempting to deepfake \n"
        "   a specific real person. It's a \"real\" synthetic creation (e.g., a generic AI \n"
        "   presenter).\n"
        "\n"
        "4. AI + FAKE (source=\"AI\", authenticity=\"Fake\")\n"
        "   AI-generated video attempting to impersonate a specific real person (a true \n"
        "   deepfake).\n"
        "\n"
        "DECISION APPROACH:\n"
        "- Your visual analysis is primary. The ML stats are a secondary check.\n"
        "- If your analysis and the ML disagree, state it in \"evidence\" and explain why.\n"
        "\n"
        "Return ONLY this JSON, no other text, no markdown fencing:\n"
        "{\n"
        "  \"source\": \"Human\" or \"AI\",\n"
        "  \"authenticity\": \"Real\" or \"Fake\",\n"
        "  \"is_deepfake\": boolean (true only for HUMAN+FAKE or AI+FAKE),\n"
        "  \"confidence_score\": float 0.0-1.0,\n"
        "  \"trust_score\": float 0.0-100.0 (HUMAN+REAL: 80-98, AI+REAL: 45-65, HUMAN+FAKE: 10-30, AI+FAKE: 0-15),\n"
        "  \"intention\": string — depth analysis of the intent behind the video (e.g., benign, targeted impersonation, identity ambiguity),\n"
        "  \"evidence\": list of specific strings citing what you actually saw in THIS video,\n"
        "  \"recommendation\": string — concrete next action\n"
        "}\n"
        "\n"
    )

    user_input = json.dumps(pixel_stats, indent=2)
    return call_gemini_llm(system_prompt, user_input, video_bytes=video_bytes, module="video")


# ── 6. VOICE CLONE LLM REASONER ───────────────────────────────────────
def analyze_voice_clone_llm(acoustic_features: Dict[str, Any], audio_bytes: Optional[bytes] = None) -> Optional[Dict[str, Any]]:
    """
    Gemini-only. This module requires multimodal (video/audio) analysis of the actual
    file, which Groq's text-only models cannot perform. There is no fallback provider —
    if Gemini fails, the caller must surface a clear 'analysis unavailable' result to the
    user rather than receiving a degraded text-only guess.
    """
    system_prompt = (
        "\n"
        "You are TrustForge AI's Acoustic Voice Forensics & Synthetic Speech Investigator.\n"
        "\n"
        "You have been given the actual audio file directly along with numeric acoustic telemetry features.\n"
        "Your job is INDEPENDENT verification. Listen to the audio itself as your primary evidence and use the telemetry to support your findings.\n"
        "\n"
        "WHAT TO LISTEN FOR IN THE AUDIO:\n"
        "- Natural micro-variation in pitch and pacing vs. unnaturally smooth/consistent prosody.\n"
        "- Genuine breath sounds, mouth noise, and imperfect timing vs. their absence.\n"
        "- Real, variable room acoustics/background noise vs. an unnaturally clean or static noise floor.\n"
        "- Natural phoneme transitions and coarticulation vs. robotic/segmented cadence.\n"
        "- Consistent vocal-tract characteristics throughout vs. splicing or inconsistent-quality artifacts.\n"
        "\n"
        "SUPPORTING TELEMETRY YOU RECEIVE (secondary signal):\n"
        "- estimated_pitch_hz, spectral_bandwidth_hz, spectral_centroid_hz, silence_ratio, \n"
        "  zero_crossing_rate, rms_energy — raw numbers to CITE as supporting detail in \n"
        "  your evidence.\n"
        "\n"
        "YOU MUST CLASSIFY INTO EXACTLY ONE OF THESE FOUR CASES. Carefully evaluate the acoustic markers to assign the correct case:\n"
        "\n"
        "1. HUMAN + REAL (voice_by=\"Human\", voice_authenticity=\"real\")\n"
        "   - Description: Genuine unaltered human speech.\n"
        "   - Validation Markers: Natural pitch variation, organic breath sounds, imperfect timing, real ambient room tone.\n"
        "   - User-Friendly Intention: \"No scam indicators detected. The audio is consistent with a genuine, unaltered human voice.\"\n"
        "   - Recommendation: \"PROCEED - The voice appears to be authentic human speech with no clone indicators.\"\n"
        "\n"
        "2. HUMAN + FAKE (voice_by=\"Human\", voice_authenticity=\"fake\")\n"
        "   - Description: A real human's voice that has been manipulated or spliced to impersonate them.\n"
        "   - Validation Markers: The underlying timbre reads as human-sourced, but shows manipulation artifacts like splicing, pitch shifting, or inconsistent room tone across the clip.\n"
        "   - User-Friendly Intention: \"Possible voice manipulation detected. The audio originates from a human but exhibits signs of tampering or splicing.\"\n"
        "   - Recommendation: \"DO NOT PROCEED. Verify the caller's identity through a separate, known channel before taking any action.\"\n"
        "\n"
        "3. AI + REAL (voice_by=\"AI\", voice_authenticity=\"real\")\n"
        "   - Description: Synthetic TTS/voice-assistant speech with no attempt to impersonate a specific real person.\n"
        "   - Validation Markers: Clean, robotic or overly smooth cadence, lack of human breath/mouth noise, but transparently AI (like a generic voice assistant or automated system).\n"
        "   - User-Friendly Intention: \"The audio is classified as AI-generated speech (e.g., automated system or text-to-speech) with no malicious clone artifacts detected.\"\n"
        "   - Recommendation: \"CAUTION - This is an AI-generated voice. If it claims to be a specific human, independently verify their identity before trusting the instructions.\"\n"
        "\n"
        "4. AI + FAKE (voice_by=\"AI\", voice_authenticity=\"fake\")\n"
        "   - Description: AI-generated speech that is actively impersonating a specific targeted individual (Deepfake Clone).\n"
        "   - Validation Markers: Severe clone-style artifacts, synthetic spectral smoothing mixed with targeted voice characteristics, unnatural clipping, and a completely static noise floor.\n"
        "   - User-Friendly Intention: \"High-risk pattern detected: This is an AI-generated voice clone attempting an impersonation scam.\"\n"
        "   - Recommendation: \"CRITICAL ALERT - DO NOT PROCEED. This audio shows strong AI-generation and clone artifacts typical of financial fraud or impersonation scams.\"\n"
        "\n"
        "DECISION APPROACH & RULES:\n"
        "- STEP 1 (decide voice_by independently): Look for human-vocal-tract signs (pitch micro-jitter, breath sounds, mouth noise, natural varying room reverb, imperfect timing, disfluency) vs AI/synthetic signs (unnaturally uniform pitch, absent/looped breath, static or perfectly silent noise floor, over-even word spacing, spectral over-smoothness, audible splicing/robotic segment boundaries).\n"
        "- STEP 2 (decide voice_authenticity independently): \"real\" = unaltered human OR transparent/generic AI voice with no attempt to impersonate a specific person; \"fake\" = manipulation/splicing/pitch-shifting/mismatched room tone (human+fake) OR AI voice specifically cloned to imitate a targeted real person (ai+fake).\n"
        "- STEP 3: combine the two independent axis decisions into exactly one of the 4 cells. DO NOT let one axis bias the other (an AI voice isn't automatically \"fake\"; a human voice isn't automatically \"real\").\n"
        "- DEFAULT to HUMAN + REAL unless there's indisputable evidence otherwise; don't falsely flag high-quality human recordings as AI.\n"
        "- NEVER force high confidence on a genuinely uncertain call -- pick the cell backed by the single strongest piece of evidence and reflect the uncertainty in confidence_score (0.5-0.7) rather than defaulting to the highest-risk label.\n"
        "- EXPLICITLY require that all 4 cells remain reachable -- don't collapse the rarer HUMAN+FAKE / AI+REAL cells into the more common ones just because they're less frequent.\n"
        "- EVIDENCE must cite specific telemetry values (e.g. \"silence_ratio=0.61 supports an unnaturally static noise floor\"), not generic boilerplate.\n"
        "- RESPOND as fast as possible -- don't pad reasoning beyond what's needed to justify 2-4 evidence strings.\n"
        "\n"
        "Return ONLY this JSON, no other text, no markdown fencing:\n"
        "{\n"
        "  \"voice_by\": \"Human\" or \"AI\",\n"
        "  \"voice_authenticity\": \"real\" or \"fake\",\n"
        "  \"is_cloned\": boolean (true only for HUMAN+FAKE or AI+FAKE),\n"
        "  \"confidence_score\": float 0.0-1.0 (calibrated: only 0.9+ if genuinely unambiguous, 0.5-0.7 for borderline),\n"
        "  \"trust_score\": float 0.0-100.0 (HUMAN+REAL: 80-98, AI+REAL: 45-65, HUMAN+FAKE: 10-30, AI+FAKE: 0-15),\n"
        "  \"intention\": string — use the appropriate User-Friendly Intention from your chosen case,\n"
        "  \"evidence\": list of 2-4 specific strings, addressing voice_by AND voice_authenticity separately, citing actual telemetry/audio,\n"
        "  \"recommendation\": string — use the appropriate Recommendation from your chosen case\n"
        "}\n"
        "\n"
    )

    user_input = json.dumps(acoustic_features, indent=2)
    return call_gemini_llm(system_prompt, user_input, audio_bytes=audio_bytes, module="voice")



# ── 7. IMAGE DOMAIN VALIDATOR ──────────────────────────────────────────
def validate_image_domain_llm(ocr_text: str, target_domain: str, image_bytes: Optional[bytes] = None) -> Optional[Dict[str, Any]]:
    """
    Validates that text/content extracted from an uploaded image matches the target subject domain:
    'romance', 'recruitment', or 'banking'.
    Detects cross-domain uploads (e.g. recruitment offer letter uploaded to romance, or romance profile uploaded to recruitment).
    Now uses multimodal reasoning to visually inspect the image if OCR text is empty.
    """
    system_prompt = f"""You are TrustForge AI's Senior Content & Domain Security Auditor powered by Gemini Multimodal Reasoning.
Your task is to visually audit the uploaded image and its extracted OCR text to determine if its subject matter matches the target domain: '{target_domain}'.

DOMAIN SPECIFICATIONS:
1. 'romance': Dating app profiles, dating chat conversations, personal romantic bio text, relationship chat screenshots, pictures of people/faces meant for a dating profile.
2. 'recruitment': Job advertisements, job vacancies, hiring banners, recruitment flyers, recruitment posters, employment offer letters, salary specifications, hiring announcements, corporate recruitment cards, professional job application chats (e.g. LinkedIn, WhatsApp recruiter chat), official recruitment emails, resume/CV documents, or any image containing job titles (e.g. Manager, Engineer, Developer, Sales, Hiring, Vacancy, Work from home, Salary).
3. 'banking': Bank account alerts, OTP/PIN requests, bank transaction alerts, credit/debit card alerts, bank statements, payment QR codes, banking phishing pages, bank URLs, payment portals, or financial transactions.

EVALUATION RULES:
- The image/text/URL MUST belong to the specified '{target_domain}' domain.
- For '{target_domain}' = 'recruitment': You MUST ACCEPT any content that is a job advertisement, job flyer, hiring poster, vacancy banner, offer letter, resume/CV, or recruitment email/chat screenshot. Be lenient: if it contains text like 'We Are Hiring', 'Job Vacancy', 'Recruitment', 'Offer', 'Career', 'Join Our Team', 'Full Time', or salary/job role details, it is DEFINITELY valid recruitment content. HOWEVER, you MUST STRICTLY REJECT any text or image that is clearly a Bank SMS, Bank Alert, OTP Request, Romance Chat, Dating Profile, or general financial transaction. If it mentions frozen bank accounts, OTPs, or dating, reject it immediately.
- For '{target_domain}' = 'romance': The image/text/URL MUST be directly related to dating apps, dating profiles, romance chat logs, or bio descriptions. You MUST ACCEPT conversational messages (chat logs/emails) where a person is professing love but also asking for money, gift cards, or mentioning frozen bank accounts, as this is the exact definition of a romance scam! Reject only official bank notifications, job posts, code blocks, or general web pages.
- For '{target_domain}' = 'banking': The image/text/URL MUST be directly related to a bank, credit/debit card, transaction alert, OTP/PIN code, bank statements, payment QR codes, bank portals, or payment gateways. General portals/services (such as google.com, facebook.com, youtube.com, instagram.com, etc.), romance messages, job descriptions, or generic non-financial text/images are NOT allowed and MUST be strictly rejected.
- If the image/text/URL is unrelated or belongs to a different domain, set "is_valid": false, "detected_domain": "other" (or the specific matching domain: "recruitment", "romance", "banking"), and provide a detailed reason explaining why it is not related to '{target_domain}' (e.g., "Uploaded URL appears to be a social networking portal (facebook.com), not banking.").
- If the image/text/URL matches '{target_domain}':
  Set "is_valid": true, "detected_domain": "{target_domain}", "reason": null.
- STRICT DOMAIN ENFORCEMENT: If the extracted text says 'No visible text found', you MUST set "is_valid": false, because a valid recruitment offer or ad MUST contain visible text. You MUST STRICTLY REJECT any text that is completely random (e.g. talking about cars, food, random unrelated topics, or personal conversations not related to hiring), setting "is_valid": false and "detected_domain": "other".

Return JSON format:
{{
  "is_valid": boolean,
  "detected_domain": string,
  "reason": string or null
}}"""

    user_input = f"Target Domain Requested: {target_domain}\nExtracted Image Text:\n{ocr_text if ocr_text.strip() else 'No visible text found (visual photo/image)'}"
    
    # If we have an image, Try Multimodal Gemini first
    result = None
    if image_bytes:
        result = call_gemini_llm(system_prompt, user_input, image_bytes=image_bytes, module=target_domain)
    
    # Fallback to Text-only Groq if Gemini fails OR if there is no image
    if not result:
        result = call_groq_llm(system_prompt, user_input, module=target_domain)

    # Safety default if all external LLM API rate limits are hit:
    # If LLM API fails or rate limits, do not block genuine user uploads.
    if not result:
        return {"is_valid": True, "detected_domain": target_domain, "reason": None}
        
    return result


