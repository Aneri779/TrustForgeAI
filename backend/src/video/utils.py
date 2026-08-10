"""
Video module - Utility helpers.
"""


def validate_video_format(filename: str) -> bool:
    """Check if the uploaded file has a supported video extension."""
    supported_formats = {".mp4", ".avi", ".mov", ".mkv", ".webm"}
    ext = "." + filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    return ext in supported_formats
