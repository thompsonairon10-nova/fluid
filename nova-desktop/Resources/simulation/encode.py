from pathlib import Path
import numpy as np, json, base64
data=[]
for p in sorted(Path('.').glob('water-*.obj')):
 v=[];f=[]
 for l in p.open():
  if l.startswith('v '):v.append([float(x) for x in l.split()[1:]])
  elif l.startswith('f '):f.append([int(x)-1 for x in l.split()[1:]])
 v=np.asarray(v,dtype=np.float32);f=np.asarray(f,dtype=np.int32)
 vol=np.einsum('ij,ij->i',v[f[:,0]],np.cross(v[f[:,1]],v[f[:,2]])).sum()/6
 if vol<0:f=f[:,[0,2,1]]
 normal=np.zeros_like(v);cross=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
 for i in range(3):np.add.at(normal,f[:,i],cross)
 normal/=np.maximum(np.linalg.norm(normal,axis=1,keepdims=True),1e-10)
 assert np.isfinite(v).all() and len(v)<65536 and f.min()>=0 and f.max()<len(v)
 assert np.abs(v).max()<3
 # Convert to Y-up, preserving handedness using a proper rotation.
 v=v[:,[0,2,1]];v[:,2]*=-1
 normal=normal[:,[0,2,1]];normal[:,2]*=-1
 frame=int(p.stem.split('-')[1]);drops=np.load(f'droplets-{frame:03}.npy').astype(np.float32)
 if len(drops):drops=drops[:,[0,2,1]];drops[:,2]*=-1
 enc=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode('ascii')
 data.append({'frame':frame,'p':enc(np.round(v*10000).astype('<i2')),'n':enc(np.round(normal*127).astype('i1')),'i':enc(f.astype('<u2')),'d':enc(np.round(drops*10000).astype('<i2')),'triangles':len(f)})
assert len(data)==23
Path('src/frames.js').write_text('export const frames='+json.dumps(data,separators=(',',':'))+';\n')
print('Encoded',len(data),'actual simulated mesh frames;',sum(x['triangles'] for x in data),'triangles across frames')
