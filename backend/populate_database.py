import os
import uuid
from abc import abstractmethod
from pathlib import Path

import inquirer
import requests
from dotenv import load_dotenv
from tqdm import tqdm

IMAGE_TYPES = [".jpg", ".jpeg", ".tiff", ".tif", ".png"]


class DataLoader:
    def __init__(self, dataset_path: Path, url: str):
        self.dataset_path = dataset_path
        self.url = url

    @abstractmethod
    def populate(self):
        """Get list of ids for all fundus images"""


class OlivesLoader(DataLoader):
    def __init__(self, dataset_path: Path, url: str):
        super().__init__(dataset_path / "Prime_FULL", url)

    def populate(self):
        patient_paths = [p for p in self.dataset_path.iterdir() if p.is_dir()]
        for patient_path in tqdm(patient_paths):
            patient_json = {"path": patient_path.as_posix(), "dataset": "OLIVES"}
            patient_id = requests.post(
                self.url + "/data/patients", json=patient_json
            ).json()["id"]

            week_paths = [p for p in patient_path.iterdir() if p.is_dir()]

            for week_path in week_paths:
                eye_paths = [p for p in week_path.iterdir() if p.is_dir()]

                for eye_path in eye_paths:
                    eye_type = eye_path.name
                    oct_volume_id = str(uuid.uuid4())
                    oct_volume_path = eye_path
                    fundus_image_id = str(uuid.uuid4())
                    fundus_image_path = self.__get_fundus_from_image_paths(
                        [
                            p
                            for p in eye_path.iterdir()
                            if p.is_file() and p.suffix.lower() in IMAGE_TYPES
                        ]
                    )

                    oct_volume_json = {
                        "id": oct_volume_id,
                        "path": oct_volume_path.absolute().as_posix(),
                        "type": "imagefolder",
                        "eye": eye_type,
                        "generated": False,
                        "patient_id": patient_id,
                        "fundus_image_id": fundus_image_id,
                    }
                    fundus_image_json = {
                        "id": fundus_image_id,
                        "path": fundus_image_path.absolute().as_posix(),
                        "type": "image",
                        "eye": eye_type,
                        "generated": False,
                        "patient_id": patient_id,
                        "oct_volume_id": oct_volume_id,
                    }
                    # TODO: dont request/post just use sqlmodel to interface with database
                    requests.post(self.url + "/data/oct_volumes", json=oct_volume_json)
                    requests.post(
                        self.url + "/data/fundus_images", json=fundus_image_json
                    )

    @staticmethod
    def __get_fundus_from_image_paths(image_paths: list[Path]):
        return next(p for p in image_paths if "fundus" in p.name)


class AireadiLoader(DataLoader):
    pass


if __name__ == "__main__":
    load_dotenv()

    questions = [
        inquirer.Checkbox(
            "datasets",
            message="Select datasets to populate",
            choices=[("OLIVES", OlivesLoader), ("AIREADI", AireadiLoader)],
            default=[],
        ),
    ]

    answers = inquirer.prompt(questions)
    if answers:
        for loader in answers["datasets"]:
            loader(
                Path(str(os.getenv("OLIVES_PATH"))), os.getenv("BACKEND_URL")
            ).populate()
