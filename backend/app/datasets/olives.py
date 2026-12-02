from pathlib import Path
import random
import numpy as np
import imageio.v3 as iio
from natsort import natsorted
import uuid
from app.datasets.loader import IMAGE_TYPES, DataLoader


class OlivesLoader(DataLoader):
    def __init__(self, dataset_path: Path):
        super().__init__(dataset_path / "Prime_FULL")
        self.fundus_imgs: dict[uuid.UUID, Path] = {}
        self.oct_vols = {}
        self.ids = []

        for patient_path in self.dataset_path.iterdir():
            if patient_path.is_dir():
                for week_path in patient_path.iterdir():
                    if week_path.is_dir():
                        path = None
                        if (week_path / "OD").is_dir():
                            path = week_path / "OD"  # right eye
                        else:
                            path = week_path / "OS"  # left eye
                        id = uuid.uuid4()

                        image_paths = path.iterdir()
                        fundus_img_path = next(
                            p
                            for p in image_paths
                            if p.is_file()
                            and p.suffix.lower() in IMAGE_TYPES
                            and "fundus" in p.name
                        )
                        b_scan_paths = [
                            p
                            for p in image_paths
                            if p.is_file()
                            and p.suffix.lower() in IMAGE_TYPES
                            and "fundus" not in p.name
                        ]

                        self.fundus_imgs[id] = fundus_img_path
                        self.oct_vols[id] = b_scan_paths
                        self.ids.append(id)

    def get_fundus_imgs(self):
        return self.ids

    def get_fundus_img_random(self):
        return random.choice(self.ids)

    def get_fundus_img(self, id):
        image_data = iio.imread(self.fundus_imgs.get(id))
        return self._np_array_to_base64(image_data)


#
# def get_oct_vols(self):
#
# def get_oct_vol_random(self):
#
# def get_oct_vol(self, id):
