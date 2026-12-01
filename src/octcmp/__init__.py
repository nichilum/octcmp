import TKinterModernThemes as TKMT
import octcmp.apps as apps

modules = {
    "Match Oct Volume To Fundus": apps.MOTFApp,
}


class SettingsLauncher(TKMT.ThemedTKinterFrame):
    def __init__(self):
        super().__init__("Settings")
        self.settings_frame = self.addLabelFrame("Settings")
        for name, module in modules.items():
            self.settings_frame.Button(name, self.run_module, (module,))
        self.run()

    def run_module(self, module):
        self.root.withdraw()
        module()
        self.root.destroy()


if __name__ == "__main__":
    SettingsLauncher()
