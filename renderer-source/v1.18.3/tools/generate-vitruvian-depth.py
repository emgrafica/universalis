from pathlib import Path
import numpy as np,json,hashlib
from PIL import Image
import onnxruntime as ort
import argparse
cli=argparse.ArgumentParser();cli.add_argument('--model-dir',type=Path,required=True);cli.add_argument('--assets',type=Path,default=Path(__file__).resolve().parents[1]/'studio-persistent-soundcloud/assets');args=cli.parse_args()
a=args.assets;model=args.model_dir/'model.onnx'
im=Image.open(a/'vitruvian-relief.png').convert('RGB');s=518/max(im.size);w=round(im.width*s/14)*14;h=round(im.height*s/14)*14
x=np.asarray(im.resize((w,h),Image.Resampling.BICUBIC),np.float32)/255
x=((x-np.array([.485,.456,.406],np.float32))/np.array([.229,.224,.225],np.float32)).transpose(2,0,1)[None].copy()
o=ort.SessionOptions();o.intra_op_num_threads=4
ss=ort.InferenceSession(str(model),sess_options=o,providers=['CPUExecutionProvider']);dep=ss.run(None,{ss.get_inputs()[0].name:x})[0].squeeze();lo,hi=np.percentile(dep,[2,98]);norm=np.clip((dep-lo)/(hi-lo),0,1)
Image.fromarray(np.uint8(norm*255)).save(a/'vitruvian-relief-depth.png')
(a/'vitruvian-depth-provenance.json').write_text(json.dumps({'method':'Depth Anything v2 small, local CPU; estimated single-image relative inverse depth','model_sha256':hashlib.sha256(model.read_bytes()).hexdigest(),'source_sha256':hashlib.sha256((a/'vitruvian-relief.png').read_bytes()).hexdigest(),'isometric_references':'User-supplied left/right views retained as references, not fused into an asserted 3D scan','limitation':'Visible-surface relief only; no unseen surfaces reconstructed'},indent=2))
print('Estimated Vitruvian depth created',w,h)
