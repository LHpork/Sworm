"""Fetches the free (CC0) MakeHuman body that the monkey's head, arms and hands are bent out of: about 3 MB into <work>/mh."""
import os, sys, urllib.request; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from here import *
FROM='https://raw.githubusercontent.com/makehumancommunity/makehuman/master/makehuman/data/'
for f in ('3dobjs/base.obj','rigs/default.mhskel','rigs/default_weights.mhw'):
    to=MH+'/'+os.path.basename(f)
    if not os.path.exists(to): open(to,'wb').write(urllib.request.urlopen(urllib.request.Request(FROM+f,headers={'User-Agent':'asset-fetch/1.0'}),timeout=170).read())
