from abc import abstractmethod
import base64
import io
from pathlib import Path
from uuid import UUID

from PIL import Image


IMAGE_TYPES = [".jpg", ".jpeg", ".tiff", ".tif", ".png"]


class DataLoader:
    """
    This abstract class must be implemented by all dataset loaders.
    Corresponding fundus images and oct volumes must have the same id.
    """

    def __init__(self, dataset_path: Path):
        self.dataset_path = dataset_path

    @abstractmethod
    def get_fundus_imgs(self) -> list[UUID]:
        """Get list of ids for all fundus images"""

    @abstractmethod
    def get_fundus_img_random(self) -> UUID:
        """Get random fundus image id"""

    @abstractmethod
    def get_fundus_img(self, id: UUID) -> bytes:
        """Get base64 encoded fundus image by id"""

    @abstractmethod
    def get_oct_vols(self) -> list[str]:
        """Get list of ids for all oct volumes"""

    @abstractmethod
    def get_oct_vol_random(self) -> str:
        """Get random oct volume id"""

    @abstractmethod
    def get_oct_vol(self, id: UUID) -> str:
        """Get list of all base64 encoded b scans in volume by id"""

    @staticmethod
    def _np_array_to_base64(arr):
        image = Image.fromarray(arr)
        with io.BytesIO() as buf:
            image.save(buf, format="PNG")
            image_base64 = base64.b64encode(buf.getvalue())
        return image_base64
