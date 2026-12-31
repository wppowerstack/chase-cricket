"""Build cricket character meshes from the CC0 MakeHuman base and default skeleton."""
from pathlib import Path
import numpy as np, json, collections, os, fast_simplification
from scipy.spatial import cKDTree
src=Path(os.environ.get('HUMAN_SOURCE','/tmp/human'))
groups=collections.defaultdict(list);verts=[]
for line in open(src/'base.obj'):
 a=line.split()
 if not a:continue
 if a[0]=='v':verts.append(list(map(float,a[1:])))
 if a[0]=='g':group=a[1]
 if a[0]=='f':groups[group].append([int(i.split('/')[0])-1 for i in a[1:]])
v=np.array(verts)
targets=['asian-male-young','caucasian-male-young','universal-male-young-maxmuscle-averageweight']
for name,factor in zip(targets,[.56,.44,.72]):
 delta=np.loadtxt(src/(name+'.target'))
 v[delta[:,0].astype(int)]+=delta[:,1:]*factor
body=np.unique(groups['body'])
j={g[6:]:v[np.unique(f)].mean(0) for g,f in groups.items() if g.startswith('joint-')}
v-=j['pelvis']; scale=1.845/np.ptp(v[body,1]);v*=scale
j={k:(q-j['pelvis'])*scale for k,q in j.items()}
bind=np.array([j[d+'-'+n] for d in ['r','l'] for n in ['shoulder','elbow','hand','upper-leg','knee','ankle']])
weights=np.zeros((len(v),10))
for k,pairs in json.load(open(src/'weights'))['weights'].items():
 d=0 if k.endswith('.R') else 4
 b=0
 if k.startswith(('upperarm','shoulder')): b=2+d
 elif k.startswith(('lowerarm','finger','metacarpal','wrist','hand')): b=3+d
 elif k.startswith('upperleg'): b=4+d
 elif k.startswith(('lowerleg','toe','foot')): b=5+d
 elif k.startswith(('head','jaw','neck01','eye','face','oculi','oris','levator','tongue','orbicularis')): b=1
 for i,w in pairs:weights[i,b]+=w
weights[weights.sum(1)==0,0]=1
weights/=weights.sum(1)[:,None]
F=np.array(groups['helper-tights']);mid=v[F].mean(1)
F=F[(mid[:,1]<.592)&(mid[:,1]>-.90)&~((abs(mid[:,0])>.457)&(mid[:,2]>.205))]
H=np.array(groups['body']);H=H[v[H,1].mean(1)>.527]
ids,idx=np.unique(np.vstack([F,H]),return_inverse=True)
Q=v[ids];W=weights[ids];W[Q[:,1]>.64]=np.eye(10)[1]
vs=list(Q);ws=list(W);tri=[];edges={}
for i,face in enumerate(idx.reshape(-1,4)):
 a,b,c,d=face
 if i>=len(F):
  tri.extend([(a,b,c),(a,c,d)]);continue
 e=[]
 for u,r in [(a,b),(b,c),(c,d),(d,a)]:
  k=tuple(sorted((u,r)))
  if k not in edges:
   edges[k]=len(vs);vs.append((Q[u]+Q[r])/2);ws.append((W[u]+W[r])/2)
  e.append(edges[k])
 o=len(vs);vs.append(Q[face].mean(0));ws.append(W[face].mean(0))
 for l,h in enumerate(face):tri.extend([(h,e[l],o),(h,o,e[l-1])])
q=np.array(vs);w=np.array(ws);t=np.array(tri,dtype='int32')
norm=np.zeros_like(q)
nn=np.cross(q[t[:,1]]-q[t[:,0]],q[t[:,2]]-q[t[:,0]])
for i in range(3):np.add.at(norm,t[:,i],nn)
norm/=np.maximum(1e-7,np.linalg.norm(norm,axis=1))[:,None]
mask=np.zeros(len(q),bool);mask[:len(ids)]=np.isin(ids,body)
x,y,z=q.T
arm=w[:,[2,3,6,7]].sum(1)
sleeve=np.where(arm>.45,(abs(x)-.199)*.658-(y-.486)*.753,-1)
folds=.005*np.sin(105*y+8*np.sin(x*11)+z*22)*np.exp(-((y-.09)/.11)**2)+.004*np.sin(98*y+12*x+8*z)*np.exp(-((y+.45)/.14)**2)+.003*np.cos(165*y+8*z)*np.exp(-((y+.79)/.1)**2)
ease=.011+.005*np.clip(-14*y,0,1)+.009*np.exp(-((y-.112)/.1)**2)+folds
ease=np.where(sleeve>.17,-.002,ease)+.008*((sleeve>.14)&(sleeve<.17))
mat=np.zeros(len(q),dtype='u1')
mat[mask|(sleeve>.164)]=3
mat[mask&((y>.795)|((y<.707)&(y>.627)&(z>.094-abs(x)*.3))|((y<.764)&(y>.749)&(abs(x)<.062)&(z>.131)))]=4
decal=(abs(x)<.155)&(z<-.052)&(y>.12)&(y<.49)&(arm<.04)
q+=norm*np.where(mask,0,ease)[:,None]
bones=np.argsort(-w,axis=1)[:,:4];bw=np.take_along_axis(w,bones,axis=1);bw/=bw.sum(1)[:,None]
tree=cKDTree(q)
for name,count in [('athlete',None),('match',6600),('distance',1600)]:
 Q,T=fast_simplification.simplify(q,t,target_count=count) if count else (q,t)
 near=tree.query(Q)[1] if count else np.arange(len(Q))
 with open('dist/'+name+'.bin','wb') as f:
  for typ,arr in [('<u4',[len(Q),T.size,decal[near].sum()]),('<f4',bind),('<f4',Q),('u1',bones[near]),('u1',np.rint(255*bw[near])),('u1',mat[near]),('u1',decal[near]),('<u2',T)]:np.asarray(arr,dtype=typ).tofile(f)
 print(name,len(Q),len(T))
