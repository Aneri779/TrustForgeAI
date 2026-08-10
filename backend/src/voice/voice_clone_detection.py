"""
Voice Clone Detection helper module.
Extracts audio features and performs LLM-based analysis.
"""

import os
import sys
import logging
import tempfile
from typing import Dict, Any, Optional

logger = logging.getLogger(__name__)

# Bootstrapping ffmpeg on Windows if not on PATH
if sys.platform == "win32":
    import shutil as _shutil
    if _shutil.which("ffmpeg") is None:
        local_appdata = os.environ.get("LOCALAPPDATA", "")
        if local_appdata:
            winget_packages = os.path.join(local_appdata, "Microsoft", "WinGet", "Packages")
            if os.path.exists(winget_packages):
                for root, dirs, files in os.walk(winget_packages):
                    if "ffmpeg.exe" in files:
                        bin_dir = root
                        os.environ["PATH"] = bin_dir + os.pathsep + os.environ.get("PATH", "")
                        logger.info(f"Dynamically added ffmpeg bin to PATH from winget: {bin_dir}")
                        break

# Safe imports for heavy ML / DSP libraries
try:
    import numpy as np
except ImportError:
    np = None

try:
    import soundfile
except ImportError:
    soundfile = None

try:
    import imageio_ffmpeg
except ImportError:
    imageio_ffmpeg = None

# Configurations
CONFIG = {
    "sample_rate": 16000,
}

AUDIO_EXTS = (".wav", ".mp3", ".ogg", ".flac", ".m4a")


def _decode_wav_stdlib(file_path: str, target_sr: int = 16000):
    """Decode a WAV/PCM file using only the Python standard library"""
    import wave
    import struct

    try:
        with wave.open(file_path, "rb") as wf:
            n_channels = wf.getnchannels()
            sampwidth = wf.getsampwidth()
            framerate = wf.getframerate()
            n_frames = wf.getnframes()
            raw = wf.readframes(n_frames)
    except Exception:
        return None, None

    if sampwidth == 1:
        sig = np.frombuffer(raw, dtype=np.uint8).astype(np.float64) - 128.0
    elif sampwidth == 2:
        sig = np.frombuffer(raw, dtype=np.int16).astype(np.float64)
    elif sampwidth == 4:
        sig = np.frombuffer(raw, dtype=np.int32).astype(np.float64)
    else:
        return None, None

    if n_channels > 1:
        sig = sig.reshape(-1, n_channels).mean(axis=1)

    if framerate != target_sr and len(sig) > 1:
        duration = len(sig) / framerate
        target_len = max(1, int(duration * target_sr))
        orig_idx = np.linspace(0, len(sig) - 1, num=len(sig))
        target_idx = np.linspace(0, len(sig) - 1, num=target_len)
        sig = np.interp(target_idx, orig_idx, sig)
        framerate = target_sr

    return sig, framerate


def get_ffmpeg_cmd() -> Optional[str]:
    """Find a working ffmpeg binary executable on system or python packages."""
    import shutil as _shutil
    exe = _shutil.which("ffmpeg")
    if exe:
        return exe

    if imageio_ffmpeg is not None:
        try:
            exe = imageio_ffmpeg.get_ffmpeg_exe()
            if exe and os.path.exists(exe):
                return exe
        except Exception:
            pass

    if sys.platform == "win32":
        local_appdata = os.environ.get("LOCALAPPDATA", "")
        if local_appdata:
            winget_packages = os.path.join(local_appdata, "Microsoft", "WinGet", "Packages")
            if os.path.exists(winget_packages):
                for root, dirs, files in os.walk(winget_packages):
                    if "ffmpeg.exe" in files:
                        return os.path.join(root, "ffmpeg.exe")
    return None


def _decode_to_wav_array(file_path: str, target_sr: int = 16000):
    import subprocess
    import scipy.io.wavfile as wavfile

    sig, sr = _decode_wav_stdlib(file_path, target_sr)
    if sig is not None:
        return sig, sr

    if soundfile is not None:
        try:
            sig, sr = soundfile.read(file_path)
            if sig.ndim > 1:
                sig = sig.mean(axis=1)
            sig = sig.astype(np.float64)
            if sr != target_sr and len(sig) > 1:
                duration = len(sig) / sr
                target_len = max(1, int(duration * target_sr))
                orig_idx = np.linspace(0, len(sig) - 1, num=len(sig))
                target_idx = np.linspace(0, len(sig) - 1, num=target_len)
                sig = np.interp(target_idx, orig_idx, sig)
                sr = target_sr
            return sig, sr
        except Exception as e:
            logger.debug(f"soundfile decode fallback note: {e}")

    ffmpeg_cmd = get_ffmpeg_cmd()
    if ffmpeg_cmd is None:
        logger.error(
            f"Cannot decode '{file_path}': soundfile and ffmpeg failed or missing."
        )
        return None, None

    fd, tmp_wav = tempfile.mkstemp(suffix=".wav")
    os.close(fd)
    try:
        cmd = [ffmpeg_cmd, "-y", "-i", file_path, "-ar", str(target_sr), "-ac", "1", tmp_wav, "-loglevel", "error"]
        subprocess.run(cmd, check=True, timeout=60)
        sr, sig = wavfile.read(tmp_wav)
        if sig.ndim > 1:
            sig = sig.mean(axis=1)
        return sig.astype(np.float64), sr
    except Exception as e:
        logger.error(f"ffmpeg decode failed for '{file_path}': {e}")
        return None, None
    finally:
        if os.path.exists(tmp_wav):
            os.remove(tmp_wav)


