import os
import uuid
from abc import abstractmethod
from pathlib import Path

import inquirer
from dotenv import load_dotenv
from sqlmodel import Session
from tqdm import tqdm

import app.database.session
from app.database.schemas import EYES, FundusImage, OCTVolume, Patient

IMAGE_TYPES = [".jpg", ".jpeg", ".tiff", ".tif", ".png"]


class DataLoader:
    def __init__(self, dataset_path: Path, url: str):
        self.dataset_path = dataset_path
        self.url = url

    def populate(self):
        """populate wrapper with session"""
        with Session(app.database.session.engine) as session:
            self._populate(session)
            session.commit()

    @abstractmethod
    def _populate(self, session):
        """actual populate method"""


class OlivesLoader(DataLoader):
    def __init__(self, dataset_path: Path, url: str):
        super().__init__(dataset_path / "Prime_FULL", url)

    def _populate(self, session):
        patient_paths = [p for p in self.dataset_path.iterdir() if p.is_dir()]
        for patient_path in tqdm(patient_paths):
            patient_id = uuid.uuid4()
            patient = Patient(
                id=patient_id,
                dataset="OLIVES",
                path=patient_path.as_posix(),
            )

            session.add(patient)

            week_paths = [p for p in patient_path.iterdir() if p.is_dir()]

            for week_path in week_paths:
                eye_paths = [p for p in week_path.iterdir() if p.is_dir()]

                for eye_path in eye_paths:
                    eye_type = eye_path.name if eye_path.name in EYES else None
                    oct_volume_id = uuid.uuid4()
                    oct_volume_path = eye_path
                    fundus_image_id = uuid.uuid4()
                    fundus_image_path = self.__get_fundus_from_image_paths(
                        [
                            p
                            for p in eye_path.iterdir()
                            if p.is_file() and p.suffix.lower() in IMAGE_TYPES
                        ]
                    )

                    oct_volume = OCTVolume(
                        id=oct_volume_id,
                        path=oct_volume_path.absolute().as_posix(),
                        type="imagefolder",
                        eye=eye_type,
                        generated=False,
                        patient_id=patient_id,
                        fundus_image_id=fundus_image_id,
                    )
                    fundus_image = FundusImage(
                        id=fundus_image_id,
                        path=fundus_image_path.absolute().as_posix(),
                        type="image",
                        eye=eye_type,
                        generated=False,
                        patient_id=patient_id,
                        oct_volume_id=oct_volume_id,
                    )
                    session.add(oct_volume)
                    session.add(fundus_image)

    @staticmethod
    def __get_fundus_from_image_paths(image_paths: list[Path]):
        return next(p for p in image_paths if "fundus" in p.name)


class AireadiLoader(DataLoader):
    pass


if __name__ == "__main__":
    app.database.session.create_db()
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
