"""
Core utility functions shared across modules.
"""

import hashlib
import uuid
from datetime import datetime, timezone


import random

def generate_uuid() -> str:
    """Generate a unique identifier."""
    return str(uuid.uuid4())


def generate_tf_id() -> str:
    """Generate a 4-digit zero-padded TF-#### report ID (e.g. TF-3934)."""
    val = random.randint(1000, 9999)
    return f"TF-{val}"


def generate_user_id() -> str:
    """Generate a short unique identifier for users (e.g. USR-8K3F2Q)."""
    import string
    chars = string.ascii_uppercase + string.digits
    rand_str = ''.join(random.choices(chars, k=6))
    return f"USR-{rand_str}"


def get_utc_now() -> datetime:
    """Return current UTC datetime."""
    return datetime.now(timezone.utc)


def compute_file_hash(file_bytes: bytes) -> str:
    """Compute SHA-256 hash of file bytes."""
    return hashlib.sha256(file_bytes).hexdigest()


def to_native(obj):
    """
    Recursively convert numpy/pandas scalar types (numpy.float32, numpy.int64,
    numpy.bool_, numpy.ndarray, etc.) into plain Python types.

    Any dict/list field typed as `Any` in a Pydantic schema (e.g. `raw_scores`
    on ModelPrediction) skips Pydantic's normal type coercion, so a stray
    numpy scalar can slip all the way through to json encoding and crash
    the response with `PydanticSerializationError: Unable to serialize
    unknown type: <class 'numpy.float32'>`. Run any dict that mixes ML
    output with response data through this before returning it.
    """
    try:
        import numpy as np
    except ImportError:
        np = None

    if np is not None:
        if isinstance(obj, np.generic):       # numpy scalar (float32, int64, bool_, ...)
            return obj.item()
        if isinstance(obj, np.ndarray):
            return obj.tolist()

    if isinstance(obj, dict):
        return {k: to_native(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [to_native(v) for v in obj]
    return obj