def extract_simple_features(file_path: str) -> Optional[Dict[str, float]]:
    if np is None:
        return None
    sig, sr = _decode_to_wav_array(file_path)
    if sig is None or len(sig) == 0:
        return None
    if sig.max() > 1.0 or sig.min() < -1.0:
        sig = sig / 32768.0
    duration = len(sig) / sr
    rms = float(np.sqrt(np.mean(sig ** 2)))
    peak = float(np.max(np.abs(sig)))
    zcr = float(np.mean(np.abs(np.diff(np.sign(sig)))) / 2)

    max_work_samples = sr * 5
    work_sig = sig[:max_work_samples] if len(sig) > max_work_samples else sig

    windowed = work_sig * np.hanning(len(work_sig))
    corr = np.correlate(windowed, windowed, mode="full")[len(windowed) - 1:]
    min_lag, max_lag = int(sr / 400), int(sr / 60)
    pitch = 0.0
    if max_lag < len(corr):
        seg = corr[min_lag:max_lag]
        if len(seg) > 0 and seg.max() > 0:
            pitch = sr / (int(np.argmax(seg)) + min_lag)
    spec = np.abs(np.fft.rfft(work_sig * np.hanning(len(work_sig))))
    freqs = np.fft.rfftfreq(len(work_sig), d=1 / sr)
    spec_sum = spec.sum() + 1e-9
    centroid = float((freqs * spec).sum() / spec_sum)
    bandwidth = float(np.sqrt((((freqs - centroid) ** 2) * spec).sum() / spec_sum))
    frame_len = max(1, int(0.025 * sr))
    n_frames = len(sig) // frame_len
    energies = np.array([np.sqrt(np.mean(sig[i * frame_len:(i + 1) * frame_len] ** 2)) for i in range(n_frames)]) if n_frames else np.array([0.0])
    silence_ratio = float(np.mean(energies < 0.02)) if len(energies) else 0.0
    return dict(duration_sec=duration, rms_energy=rms, peak_amplitude=peak,
                zero_crossing_rate=zcr, estimated_pitch_hz=pitch,
                spectral_centroid_hz=centroid, spectral_bandwidth_hz=bandwidth,
                silence_ratio=silence_ratio)


INTENTIONS = {
    ("human", "real"): "No scam indicators detected. Audio is consistent with a genuine, unaltered human voice.",
    ("human", "fake"): "Possible voice-clone impersonation. If this call is asking for money, credentials, "
                        "or urgent action, treat it as a likely impersonation scam targeting trust in a known voice.",
    ("ai", "real"): "Audio is AI-generated speech (e.g. text-to-speech / voice assistant) with no additional "
                     "clone-of-a-specific-person artifacts detected. Could be a legitimate automated system, "
                     "or an AI voice used in a scam script -- origin alone does not confirm intent.",
    ("ai", "fake"): "High-risk pattern: AI-generated audio that also matches acoustic patterns of a targeted "
                     "voice clone. Common in impersonation scams (fake executive, relative, or official) and "
                     "AI-voice financial fraud.",
}

RECOMMENDATIONS = {
    ("human", "real"): "PROCEED - voice appears to be authentic human speech with no clone indicators.",
    ("human", "fake"): "DO NOT PROCEED on any request from this call. Verify the caller's identity through a "
                        "separate, known channel (call back a saved number, use a pre-agreed passphrase) before "
                        "acting on anything said.",
    ("ai", "real"): "CAUTION - this is AI-generated audio. If it claims to be a specific person, verify "
                     "independently before trusting instructions or requests.",
    ("ai", "fake"): "DO NOT PROCEED - this audio shows both AI-generation and voice-clone artifacts, the "
                     "highest-risk combination for impersonation scams. Do not share money, codes, or personal "
                     "information; verify through another channel first.",
}

TRUST_SCORE_DEFAULTS = {
    ("human", "real"): 90.0,
    ("human", "fake"): 20.0,
    ("ai", "real"): 55.0,
    ("ai", "fake"): 8.0,
}


