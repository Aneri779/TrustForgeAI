from typing import Optional, List, Dict, Any
from src.core.db import get_database

async def store_report(report_data: Dict[str, Any]) -> bool:
    """
    Persist Trust Engine report in the 'scans' collection.
    """
    db = get_database()
    if db is None:
        return False
    try:
        await db.scans.update_one(
            {"report_id": report_data["report_id"]},
            {"$set": report_data},
            upsert=True
        )
        return True
    except Exception as e:
        print(f"[Error] Failed to store report in MongoDB: {e}")
        return False

async def get_report(report_id: str) -> Optional[Dict[str, Any]]:
    """
    Retrieve report by ID from the 'scans' collection.
    """
    db = get_database()
    if db is None:
        return None
    try:
        report = await db.scans.find_one({"report_id": report_id})
        if report:
            # Remove MongoDB Object ID from returned dictionary
            report.pop("_id", None)
        return report
    except Exception as e:
        print(f"[Error] Failed to fetch report {report_id}: {e}")
        return None

async def list_reports(limit: int = 50, user_id: Optional[str] = None, module: Optional[str] = None) -> List[Dict[str, Any]]:
    """
    List reports sorted by timestamp. If user_id is given, only that user's
    own reports are returned; admins call this with user_id=None to see everything.
    Optionally filter by module.
    """
    db = get_database()
    if db is None:
        return []
    try:
        query = {}
        if user_id:
            query["user_id"] = user_id
        if module and module.lower() != "all":
            query["input_type"] = module.lower()
        cursor = db.scans.find(query).sort("analyzed_at", -1).limit(limit)
        reports = []
        async for doc in cursor:
            doc.pop("_id", None)
            reports.append(doc)
        return reports
    except Exception as e:
        print(f"[Error] Failed to list reports: {e}")
        return []
