#!/bin/bash
# Closes the hands round every weapon and gadget again (about ten minutes on four cores) and writes src/grips.js. What each hold wants stands in specs.py.
set -e; cd "$(dirname "$0")"; export MONKEY="$(realpath -m "${MONKEY:-../../../../monkey-work}")" OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1; PY="${PY:-python3} -I"
$PY make.py pistol uzi shotgun smg ak47 flamer rpg & $PY make.py hook machete crowbar bat katana axe hammer & $PY make.py bombs frost bait banana coil turret dome & $PY make.py mines shotgun+ smg+ ak47+ flamer+ rpg+ & wait
$PY write.py ../../../src/grips.js
