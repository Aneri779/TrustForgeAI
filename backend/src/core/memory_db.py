"""
Minimal in-memory fallback that mimics the small subset of the Motor/Mongo
async API this codebase actually uses (find_one, update_one w/ upsert,
insert_one, find().sort().limit(), delete_one). Used only when a real
MongoDB instance isn't reachable, so the app is usable out of the box and
in this sandbox, instead of every write silently hanging forever.
"""
import copy
import itertools
from typing import Any, Dict, Optional


def _match(doc: Dict[str, Any], query: Dict[str, Any]) -> bool:
    for k, v in query.items():
        if doc.get(k) != v:
            return False
    return True


class _Cursor:
    def __init__(self, docs):
        self._docs = docs

    def sort(self, key, direction=-1):
        self._docs = sorted(self._docs, key=lambda d: d.get(key, 0), reverse=(direction == -1))
        return self

    def limit(self, n):
        self._docs = self._docs[:n]
        return self

    def __aiter__(self):
        self._iter = iter(self._docs)
        return self

    async def __anext__(self):
        try:
            return copy.deepcopy(next(self._iter))
        except StopIteration:
            raise StopAsyncIteration


class _Collection:
    def __init__(self):
        self._store: Dict[str, Dict[str, Any]] = {}
        self._counter = itertools.count(1)

    async def insert_one(self, doc: Dict[str, Any]):
        doc = copy.deepcopy(doc)
        _id = doc.get("_id") or f"mem_{next(self._counter)}"
        doc["_id"] = _id
        self._store[_id] = doc
        return type("Result", (), {"inserted_id": _id})()

    async def find_one(self, query: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        for doc in self._store.values():
            if _match(doc, query):
                return copy.deepcopy(doc)
        return None

    async def update_one(self, query: Dict[str, Any], update: Dict[str, Any], upsert: bool = False):
        for _id, doc in self._store.items():
            if _match(doc, query):
                # Apply $set
                doc.update(update.get("$set", {}))
                # Apply $inc
                for field, amount in update.get("$inc", {}).items():
                    doc[field] = doc.get(field, 0) + amount
                return type("Result", (), {"matched_count": 1, "upserted_id": None})()
        if upsert:
            new_doc = {**query, **update.get("$set", {})}
            for field, amount in update.get("$inc", {}).items():
                new_doc[field] = new_doc.get(field, 0) + amount
            _id = new_doc.get("_id") or f"mem_{next(self._counter)}"
            new_doc["_id"] = _id
            self._store[_id] = new_doc
            return type("Result", (), {"matched_count": 0, "upserted_id": _id})()
        return type("Result", (), {"matched_count": 0, "upserted_id": None})()

    async def delete_one(self, query: Dict[str, Any]):
        for _id, doc in list(self._store.items()):
            if _match(doc, query):
                del self._store[_id]
                return type("Result", (), {"deleted_count": 1})()
        return type("Result", (), {"deleted_count": 0})()

    def find(self, query: Dict[str, Any] = None):
        query = query or {}
        docs = [d for d in self._store.values() if _match(d, query)]
        return _Cursor(docs)


class InMemoryDB:
    """Drop-in stand-in for the small piece of `db[collection]` usage in this app."""
    def __init__(self):
        self._collections: Dict[str, _Collection] = {}

    def __getattr__(self, name):
        return self[name]

    def __getitem__(self, name):
        if name not in self._collections:
            self._collections[name] = _Collection()
        return self._collections[name]
