import asyncio
from datetime import datetime
from src.core.db import get_database, connect_to_mongo
async def fix():
    await connect_to_mongo()
    db = get_database()
    docs = await db.model_scan_history.find({}).to_list(None)
    c = 0
    for d in docs:
        if isinstance(d.get('created_at'), datetime):
            await db.model_scan_history.update_one(
                {'_id': d['_id']},
                {'$set': {'created_at': d['created_at'].isoformat()}}
            )
            c += 1
    print(c, 'fixed')
asyncio.run(fix())
