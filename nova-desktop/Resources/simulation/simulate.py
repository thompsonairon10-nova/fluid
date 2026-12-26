"""Zero-gravity position-based fluid proof of concept.
Two droplets collide, using a poly6 density constraint and velocity relaxation.
The surface is sampled from actual particle positions and extracted by marching
cubes. Not a calibrated laboratory water simulation.
"""
import json
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes

out=Path(__file__).resolve().parent
rng=np.random.default_rng(210)
spacing=.083
h=2.12*spacing
dt=1/100
def sphere(radius,center):
    v=np.arange(-radius,radius+spacing,spacing)
    a=np.stack(np.meshgrid(v,v,v,indexing='ij'),-1).reshape(-1,3)
    a=a[np.linalg.norm(a,axis=1)<radius-.015]
    return a+np.asarray(center)+rng.uniform(-.006,.006,a.shape)
left=sphere(.58,[-.65,0,-.12])
right=sphere(.65,[.70,.06,.17])
p=np.concatenate([left,right])
v=np.concatenate([np.tile([2.9,.08,.20],(len(left),1)),np.tile([-2.65,-.05,-.17],(len(right),1))])
n=len(p)
def kernel(r2):
    return np.maximum(0,1-r2/h**2)**3
grid=np.arange(-2*spacing,2*spacing+.0001,spacing)
lattice=np.stack(np.meshgrid(grid,grid,grid,indexing='ij'),-1).reshape(-1,3)
rho0=kernel(np.sum(lattice*lattice,axis=1)).sum()
def accumulate(ids,values):
    return np.stack([np.bincount(ids,weights=values[:,i],minlength=n) for i in range(3)],axis=1)
def neighbors(q):
    pairs=cKDTree(q).query_pairs(h,output_type='ndarray')
    i,j=pairs.T
    diff=q[i]-q[j];r2=np.sum(diff*diff,axis=1);distance=np.sqrt(np.maximum(r2,1e-12))
    return i,j,diff,r2,distance
def solve(q):
    i,j,diff,r2,d=neighbors(q)
    w=kernel(r2)
    dens=1+np.bincount(i,w,minlength=n)+np.bincount(j,w,minlength=n)
    grad=-(6/h**2)*np.maximum(0,1-r2/h**2)[:,None]**2*diff/rho0
    g=accumulate(i,grad)-accumulate(j,grad)
    sq=np.sum(grad*grad,axis=1)
    denom=np.sum(g*g,axis=1)+np.bincount(i,sq,minlength=n)+np.bincount(j,sq,minlength=n)+.08
    lam=-np.maximum(0,dens/rho0-1)/denom
    # Artificial pressure prevents clumping at the surface.
    corr=-.0015*(w/kernel((.3*h)**2))**4
    change=(lam[i]+lam[j]+corr)[:,None]*grad
    delta=accumulate(i,change)-accumulate(j,change)
    return q+np.clip(delta,-.022,.022)
def mesh(points,index):
    voxel=.030
    lo=points.min(axis=0)-.20
    dims=np.ceil((points.max(axis=0)-lo+.20)/voxel).astype(int)+1
    assert int(np.prod(dims))<12_000_000
    density=np.zeros(dims,dtype=np.float32)
    xyz=(points-lo)/voxel
    base=np.floor(xyz).astype(int);r=xyz-base
    for x in [0,1]:
        for y in [0,1]:
            for z in [0,1]:
                off=np.array([x,y,z])
                w=np.prod(np.where(off,r,1-r),axis=1)
                ix=base+off
                np.add.at(density,tuple(ix.T),w)
    density=gaussian_filter(density,sigma=.068/voxel,mode='constant')
    level=(voxel/spacing)**3*.39
    verts,faces,_,_=marching_cubes(density,level=level,spacing=(voxel,)*3)
    verts+=lo
    path=out/f'water-{index:03}.obj'
    with path.open('w') as f:
        f.write('# Surface extracted from position-based liquid particle simulation\n')
        np.savetxt(f,verts,fmt='v %.6f %.6f %.6f')
        np.savetxt(f,faces+1,fmt='f %d %d %d')
    counts=cKDTree(points).query_ball_point(points, h,return_length=True)
    droplets=points[counts<=3]
    np.save(out/f'droplets-{index:03}.npy',droplets[:70])
    print(json.dumps(dict(frame=index,vertices=len(verts),faces=len(faces),particles=n,detached=len(droplets),extent=np.ptp(points,axis=0).round(3).tolist())),flush=True)
for step in range(1,42):
    # A small pairwise cohesion force approximates surface tension.
    i,j,diff,r2,d=neighbors(p)
    unit=diff/d[:,None];cohesion=(d/h)**2*(1-d/h)**2
    force=unit*cohesion[:,None]*2.4
    v+=dt*(-accumulate(i,force)+accumulate(j,force))
    old=p.copy()
    q=p+dt*v
    for _ in range(3):q=solve(q)
    v=(q-old)/dt
    i,j,_,r2,_=neighbors(q)
    dv=(v[j]-v[i])*kernel(r2)[:,None]*.045
    v+=accumulate(i,dv)-accumulate(j,dv)
    v*=.997
    p=q
    if 10 <= step <= 32:mesh(p,step)
