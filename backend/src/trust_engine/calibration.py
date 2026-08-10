import math
from typing import Dict, Any

# Default temperature scaling parameters (calibrated confidences)
# T > 1 softens probabilities, T < 1 sharpens them.
CALIBRATION_TEMPS = {
    "voice": 1.1,
    "video": 1.25,
    "banking": 0.95,
    "romance": 1.0,
    "recruitment": 1.05,
    "apk": 1.15,
    # Image manipulation/source detectors run overconfident, same as video --
    # pipeline doc PART B.7 flags T~1.15 explicitly for this reason.
    "image": 1.15,
}

def calibrate_probability(raw_prob: float, modality: str) -> float:
    """
    Calibrate a raw classification probability using Temperature Scaling.
    Platt/Temperature scaling: p_calibrated = sigmoid(logit / T)
    """
    if raw_prob <= 0.0:
        return 0.0
    if raw_prob >= 1.0:
        return 1.0
        
    temp = CALIBRATION_TEMPS.get(modality, 1.0)
    
    # Clip probability slightly to avoid log(0)
    p = min(max(raw_prob, 1e-7), 1.0 - 1e-7)
    
    # Convert to log-odds (logit)
    logit = math.log(p / (1.0 - p))
    
    # Scale logit and return sigmoid
    calibrated_logit = logit / temp
    calibrated_prob = 1.0 / (1.0 + math.exp(-calibrated_logit))
    
    return round(calibrated_prob, 4)
