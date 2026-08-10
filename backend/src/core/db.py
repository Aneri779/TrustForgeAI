"""
Database connection module.
Tries a real MongoDB (via Motor) with a short timeout; falls back to an
in-memory store if none is reachable, so the app is always usable and never
hangs silently on the first write like it did before this fix.
"""
from typing import Optional

from motor.motor_asyncio import AsyncIOMotorClient
from .config import get_settings
from .memory_db import InMemoryDB

settings = get_settings()

client: Optional[AsyncIOMotorClient] = None
db = None
using_fallback = False


async def connect_to_mongo():
    """Establish connection to MongoDB, falling back to in-memory storage on failure."""
    global client, db, using_fallback
    try:
        client = AsyncIOMotorClient(
            settings.MONGO_URI,
            serverSelectionTimeoutMS=2000,  # bounds initial server selection (used by the startup ping)
            connectTimeoutMS=3000,          # bounds establishing the TCP connection
            socketTimeoutMS=5000,           # bounds EVERY individual command (find_one, update_one, etc.)
        )
        await client.admin.command("ping")
        db = client[settings.MONGO_DB_NAME]
        using_fallback = False
        print(f"[OK] Connected to MongoDB: {settings.MONGO_DB_NAME}")
    except Exception as e:
        print(f"[WARN] MongoDB unreachable ({e}); using in-memory fallback store. "
              f"Data will NOT persist across restarts.")
        client = None
        db = InMemoryDB()
        using_fallback = True


async def close_mongo_connection():
    """Close MongoDB connection."""
    global client
    if client:
        client.close()
        print("[OK] MongoDB connection closed.")


def get_database():
    """Return the database instance (real or in-memory fallback)."""
    return db
