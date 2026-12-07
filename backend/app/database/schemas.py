import uuid
from datetime import UTC, datetime

from sqlmodel import Field, SQLModel

PATIENT_DATASETS = ["OLIVES", "AIREADI"]
OCT_VOLUME_TYPES = ["imagefolder", "dicom"]
FUNDUS_IMAGE_TYPES = ["image", "dicom"]
EYES = ["OD", "OS"]

"""
TESTS
"""


class __TestBase(SQLModel):
    num_cases: int
    num_correct_cases: int


class Test(__TestBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    date: datetime = Field(default_factory=lambda: datetime.now(UTC))


class TestGET(Test):
    pass


class TestPOST(__TestBase):
    pass


"""
PATIENTS
"""


class __PatientBase(SQLModel):
    path: str
    dataset: str | None = Field(default=None, index=True)


class Patient(__PatientBase, table=True):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)


class PatientGET(Patient):
    pass


class PatientPOST(__PatientBase):
    pass


"""
OCT VOLUMES
"""


class __OCTVolumeBase(SQLModel):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    path: str
    type: str  # defines how this volume is loaded (from folder, dicom file, etc.)
    eye: str | None = Field(default=None, index=True)
    generated: bool = Field(default=False, index=True)
    patient_id: uuid.UUID | None = Field(
        default=None, index=True, foreign_key="patient.id"
    )
    fundus_image_id: uuid.UUID | None = Field(
        default=None, index=True, foreign_key="fundusimage.id"
    )
    dataset: str | None = Field(default=None, index=True)


class OCTVolume(__OCTVolumeBase, table=True):
    pass


class OCTVolumeGET(OCTVolume):
    pass


class OCTVolumePOST(__OCTVolumeBase):
    pass


"""
FUNDUS IMAGES
"""


class __FundusImageBase(SQLModel):
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    path: str
    type: str  # defines how this image is loaded (from image file, dicom, etc.)
    eye: str | None = Field(default=None, index=True)
    generated: bool = Field(default=False, index=True)
    patient_id: uuid.UUID | None = Field(
        default=None, index=True, foreign_key="patient.id"
    )
    oct_volume_id: uuid.UUID | None = Field(
        default=None, index=True, foreign_key="octvolume.id"
    )
    dataset: str | None = Field(default=None, index=True)


class FundusImage(__FundusImageBase, table=True):
    pass


class FundusImageGET(FundusImage):
    pass


class FundusImagePOST(__FundusImageBase):
    pass
