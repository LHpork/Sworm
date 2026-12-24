# Where things are. Everything half-made goes into one work folder: MONKEY in the environment, or ./monkey-work.
import os, sys
HERE=os.path.dirname(os.path.abspath(__file__))+'/'; GAME=os.path.abspath(HERE+'../..')+'/'; WORK=os.path.abspath(os.environ.get('MONKEY','monkey-work'))+'/'
MH=WORK+'mh'; OUT=WORK+'out/'; GRIPS=WORK+'grips/'        # the MakeHuman files; what is being made; the solved holds
for d in (MH,OUT,GRIPS): os.makedirs(d,exist_ok=True)
