"""
Voice module - Utility helpers.
VAD (Voice Activity Detection), STT wrappers, audio preprocessing.
"""

import io


def validate_audio_format(filename: str) -> bool:
    """Check if the uploaded file has a supported audio extension."""
    supported_formats = {".wav", ".mp3", ".flac", ".ogg", ".m4a", ".webm"}
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    return ext in supported_formats


def get_audio_duration(file_bytes: bytes) -> float:
    """
    Estimate audio duration in seconds.
    TODO: Implement with librosa or pydub.
    """
    # Placeholder — replace with actual implementation
    return 0.0


def run_vad(file_bytes: bytes) -> list[dict]:
    """
    Run Voice Activity Detection on audio bytes.
    Returns segments where speech is detected.
    TODO: Integrate with silero-vad or webrtcvad.
    """
    return []
