from fastapi import APIRouter

from app.database.routers import (
    fundus_images_router,
    oct_volumes_router,
    patients_router,
    tests_router,
)
from app.database.session import lifespan

database_router = APIRouter(lifespan=lifespan)

database_router.include_router(fundus_images_router)
database_router.include_router(oct_volumes_router)
database_router.include_router(tests_router)
database_router.include_router(patients_router)
