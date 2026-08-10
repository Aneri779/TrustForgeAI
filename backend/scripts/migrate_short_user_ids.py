"""
Migration script to convert full UUIDs to short USR-XXXXXX IDs.

Usage:
  set MONGODB_URI=mongodb://localhost:27017/trustforge
  python -m backend.scripts.migrate_short_user_ids
"""

import asyncio
import re
from pymongo import MongoClient

# Make sure this runs correctly by putting it in backend/scripts/
import sys
import os
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')))

from backend.src.core.utils import generate_user_id
from backend.src.core.config import get_settings

def is_uuid(s: str) -> bool:
    # Basic check for UUID pattern: 8-4-4-4-12
    return bool(re.match(r'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$', s))

async def run_migration():
    settings = get_settings()
    client = MongoClient(settings.MONGO_URI)
    db = client[settings.MONGO_DB_NAME]
    
    users = list(db.users.find({}))
    migrated_count = 0
    
    for user in users:
        old_id = user.get("user_id")
        if old_id and is_uuid(old_id):
            print(f"Migrating user {user.get('email')} (old ID: {old_id})")
            
            # Generate a new short ID (with uniqueness check)
            while True:
                new_id = generate_user_id()
                if not db.users.find_one({"user_id": new_id}):
                    break
            
            # Update user
            db.users.update_one({"_id": user["_id"]}, {"$set": {"user_id": new_id}})
            
            # Update related collections
            db.investigations.update_many({"user_id": old_id}, {"$set": {"user_id": new_id}})
            db.scan_history.update_many({"user_id": old_id}, {"$set": {"user_id": new_id}})
            db.audit_logs.update_many({"user_id": old_id}, {"$set": {"user_id": new_id}})
            db.llm_usage_logs.update_many({"user_id": old_id}, {"$set": {"user_id": new_id}})
            db.user_history.update_many({"user_id": old_id}, {"$set": {"user_id": new_id}})
            db.failed_sessions.update_many({"user_id": old_id}, {"$set": {"user_id": new_id}})
            
            migrated_count += 1
            print(f" -> New ID: {new_id}")
            
    print(f"Migration complete. Migrated {migrated_count} users.")

if __name__ == "__main__":
    asyncio.run(run_migration())
