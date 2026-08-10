"""
Banking module - OCR, QR extraction, and URL feature engineering.

Image path (banking screenshot):
    bytes -> OCR text (pytesseract) + QR payload (opencv) -> fed into the
    existing text-based scam detector in bank_scam_detection.py.

URL path:
    raw URL string -> lexical/host features (no live network calls required,
    so this works the same whether or not the deployment box has internet) ->
    fed into predict_url_scam() in bank_scam_detection.py.
"""

import io
import re
import logging
from typing import Optional, Dict, Any
from urllib.parse import urlparse

logger = logging.getLogger(__name__)

try:
    import numpy as np
    # pyrefly: ignore [missing-import]
    import cv2
    
except ImportError:
    np = None
    cv2 = None

try:
    import pytesseract
    from PIL import Image
except ImportError:
    pytesseract = None
    Image = None

from .bank_scam_detection import URL_SHORTENERS


def extract_text_from_image(image_bytes: bytes) -> str:
    """OCR a banking screenshot (SMS screenshot, fake bank page, etc.) to plain text."""
    if pytesseract is None or Image is None:
        logger.warning("pytesseract/PIL not available - OCR skipped.")
        return ""
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        text = pytesseract.image_to_string(img)
        return text.strip()
    except Exception as e:
        logger.warning(f"OCR failed: {e}")
        return ""


def extract_qr_content(image_bytes: bytes) -> Optional[str]:
    """Decode a QR code in the image, if present, using OpenCV (no pyzbar dependency)."""
    if cv2 is None or np is None:
        return None
    try:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            return None
        detector = cv2.QRCodeDetector()
        data, points, _ = detector.detectAndDecode(img)
        return data if data else None
    except Exception as e:
        logger.warning(f"QR decode failed: {e}")
        return None


IP_HOST_RE = re.compile(r"^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$")
# "banking" and "account" deliberately excluded: they appear constantly in
# *legitimate* bank URLs (e.g. hdfcbank.com/personal-banking,
# icicibank.com/account-login) and matching on them was penalizing real bank
# sites' confidence for no real signal. The remaining words are ones that
# show up disproportionately in phishing paths/query-strings rather than in
# a real bank's own IA (verify-now, confirm-now, kyc-update, unlock-account).
SUSPICIOUS_URL_WORDS = [
    "secure", "verify", "update", "confirm", "login",
    "signin", "bonus", "reward", "kyc", "refund", "suspend", "unlock",
]


def extract_url_features(url: str) -> Dict[str, Any]:
    """
    Lexical/structural URL features. Deliberately network-free (no live WHOIS
    lookup) so this behaves identically in offline dev and in production —
    if you later add python-whois for domain-age lookups, treat that as an
    additive signal, not a replacement for these.
    """
    url = url.strip()
    if not re.match(r"^https?://", url, re.IGNORECASE):
        parse_target = "http://" + url
    else:
        parse_target = url

    parsed = urlparse(parse_target)
    host = parsed.netloc.split(":")[0].split("@")[-1]
    path = parsed.path or ""

    features: Dict[str, Any] = {
        "url": url,
        "length": len(url),
        "host": host,
        "is_https": parsed.scheme.lower() == "https",
        "has_ip_host": bool(IP_HOST_RE.match(host)),
        "has_at_symbol": "@" in url,
        "num_dots": host.count("."),
        "num_hyphens": host.count("-"),
        "subdomain_count": max(0, host.count(".") - 1),
        "is_known_shortener": host.lower() in URL_SHORTENERS,
        "path_length": len(path),
        "suspicious_keyword_count": sum(1 for w in SUSPICIOUS_URL_WORDS if w in url.lower()),
        "has_port_in_url": ":" in parsed.netloc and not parsed.netloc.endswith(":80") and not parsed.netloc.endswith(":443"),
    }
    return features
