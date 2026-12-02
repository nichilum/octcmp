from pathlib import Path
import random
import numpy as np
import imageio.v3 as iio
from natsort import natsorted
import uuid
from app.datasets.loader import IMAGE_TYPES, DataLoader
import time


class OlivesLoader(DataLoader):
    def __init__(self, dataset_path: Path):
        super().__init__(dataset_path / "Prime_FULL")
        self.fundus_imgs: dict[uuid.UUID, Path] = {}
        self.oct_vols: dict[uuid.UUID, list[Path]] = {}
        self.ids: list[uuid.UUID] = []
        self.path_index: dict[Path, uuid.UUID] = {}
        self.patient_paths = [p for p in self.dataset_path.iterdir() if p.is_dir()]
        for patient_path in self.patient_paths:
            eye_paths = [
                self.__get_eye_from_week(p)
                for p in patient_path.iterdir()
                if p.is_dir()
            ]
            for eye_path in eye_paths:
                id = uuid.uuid4()
                self.ids.append(id)
                self.path_index[eye_path] = id
                image_paths = natsorted(
                    p
                    for p in eye_path.iterdir()
                    if p.is_file() and p.suffix.lower() in IMAGE_TYPES
                )
                self.fundus_imgs[id] = self.__get_fundus_from_image_paths(image_paths)
                self.oct_vols[id] = self.__get_b_scans_from_image_paths(image_paths)

    def get_fundus_imgs(self):
        return self.ids

    def get_fundus_img_random(self, amount):
        return self.__get_random_patient_ids(amount)

    def get_fundus_img(self, id):
        start = time.time_ns()

        img_data = iio.imread(self.fundus_imgs.get(id))[::2, ::2]
        img_base64 = self._np_array_to_base64(img_data)

        print("sampling took: ", (time.time_ns() - start) / 1000000, "ms")

        return img_base64

    def get_oct_vols(self):
        return self.ids

    def get_oct_vols_random(self, amount):
        return self.__get_random_patient_ids(amount)

    def get_oct_vol(self, id):
        start = time.time_ns()

        b_scans = []
        oct_vol = self.oct_vols[id]
        for path in oct_vol:
            b_scans.append(
                self._np_array_to_base64(iio.imread(path)[::2, ::2])
            )  # TODO: [::2,::2] removes every seconds pixel

        print("sampling took: ", (time.time_ns() - start) / 1000000, "ms")
        return b_scans

    def __get_random_patient_ids(self, amount):
        start = time.time_ns()

        assert amount <= len(self.patient_paths)
        sampled_patient_paths = random.sample(self.patient_paths, amount)
        sampled_eye_paths = [
            self.__get_eye_from_week(self.__get_week_from_patient(p))
            for p in sampled_patient_paths
        ]
        sampled_ids = [self.__get_uuid_from_eye_path(p) for p in sampled_eye_paths]

        print("sampling took: ", (time.time_ns() - start) / 1000000, "ms")
        return sampled_ids

    def __get_uuid_from_eye_path(self, eye_path: Path) -> uuid.UUID:
        return self.path_index[eye_path]

    @staticmethod
    def __get_week_from_patient(patient_paths: Path) -> Path:
        weeks = [p for p in patient_paths.iterdir() if p.is_dir()]
        return random.choice(weeks)

    @staticmethod
    def __get_eye_from_week(week_path: Path) -> Path:
        return week_path / "OD" if (week_path / "OD").is_dir() else week_path / "OS"

    @staticmethod
    def __get_fundus_from_image_paths(image_paths: list[Path]):
        return next(p for p in image_paths if "fundus" in p.name)

    @staticmethod
    def __get_b_scans_from_image_paths(image_paths: list[Path]):
        return [p for p in image_paths if "fundus" not in p.name]
