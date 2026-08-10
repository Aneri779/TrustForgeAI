import asyncio
from src.core.db import get_database, connect_to_mongo
async def fix():
    await connect_to_mongo()
    db = get_database()
    docs = await db.model_scan_history.find({}).to_list(None)
    c = 0
    for d in docs:
        updates = {}
        conf = d.get('confidence')
        if conf is not None and conf > 1.0:
            updates['confidence'] = conf / 100.0
            
        if updates:
            await db.model_scan_history.update_one({'_id': d['_id']}, {'$set': updates})
            c += 1
    print(c, 'fixed confidence values')
asyncio.run(fix())