def _build_voice_evidence(cell: tuple, feats: Dict[str, float], confidence: float) -> list[str]:
    voice_by_str, auth_str = cell
    pitch = feats.get("estimated_pitch_hz", 0.0)
    energy = feats.get("rms_energy", 0.0)
    zcr = feats.get("zero_crossing_rate", 0.0)
    centroid = feats.get("spectral_centroid_hz", 0.0)
    silence = feats.get("silence_ratio", 0.0)

    anomalies = []
    if zcr > 0.15:
        anomalies.append(f"high zero-crossing rate ({zcr:.3f})")
    if centroid > 4000:
        anomalies.append(f"elevated spectral centroid ({centroid:.0f} Hz)")
    if silence > 0.55:
        anomalies.append(f"high silence ratio ({silence:.2f})")
    if pitch > 0 and (pitch < 70 or pitch > 350):
        anomalies.append(f"unusual fundamental pitch ({pitch:.0f} Hz)")
    if energy < 0.003:
        anomalies.append(f"very low RMS energy ({energy:.4f})")

    if cell == ("human", "real"):
        base = (f"No scam indicators detected (model confidence {confidence:.1f}%). "
                f"Audio matches a genuine, unaltered human voice pattern.")
    elif cell == ("human", "fake"):
        base = (f"Possible voice-clone impersonation (model confidence {confidence:.1f}%). "
                f"Acoustic fingerprint matches human-origin but shows clone-style perturbation artifacts.")
    elif cell == ("ai", "real"):
        base = (f"Audio classified as AI-generated speech (confidence {confidence:.1f}%). "
                f"No targeted voice-clone artifacts detected beyond general TTS origin signals.")
    else:  # ai_fake
        base = (f"High-risk AI-generated voice clone detected (confidence {confidence:.1f}%). "
                f"Acoustic features combine TTS origin with clone-style perturbations.")

    if anomalies:
        return [base, "Notable anomalies: " + "; ".join(anomalies) + "."]
    return [base]


def predict_voice_clone(file_path: str) -> Dict[str, Any]:
    if not os.path.exists(file_path):
        return {"error": f"Audio file not found: {file_path}"}

    feats = extract_simple_features(file_path)
    if feats is None:
        return {"error": "Could not decode/extract features from this audio file."}

    try:
        from src.core.llm import analyze_voice_clone_llm
        try:
            with open(file_path, "rb") as f:
                audio_bytes = f.read()
        except Exception:
            audio_bytes = None

        llm_res = analyze_voice_clone_llm(feats, audio_bytes=audio_bytes)
        if llm_res and "voice_by" in llm_res and "voice_authenticity" in llm_res:
            raw_voice_by = str(llm_res.get("voice_by", "")).strip()
            raw_voice_auth = str(llm_res.get("voice_authenticity", "")).strip()
            
            voice_by = "AI" if "ai" in raw_voice_by.lower() else "Human"
            voice_authenticity = "fake" if "fake" in raw_voice_auth.lower() else "real"
            
            cell = (voice_by.lower(), voice_authenticity)
            is_cloned = (voice_authenticity == "fake" or voice_by == "AI")
            
            if cell == ("human", "real"):
                verdict = "HUMAN VOICE (AUTHENTIC)"
            elif cell == ("human", "fake"):
                verdict = "HUMAN VOICE (MANIPULATED / IMPERSONATION)"
            elif cell == ("ai", "real"):
                verdict = "AI-GENERATED VOICE (BENIGN / TTS)"
            else:
                verdict = "AI-GENERATED VOICE (TARGETED CLONE)"

            confidence = float(llm_res.get("confidence_score", 0.95)) * 100.0
            
            return {
                "voice_by": voice_by,
                "voice_authenticity": voice_authenticity,
                "is_cloned": is_cloned,
                "verdict": verdict,
                "description": voice_authenticity,
                "intention": llm_res.get("intention", INTENTIONS.get(cell, "")),
                "recommendation": llm_res.get("recommendation", RECOMMENDATIONS.get(cell, "")),
                "trust_score": float(llm_res.get("trust_score", TRUST_SCORE_DEFAULTS.get(cell, 50.0))),
                "confidence": confidence,
                "evidence": llm_res.get("evidence", _build_voice_evidence(cell, feats, confidence)),
                "method": "Gemini Multimodal LLM Acoustic Security Engine",
                "model_used": "Gemini Multimodal LLM Acoustic Security Engine"
            }
        else:
            logger.error("LLM response missing voice_by or voice_authenticity.")
            return {"error": "Analysis is temporarily unavailable — please try again in a moment"}
    except Exception as e:
        logger.error(f"LLM voice clone analysis failed: {e}")
        return {"error": f"Failed to analyze audio using LLM: {str(e)}"}


def predict_audio(file_path: str, cfg: Dict[str, Any] = CONFIG) -> Dict[str, Any]:
    """Tests an audio file and returns a verdict + metadata, using the LLM engine."""
    res = predict_voice_clone(file_path)
    if "error" in res:
        return {
            "verdict": "ERROR",
            "description": "error",
            "confidence": 0.0,
            "recommendation": res["error"],
            "method": "error"
        }
    
    verdict_old = "AI-GENERATED / CLONED VOICE" if res["is_cloned"] else "HUMAN VOICE"
    
    return {
        "verdict": verdict_old,
        "description": res["description"],
        "confidence": res["confidence"],
        "recommendation": res["recommendation"],
        "method": res["method"],
        "voice_by": res["voice_by"],
        "voice_authenticity": res["voice_authenticity"],
        "intention": res["intention"],
        "trust_score": res["trust_score"],
        "evidence": res["evidence"]
    }

predict_voice_scam = predict_voice_clone
