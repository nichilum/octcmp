from pathlib import Path

import TKinterModernThemes as TKMT
from functools import partial
import tkinter as tk
import json
from eyepy.core import EyeBscan, EyeBscanMeta, EyeVolume, EyeVolumeMeta
import matplotlib
import eyepy
import numpy as np

from octcmp.dataset import OlivesLoader


class App(TKMT.ThemedTKinterFrame):
    def __init__(self):
        super().__init__(
            "Match OCT Volume To Fundus Image",
        )

        # vars:
        self._selected_vol_index = -1
        self.oct_index_var = tk.IntVar(value=0)
        self.oct_index_var.trace_add("write", self.__oct_slider_callback)
        self.olives_loader = OlivesLoader(
            Path("/home/jonathankron/Documents/Github/octcmp/data/OLIVES/")
        )
        self.raw_fundus_image = self.olives_loader.get_fundus_image()
        b_scans = self.olives_loader.get_b_scans(self.oct_index_var.get())
        self.raw_b_scan_0 = b_scans[0]
        self.raw_b_scan_1 = b_scans[1]
        self.raw_b_scan_2 = b_scans[2]

        # ui:

        self.topFrame = self.addFrame("top")
        self.topFrame.Label("Select the corresponding oct volume")

        self.bottomFrame = self.addFrame("bottom")

        self.fundus_frame = self.bottomFrame.addLabelFrame("Fundus Image")
        self.fundus_image = self.fundus_frame.Label(
            "", widgetkwargs={"image": self.raw_fundus_image}
        )

        self.bottomFrame.nextCol()

        self.oct_frame = self.bottomFrame.addLabelFrame("OCT Images")
        self.oct_index_slider = self.oct_frame.Scale(
            0,
            48,  # TODO: don't hardcode upper limit
            self.oct_index_var,
            padx=30,
        )

        self.oct_b_scans_frame = self.oct_frame.addFrame("B Scans")
        self.b_scan_0 = self.oct_b_scans_frame.Label(
            "", widgetkwargs={"image": self.raw_b_scan_0}
        )
        self.oct_button_0 = self.oct_b_scans_frame.Button(
            "Select", command=lambda: self._select_vol(0)
        )
        self.oct_b_scans_frame.nextCol()
        self.b_scan_1 = self.oct_b_scans_frame.Label(
            "", widgetkwargs={"image": self.raw_b_scan_1}
        )
        self.oct_button_1 = self.oct_b_scans_frame.Button(
            "Select", command=lambda: self._select_vol(1)
        )
        self.oct_b_scans_frame.nextCol()
        self.b_scan_2 = self.oct_b_scans_frame.Label(
            "", widgetkwargs={"image": self.raw_b_scan_2}
        )
        self.oct_button_2 = self.oct_b_scans_frame.Button(
            "Select", command=lambda: self._select_vol(2)
        )

        self.oct_frame.Seperator()
        self.oct_frame.Button("Submit", self.submit)

        self.root.resizable(False, False)
        self.run()

    def new_test(self):
        self.olives_loader.next_test()
        self.raw_fundus_image = self.olives_loader.get_fundus_image()
        self.fundus_image.configure(image=self.raw_fundus_image)
        self.draw_b_scans(self.oct_index_var.get())

    def __oct_slider_callback(self, a, b, c):
        self.draw_b_scans(self.oct_index_var.get())

    def draw_b_scans(self, index):
        b_scans = self.olives_loader.get_b_scans(index)
        self.raw_b_scan_0 = b_scans[0]
        self.b_scan_0.configure(image=self.raw_b_scan_0)

        self.raw_b_scan_1 = b_scans[1]
        self.b_scan_1.configure(image=self.raw_b_scan_1)

        self.raw_b_scan_2 = b_scans[2]
        self.b_scan_2.configure(image=self.raw_b_scan_2)

    def _select_vol(self, index):
        buttons = [self.oct_button_0, self.oct_button_1, self.oct_button_2]
        for i, button in enumerate(buttons):
            button.configure(style="")
            if i == index:
                button.configure(style=TKMT.ThemeStyles.ButtonStyles.AccentButton)
        self._selected_vol_index = index

    def submit(self):
        if self._selected_vol_index < 0:
            print("make a selection")
            return
        print(self.olives_loader.check_answer(self._selected_vol_index))
        self.new_test()
        self._select_vol(-1)


if __name__ == "__main__":
    app = App()
