from pathlib import Path
from uuid import UUID
from fastapi import FastAPI, Response
import numpy as np
from PIL import Image
import io
from enum import StrEnum

from app.datasets.olives import OlivesLoader


app = FastAPI()
oilves_loader = OlivesLoader(Path("data/OLIVES"))


@app.get("/")
def get_root():
    return "Root"


@app.get("/fundus")
def get_fundus():
    return oilves_loader.get_fundus_imgs()


@app.get("/fundus/random")
def get_fundus_img_random():
    return oilves_loader.get_fundus_img_random()


@app.get("/fundus/{id}")
def get_fundus_img(id: UUID):
    return oilves_loader.get_fundus_img(id)
