#!/bin/bash
# Makes the monkey: build.sh [from step 1 to 6]. Writes assets/monkey.bin, monkey.webp, monkey_n.webp, hair.webp and fur.webp.
# Needs gcc and Python 3.11 with bpy 4.5 (Blender), numpy, scipy and Pillow. If Blender lives in a Python of its own, name it in BPY.
#
# What to change where:  the face: MARKS in head.py    the body: trunk.py    arms and hands: arm.py    how fat or hairy it is: skin.py, coat.py
#   colours: top of coat.py    wrinkles, nails, pores: paint.py    the hairs you can see one by one: hairs.py, tufts.py, cards.py
# After a change to the hands run grips/all.sh too: it closes them round every weapon again and writes src/grips.js.
set -e; cd "$(dirname "$0")"; export MONKEY="$(realpath -m "${MONKEY:-../../../monkey-work}")"; PY="${PY:-python3} -I"; BPY="${BPY:-${PY% -I}} -I"; f=${1:-1}; [ -f "$MONKEY/tex.so" ] || { mkdir -p "$MONKEY"; gcc -O3 -march=native -fopenmp -shared -fPIC -o "$MONKEY/tex.so" tex.c -lm; }
if [ $f -le 1 ]; then $PY get.py; $BPY inside.py; $PY arm.py; $PY shape.py; $BPY unwrap.py; fi      # the shape, and its skin laid out flat
if [ $f -le 2 ]; then $BPY ao.py; $BPY lod.py; $PY raster.py; fi                                      # soft shadows, rougher copies for far away
if [ $f -le 3 ]; then $PY paint.py; $PY tufts.py; fi                                                  # colour, pores, wrinkles, nails
if [ $f -le 4 ]; then $PY hairs.py; $PY finish.py paint1; fi                                          # painted fur, hair by hair
if [ $f -le 5 ]; then $PY cards.py; $PY comb.py; $PY fine.py; fi                                      # hair that stands up; the finest hairs
$PY posed.py; $PY cardpose.py; $PY pack.py ../../assets                                              # look.py makes a proper picture of it: $BPY look.py out.png 900 face34 whole
