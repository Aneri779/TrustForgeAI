"""
Romance module - Dating profile screenshot analysis.

Extracts the visible bio/text from a dating profile screenshot via OCR, and
runs basic face-presence detection as a lightweight authenticity signal
(no face present / multiple unrelated faces are both common red flags on
scraped or stock-photo profile pictures).
"""

import io
import logging
from typing import Dict, Any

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

_face_cascade = None


def _get_face_detector():
    global _face_cascade
    if _face_cascade is None and cv2 is not None:
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        _face_cascade = cv2.CascadeClassifier(cascade_path)
    return _face_cascade


def extract_text_from_screenshot(image_bytes: bytes) -> str:
    """OCR the bio/chat text visible in a dating-profile screenshot."""
    if pytesseract is None or Image is None:
        logger.warning("pytesseract/PIL not available - OCR skipped.")
        return ""
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        return pytesseract.image_to_string(img).strip()
    except Exception as e:
        logger.warning(f"OCR failed: {e}")
        return ""


def analyze_profile_photo(image_bytes: bytes) -> Dict[str, Any]:
    """
    Lightweight photo-authenticity signal: how many faces are visible.
    0 faces -> can't verify a real person is behind the profile.
    2+ faces -> could be a group photo used to obscure identity (common in
    romance-scam profile galleries), or simply a normal group picture --
    flagged as a soft signal, not a verdict on its own.
    """
    if cv2 is None or np is None:
        return {"face_count": None, "note": "opencv not available"}
    try:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if img is None:
            return {"face_count": None, "note": "could not decode image"}
        detector = _get_face_detector()
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        faces = detector.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5, minSize=(40, 40))
        return {"face_count": int(len(faces)), "note": None}
    except Exception as e:
        logger.warning(f"Face detection failed: {e}")
        return {"face_count": None, "note": str(e)}
