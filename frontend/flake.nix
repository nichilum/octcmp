{
  description = "simple bun dev flake";

  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-26.11";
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
        in
        {
          default = pkgs.mkShell {
            packages = with pkgs; [
              bun
            ];

            env = {
              TANSTACK_CLI_TELEMETRY_DISABLED = 1;
              DO_NOT_TRACK = 1;
            };

            shellHook = ''
              bun i
            '';
          };
        }
      );
    };
}
