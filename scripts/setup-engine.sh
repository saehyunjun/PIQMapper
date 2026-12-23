#!/bin/bash
# Installs the 3D engine beside this repo's code. Needs a Mac with Apple silicon, Xcode's command line tools, Python 3.12, and about 25 GB free.
# Everything it adds is git-ignored: .venv/, engine/, and models/ (about 11 GB). Safe to run again.
set -euo pipefail
cd "$(dirname "$0")/.."
[ "$(uname -sm)" = "Darwin arm64" ] || { echo "The 3D engine runs only on a Mac with Apple silicon."; exit 1; }
COMMIT=dc47062fab70a85a3a0ebc3be6afef864c085a31
[ -d .venv ] || python3.12 -m venv .venv
.venv/bin/pip install -q -r requirements.txt
[ -d engine ] || git clone -q https://github.com/suvadityamuk/trellis2-metal engine
git -C engine checkout -q "$COMMIT"
mkdir -p models
(cd engine && ../.venv/bin/python tools/extract_torch_metallibs.py ../.venv/lib/python3.12/site-packages/torch/lib/libtorch_cpu.dylib build/torchlibs && ln -sfn ../models models && make -j8 build/t2)
.venv/bin/python scripts/get_models.py
[ -f models/dino/model.safetensors ] || .venv/bin/python scripts/convert_dino.py
echo "Ready. Run: npm run maker"
