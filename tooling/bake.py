"""Bake compact 25 Hz movement features for the existing CHASE 20 rig.
Run with the capture .npy files next to this script. Only the numerical
features are needed at runtime. See DEVELOPMENT.md for calibration.
"""
import numpy as np
import json
from scipy.ndimage import gaussian_filter1d
from scipy.interpolate import PchipInterpolator

def sample(raw,frames,center,rate=25):
    data=gaussian_filter1d(np.asarray(raw,float),.85,axis=0,mode='nearest')
    return PchipInterpolator(frames,data,extrapolate=False)(np.clip(center+np.arange(-5,10)*rate/25,frames[0],frames[-1]))

def tracks(k):
    a=np.load(k+'.npy')
    mid=lambda i:(a[:,i,:2]+a[:,i+1,:2])/2
    hip=mid(23)
    shoulder=mid(11)
    grip=mid(15)
    return np.column_stack([hip,shoulder-hip,grip-hip,a[:,11,1]-a[:,12,1]])

def drive():
    # Side view. Downweight the start of the run after frame 458.
    a=tracks('drive')[444-429:462-429]
    hx,hy,sx,sy,gx,gy,dy=sample(a,np.arange(444,462),452.85).T
    return np.stack([(hx-262)/170,(201-hy)/170,np.arctan2(sx,-sy),gx/170,-gy/170,-dy/80],1)

def pull():
    # Bowler crosses the image. Manually digitized pixels for hips,
    # shoulder centre and gloves in a 220 x 264 crop at (360,125).
    # Occluded grip after frame 101 estimated between visible frames.
    a=tracks('pull')[90-77:95-77].copy()
    a[:,:2]-=[130,15]
    a*=.55
    fix=np.array([
      [95,137,135,109,92,64,120,13],[96,138,131,109,90,63,119,5],
      [97,139,123,107,83,68,126,-7],[98,138,117,108,76,84,123,-15],
      [99,133,113,107,70,114,111,-26],[100,129,108,106,67,137,105,-24],
      [101,127,105,105,66,151,94,-19],[102,125,104,103,66,163,75,-13],
      [103,124,102,103,63,169,64,-8],[104,125,101,104,61,170,53,-5],
      [105,125,101,104,60,160,47,-4],[107,127,102,105,59,154,43,-3],
      [108,128,102,107,59,153,42,-2]],float)
    fix[:,3:5]-=fix[:,1:3]
    fix[:,5:7]-=fix[:,1:3]
    hx,hy,sx,sy,gx,gy,dy=sample(np.vstack([a,fix[:,1:]]),np.r_[90:95,fix[:,0]],98.75).T
    # Front view, positive X to the off side.
    return np.stack([(125-hx)/155,(145-hy)/155,np.arctan2(-sx,-sy),-gx/155,-gy/155,-dy/44],1)

def sweep():
    # Two opposed broadcast views (11 mirrored), compensate lens zoom by
    # estimated pixels/metre from standing height and foreground scale.
    clips=[]
    for name,start,center,scale in [('swb10',19,28.25,[113,147,195]),('swb11',14,23.8,[104,141,169])]:
        a=np.load(name+'.npy')
        data=tracks(name)
        # Lose the keeper's lock and the obscured gloves in the crossover.
        ix=np.arange(len(a))
        if name=='swb10':ix=np.delete(ix,[6,7,9,15])
        unit=np.interp(ix,[0,9,17],scale)
        hx,hy,sx,sy,gx,gy,dy=data[ix].T
        ankle=np.max(a[ix,27:29,1],axis=1)
        metrics=np.stack([(ankle-hy)/unit,-sy/unit,
                   np.arctan2(-sx,-sy),-gx/unit,-gy/unit,-dy/unit],1)
        clips.append(sample(metrics,start+ix,center))
    return np.mean(clips,axis=0)
if __name__=='__main__':
 print(json.dumps({k:v.round(4).tolist() for k,v in [('Cover drive',drive()),('Pull',pull()),('Sweep',sweep())]},separators=(',',':')))
