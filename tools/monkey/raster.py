# which triangle lies under every dot of the 2048 picture
import os, sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *; import numpy as np, texel
r=texel.raster(texel.load(),2048); np.savez(OUT+'raster2048.npz',tri=r[0],bar=r[1],best=r[2])
