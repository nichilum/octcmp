from abc import abstractmethod
import io
from pathlib import Path
import random
from PIL import Image
import numpy as np
import imageio.v3 as iio
from natsort import natsorted

IMAGE_TYPES = [".jpg", ".jpeg", ".tiff", ".tif", ".png"]


class MOTFLoader:
    def __init__(self, dataset_path: Path):
        self.dataset_path = dataset_path / "Prime_FULL"

    @abstractmethod
    def next_test(self):
        pass

    @abstractmethod
    def get_fundus_image(self) -> bytes:
        pass

    @abstractmethod
    def get_b_scans(self, index) -> list[bytes]:
        pass

    @abstractmethod
    def check_answer(self, oct_vol_index) -> bool:
        pass

    @staticmethod
    def _np_array_to_image(image):
        image = Image.fromarray(image)
        with io.BytesIO() as buf:
            image.save(buf, format="PNG")
            image_bytes = buf.getvalue()
        return image_bytes


class MOTFOlivesLoader(MOTFLoader):
    def __init__(self, dataset_path: Path):
        super().__init__(dataset_path)
        self.all_patient_paths = [p for p in self.dataset_path.iterdir() if p.is_dir()]
        self.num_oct_vol = 3
        self.next_test()

    def next_test(self):
        self._correct_oct_vol_index = random.randint(0, self.num_oct_vol - 1)
        sampled_patients = random.sample(self.all_patient_paths, self.num_oct_vol)
        sampled_patient_paths = []
        for patient in sampled_patients:
            path = next(
                p
                for p in random.choice(
                    [p for p in patient.iterdir() if p.is_dir()]
                ).iterdir()
                if p.is_dir()
            )
            sampled_patient_paths.append(path)

        self.patient_b_scans = []
        for index, patient_path in enumerate(sampled_patient_paths):
            image_paths = natsorted(patient_path.iterdir())
            b_scan_paths = [
                p
                for p in image_paths
                if p.is_file()
                and p.suffix.lower() in IMAGE_TYPES
                and "fundus" not in p.name
            ]
            fundus_paths = [
                p
                for p in image_paths
                if p.is_file()
                and p.suffix.lower() in IMAGE_TYPES
                and "fundus" in p.name
            ]
            b_scans = []
            for b_scan in b_scan_paths:
                b_scan = iio.imread(b_scan)
                assert len(b_scan.shape) == 2
                assert type(b_scan) == np.ndarray
                b_scans.append(b_scan)
            self.patient_b_scans.append(b_scans)
            if index == self._correct_oct_vol_index:
                self.real_fundus = iio.imread(fundus_paths[0])

    def get_fundus_image(self):
        return self._np_array_to_image(self.real_fundus)

    def get_b_scans(self, index):
        return [
            self._np_array_to_image(b_scans[index]) for b_scans in self.patient_b_scans
        ]

    def check_answer(self, oct_vol_index) -> bool:
        return oct_vol_index == self._correct_oct_vol_index
