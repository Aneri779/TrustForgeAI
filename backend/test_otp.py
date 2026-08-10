import asyncio
from src.auth.service import create_password_reset_otp
from src.core.db import connect_to_mongo

async def test():
    await connect_to_mongo()
    print(await create_password_reset_otp('tishabagaria@gmail.com'))

asyncio.run(test())
