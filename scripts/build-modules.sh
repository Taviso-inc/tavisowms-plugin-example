#!/bin/sh
set -eu
for src in plugins/*/main.wat; do
  wat2wasm "$src" -o "${src%.wat}.wasm"
done
