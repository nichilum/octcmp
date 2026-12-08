import os

from fastapi import Depends, HTTPException
from fastapi.security import APIKeyHeader

header_scheme = APIKeyHeader(name="x-api-key", auto_error=False)


async def validate_api_key(key: str = Depends(header_scheme)):
    if not key:
        raise HTTPException(
            status_code=401, detail="No API key privided in 'x-api-key' header"
        )
    if key != os.getenv("SUPER_SECRET_DEV_API_KEY"):
        raise HTTPException(status_code=401, detail="Invalid API key")


DEV_PROTECTED = [Depends(validate_api_key)]
