{
  description = "";

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";
  };

  outputs =
    {
      nixpkgs,
      ...
    }:
    let
      inherit (nixpkgs) lib;
      forAllSystems = lib.genAttrs lib.systems.flakeExposed;
    in
    {
      devShells = forAllSystems (
        system:
        let
          pkgs = import nixpkgs {
            inherit system;
          };
          python = pkgs.python314.withPackages (ps: [ ps.tkinter ]);
        in
        {
          default = pkgs.mkShell {
            packages = with pkgs; [
              python
              uv
              ruff
              stdenv.cc
              stdenv.cc.cc.lib
              zlib
              pkg-config

              # QT (PySide6)
              qt6.qtbase
              libGL
              libxkbcommon
              libx11
              glib.out
              freetype
              fontconfig
              dbus
            ];

            env = {
              UV_PYTHON = "${python}/bin/python3";
              UV_PYTHON_DOWNLOADS = "never";
              UV_PYTHON_PREFERENCE = "only-system";
              # QT_DEBUG_PLUGINS = 1;
              LD_LIBRARY_PATH = "${
                pkgs.lib.makeLibraryPath (
                  with pkgs;
                  [
                    stdenv.cc.cc.lib
                    zlib
                    libGL
                    libxkbcommon
                    libx11
                    glib.out
                    freetype
                    fontconfig
                    dbus
                  ]
                )
              }:/run/opengl-driver/lib";
            };
          };
        }
      );
    };
}
