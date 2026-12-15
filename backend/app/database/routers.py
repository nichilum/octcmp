import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, distinct, func, select

from app.database.helpers import (
    fundus_image_append_data,
    oct_volume_append_data,
)
from app.database.schemas import (
    EYES,
    FUNDUS_IMAGE_TYPES,
    OCT_VOLUME_TYPES,
    PATIENT_DATASETS,
    FundusImage,
    FundusImageGET,
    FundusImagePOST,
    OCTVolume,
    OCTVolumeGET,
    OCTVolumePOST,
    Patient,
    PatientGET,
    PatientPOST,
    Test,
    TestGET,
    TestPOST,
)
from app.database.session import get_session
from app.security import DEV_PROTECTED

tests_router = APIRouter()
patients_router = APIRouter()
oct_volumes_router = APIRouter()
fundus_images_router = APIRouter()


"""
TESTS
"""


@tests_router.get("/tests", response_model=list[TestGET])
def get_tests(
    session: Annotated[Session, Depends(get_session)],
):
    tests = session.exec(select(Test)).all()
    return tests


@tests_router.post("/tests", response_model=TestGET)
def post_test(session: Annotated[Session, Depends(get_session)], test: TestPOST):
    db_test = Test.model_validate(test)
    session.add(db_test)
    session.commit()
    session.refresh(db_test)
    return db_test


"""
PATIENTS
"""


@patients_router.get("/patients", response_model=list[PatientGET])
def get_patients(
    session: Annotated[Session, Depends(get_session)],
    random: bool = False,
    limit: int = 0,
):
    query = select(Patient)
    if random:
        query = query.order_by(func.random())
    if limit > 0:
        query = query.limit(limit)
    patients = session.exec(query).all()
    return patients


@patients_router.post(
    "/patients", response_model=PatientGET, dependencies=DEV_PROTECTED
)
def post_patient(
    session: Annotated[Session, Depends(get_session)], patient: PatientPOST
):
    if patient.dataset and patient.dataset not in PATIENT_DATASETS:
        raise HTTPException(
            status_code=500, detail=f"dataset must be one of: {PATIENT_DATASETS}"
        )

    db_patient = Patient.model_validate(patient)
    session.add(db_patient)
    session.commit()
    session.refresh(db_patient)
    return db_patient


"""
OCT VOLUMES
"""


@oct_volumes_router.get("/oct_volumes")
def get_oct_volumes(
    session: Annotated[Session, Depends(get_session)],
    random: bool = False,
    unique_patients: bool = False,
    patient_id: uuid.UUID | None = None,
    has_fundus_image: bool = True,
    fundus_image_id: uuid.UUID | None = None,
    not_fundus_image_id: uuid.UUID | None = None,
    limit: int | None = None,
    image_data: bool = False,
):
    if unique_patients and patient_id:
        raise HTTPException(
            status_code=500,
            detail="Cannot use 'unique_patients' and 'patient_id' together",
        )

    oct_volumes = []
    query = select(OCTVolume)
    if random:
        query = query.order_by(func.random())
    if fundus_image_id:
        query = query.where(OCTVolume.fundus_image_id == fundus_image_id)
    if not_fundus_image_id:
        query = query.where(OCTVolume.fundus_image_id != not_fundus_image_id)
    if has_fundus_image:
        query = query.where(OCTVolume.fundus_image_id != None)

    if unique_patients:
        p_query = select(distinct(OCTVolume.patient_id))
        if random:
            p_query = p_query.order_by(func.random())
        patients = session.exec(p_query).all()

        for index, _patient_id in enumerate(patients):
            if limit and index >= limit:
                break
            oct_volume = session.exec(
                query.where(OCTVolume.patient_id == _patient_id)
            ).first()
            if oct_volume:
                oct_volumes.append(oct_volume)
    else:
        if patient_id:
            query = query.where(OCTVolume.patient_id == patient_id)
        oct_volumes = list(session.exec(query.limit(limit)).all())

    return (
        [oct_volume_append_data(vol) for vol in oct_volumes]
        if image_data
        else oct_volumes
    )


