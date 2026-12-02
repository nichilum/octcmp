import io
from enum import StrEnum
from pathlib import Path
from uuid import UUID

import numpy as np
from fastapi import FastAPI, Response
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

from app.datasets.olives import OlivesLoader

app = FastAPI()
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

oilves_loader = OlivesLoader(Path("data/OLIVES"))


@app.get("/data/fundus")
def get_fundus():
    return oilves_loader.get_fundus_imgs()


@app.get("/data/fundus/random")
def get_fundus_img_random(amount: int = 1):
    return oilves_loader.get_fundus_img_random(amount)


@app.get("/data/fundus/{id}")
def get_fundus_img(id: UUID):
    return oilves_loader.get_fundus_img(id)


@app.get("/data/oct")
def get_oct():
    return oilves_loader.get_oct_vols()


@app.get("/data/oct/random")
def get_oct_vols_random(amount: int = 1):
    return oilves_loader.get_oct_vols_random(amount)


@app.get("/data/oct/{id}")
def get_oct_vol(id: UUID):
    return oilves_loader.get_oct_vol(id)
