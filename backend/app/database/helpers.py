import base64
import io
from pathlib import Path

import imageio.v3 as iio
from natsort import natsorted
from PIL import Image

from app.database.schemas import FundusImage, OCTVolume

IMAGE_TYPES = [".jpg", ".jpeg", ".tiff", ".tif", ".png"]


def load_image_to_np_array(image_path):
    return iio.imread(image_path)[::3, ::3]


def np_array_to_base64(arr):
    image = Image.fromarray(arr)
    with io.BytesIO() as buf:
        image.save(buf, format="PNG")
        image_base64 = base64.b64encode(buf.getvalue())
    return image_base64


def fundus_image_append_data(fundus_image: FundusImage):
    dict = fundus_image.__dict__.copy()
    dict["image_data"] = np_array_to_base64(load_image_to_np_array(fundus_image.path))
    return dict


def oct_volume_append_data(oct_volume: OCTVolume):
    b_scans = []
    dict = oct_volume.__dict__.copy()
    if oct_volume.type == "imagefolder":
        image_paths = natsorted(
            p
            for p in Path(oct_volume.path).iterdir()
            if p.is_file()
            and p.suffix.lower() in IMAGE_TYPES
            and "fundus" not in p.name
        )
        for path in image_paths:
            b_scans.append(np_array_to_base64(load_image_to_np_array(path)))
    dict["image_data"] = b_scans
    return dict