@oct_volumes_router.get("/oct_volumes/{oct_volume_id}")
def get_oct_volume(
    session: Annotated[Session, Depends(get_session)],
    oct_volume_id: uuid.UUID,
    image_data: bool = False,
):
    oct_volume = session.get(OCTVolume, oct_volume_id)
    if not oct_volume:
        raise HTTPException(status_code=404)

    return oct_volume_append_data(oct_volume) if image_data else oct_volume


@oct_volumes_router.post(
    "/oct_volumes", response_model=OCTVolumeGET, dependencies=DEV_PROTECTED
)
def post_oct_volume(
    session: Annotated[Session, Depends(get_session)], oct_volume: OCTVolumePOST
):
    if (
        oct_volume.type not in OCT_VOLUME_TYPES
        or oct_volume.eye
        and oct_volume.eye not in EYES
    ):
        raise HTTPException(
            status_code=500,
            detail=f"type must be one of: {OCT_VOLUME_TYPES}, eye must be one of: {EYES}",
        )

    db_oct_volume = OCTVolume.model_validate(oct_volume)
    session.add(db_oct_volume)
    session.commit()
    session.refresh(db_oct_volume)
    return db_oct_volume


"""
FUNDUS IMAGES
"""


@fundus_images_router.get("/fundus_images")
def get_fundus_images(
    session: Annotated[Session, Depends(get_session)],
    random: bool = False,
    unique_patients: bool = False,
    patient_id: uuid.UUID | None = None,
    has_oct_volume: bool = True,
    oct_volume_id: uuid.UUID | None = None,
    limit: int | None = None,
    image_data: bool = False,
):
    if unique_patients and patient_id:
        raise HTTPException(
            status_code=500,
            detail="Cannot use 'unique_patients' and 'patient_id' together",
        )

    fundus_images = []
    query = select(FundusImage)
    if random:
        query = query.order_by(func.random())
    if oct_volume_id:
        query = query.where(FundusImage.oct_volume_id == oct_volume_id)
    if has_oct_volume:
        query = query.where(FundusImage.oct_volume_id != None)

    if unique_patients:
        p_query = select(distinct(OCTVolume.patient_id))
        if random:
            p_query = p_query.order_by(func.random())
        patients = session.exec(p_query).all()

        for index, _patient_id in enumerate(patients):
            if limit and index >= limit:
                break
            fundus_image = session.exec(
                query.where(FundusImage.patient_id == _patient_id)
            ).first()
            if fundus_image:
                fundus_images.append(fundus_image)
    else:
        if patient_id:
            query = query.where(FundusImage.patient_id == patient_id)
        fundus_images = list(session.exec(query.limit(limit)).all())

    return (
        [fundus_image_append_data(f) for f in fundus_images]
        if image_data
        else fundus_images
    )


@fundus_images_router.get("/fundus_images/{fundus_image_id}")
def get_fundus_image(
    session: Annotated[Session, Depends(get_session)],
    fundus_image_id: uuid.UUID,
    image_data: bool = False,
):
    fundus_image = session.get(FundusImage, fundus_image_id)
    if not fundus_image:
        raise HTTPException(status_code=404)

    return fundus_image_append_data(fundus_image) if image_data else fundus_image


@fundus_images_router.post(
    "/fundus_images", response_model=FundusImageGET, dependencies=DEV_PROTECTED
)
def post_fundus_image(
    session: Annotated[Session, Depends(get_session)], fundus_image: FundusImagePOST
):
    if (
        fundus_image.type not in FUNDUS_IMAGE_TYPES
        or fundus_image.eye
        and fundus_image.eye not in EYES
    ):
        raise HTTPException(
            status_code=500,
            detail=f"type must be one of: {FUNDUS_IMAGE_TYPES}, eye must be one of: {EYES}",
        )

    db_fundus_image = FundusImage.model_validate(fundus_image)
    session.add(db_fundus_image)
    session.commit()
    session.refresh(db_fundus_image)
    return db_fundus_image
