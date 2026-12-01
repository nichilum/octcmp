from pathlib import Path

from fastapi import FastAPI, Response
import numpy as np
from PIL import Image
import io

from datasets import MOTFOlivesLoader


app = FastAPI()
dataset = MOTFOlivesLoader(Path("data/OLIVES"))


@app.get("/image", response_class=Response)
def get_image():
    headers = {"Content-Disposition": "inline; filename='test.png'"}
    return Response(dataset.get_fundus_image(), headers=headers, media_type="image/png")
