from pathlib import Path

from PySide6.QtGui import QColor, QPalette
from eyepy.core import EyeBscan, EyeBscanMeta, EyeVolume, EyeVolumeMeta
from eyepy.io.import_functions import import_bscan_folder
import matplotlib
import eyepy as ep
from matplotlib.colors import LinearSegmentedColormap
import matplotlib.pyplot as plt
from matplotlib.backends.backend_qtagg import FigureCanvasQTAgg
from matplotlib.figure import Figure
import sys
import numpy as np
from mpl_toolkits.mplot3d import Axes3D
from PySide6.QtCore import QSize, Qt
from PySide6.QtWidgets import (
    QApplication,
    QGridLayout,
    QHBoxLayout,
    QMainWindow,
    QPushButton,
    QSlider,
    QStackedLayout,
    QVBoxLayout,
    QWidget,
)
from oct_converter.readers import Dicom

matplotlib.use("QtAgg")


class Color(QWidget):
    def __init__(self, color):
        super().__init__()
        self.setAutoFillBackground(True)

        palette = self.palette()
        self.setPalette(palette)


class OCTCanvas(FigureCanvasQTAgg):
    def __init__(self, parent=None, width=5, height=4, dpi=100):
        fig = Figure(figsize=(width, height), dpi=dpi)
        # fig.set_facecolor("#202326")
        self.axes = fig.add_axes([0, 0, 1, 1])
        self.axes.axis("off")

        super().__init__(fig)


class MainWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.setWindowTitle("OCT Compare")
        self.setGeometry(0, 0, 500, 500)

        pagelayout = QHBoxLayout()
        fundus_layout = QVBoxLayout()
        oct_layout = QGridLayout()

        pagelayout.addLayout(fundus_layout)
        pagelayout.addLayout(oct_layout)

        # Create Fundus Canvas
        oct_canvas = OCTCanvas(self, width=5, height=4, dpi=100)
        oct_data = ep.import_heyex_vol("data/test.vol")
        oct_data.plot(oct_canvas.axes)

        fundus_layout.addWidget(oct_canvas)
        fundus_layout.addWidget(QSlider(Qt.Orientation.Horizontal))

        oct_layout.addWidget(QPushButton("test1"), 0, 0)
        oct_layout.addWidget(QPushButton("test2"), 1, 0)
        oct_layout.addWidget(QPushButton("test2"), 0, 1)
        oct_layout.addWidget(QPushButton("test2"), 1, 1)

        widget = QWidget()
        widget.setLayout(pagelayout)
        self.setCentralWidget(widget)

    def value_changed():
        print("test")


def custom_import_bscan_folder(path):
    path = Path(path)
    img_paths = sorted(path.iterdir())
    img_paths = [
        p
        for p in img_paths
        if p.is_file()
        and p.suffix.lower() in [".jpg", ".jpeg", ".tiff", ".tif", ".png"]
        and "fundus" not in p.name
    ]

    images = []
    import imageio.v3 as iio

    for p in img_paths:
        image = iio.imread(p)
        if len(image.shape) == 3:
            image = image[..., 0]
        images.append(image)

    volume = np.stack(images, axis=0)
    bscan_meta = [
        EyeBscanMeta(
            start_pos=(0, i), end_pos=(volume.shape[2] - 1, i), pos_unit="pixel"
        )
        for i in range(volume.shape[0] - 1, -1, -1)
    ]
    meta = EyeVolumeMeta(
        scale_x=1, scale_y=1, scale_z=1, scale_unit="pixel", bscan_meta=bscan_meta
    )

    return EyeVolume(data=volume, meta=meta)


def main() -> None:
    # oct_vol = custom_import_bscan_folder("data/OLIVES/Prime_FULL/01-001/W0/OS")
    # print(oct_vol)
    # oct_vol = np.load("data/OLIVES/Prime_FULL/01-001/W0/OS/volume_58_0.npy", "r")
    # n_bscans, bscan_height, bscan_width = oct_vol.shape

    # fig = plt.figure(figsize=(16, 16))
    # ax1 = fig.add_subplot(111)
    # ax2 = fig.add_subplot(122)
    #
    # eyevolume = oct_vol  # EyeVolume(oct_vol)
    # eyebscan = EyeBscan(eyevolume, 10)
    #
    # eyevolume.plot(ax1, bscan_positions=True)
    # eyebscan.plot(ax2, areas=True)

    oct_vol = Dicom(
        "data/1139/1139_spectralis_ppol_mac_hr_oct_oct_l_1.3.6.1.4.1.33437.11.4.9341142.4823715089436.29126.4.1.dcm"
    ).read_oct_volume()
    # oct_vol.peek()
    # oct_vol.save("test.mp4")
    # oct_vol.get_projection()
    # print(oct_vol.get_projection().shape)


if __name__ == "__main__":
    # main()
    app = QApplication(sys.argv)

    window = MainWindow()
    window.show()

    app.exec()
