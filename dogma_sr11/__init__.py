"""DOGMA SR11 for ComfyUI. Local tensors and a bundled expansion graph."""
import numpy as np
import cv2 as cv
import torch
from .cucitura import coords, route, profile_masks, protect_dark_regions

def as_bytes(t):
    return (t.detach().to(device="cpu",dtype=torch.float32)*255.).clamp_(0,255).to(torch.uint8).numpy()

def quantize(t):
    cpu=t.detach().to(device="cpu",dtype=torch.float32)
    return (cpu*255.).clamp_(0,255).floor_().div_(255.)

def rgb(a):
    return torch.from_numpy(np.ascontiguousarray(a)).float().div_(255.)

def composite(dst,src,alpha):
    # Stessa aritmetica di ImageCompositeMasked. Raccordo limitato alla sola fascia in comune.
    for y in range(0,dst.size(0),256):
        sl=slice(y,y+256)
        m=rgb(alpha[sl]).unsqueeze(-1)
        dst[sl]=m*src[sl]+(1.-m)*dst[sl]

class DOGMASR11Intermedio:
    @classmethod
    def INPUT_TYPES(cls):return {"required":{"image":("IMAGE",)}}
    RETURN_TYPES=("IMAGE",)
    RETURN_NAMES=("RGB",)
    FUNCTION="apply"
    CATEGORY="DOGMA/SR11"
    DESCRIPTION="Riproduce il passaggio PNG RGB a 8 bit usato fra le fasi. Nessun file temporaneo."
    def apply(self,image):
        return (quantize(image),)

class DOGMASR11Ricomponi:
    @classmethod
    def INPUT_TYPES(cls):
        return {"required":{
          "tasselli":("IMAGE",),"base":("IMAGE",),
          "x":("INT",{"forceInput":True}),"y":("INT",{"forceInput":True}),
          "larghezza":("INT",{"forceInput":True}),"altezza":("INT",{"forceInput":True}),
          "sovrapposizione":("INT",{"default":112,"min":16,"max":512,"step":1}),
          "profilo":("BOOLEAN",{"default":True}),
          "raccordo":("INT",{"default":13,"min":3,"max":48}),
        }}
    INPUT_IS_LIST=True
    RETURN_TYPES=("IMAGE",)
    RETURN_NAMES=("SR11",)
    FUNCTION="run"
    CATEGORY="DOGMA/SR11"
    DESCRIPTION="Calcola le giunture in base alla trama e protegge il profilo del soggetto su fondo chiaro uniforme."
    def run(self,tasselli,base,x,y,larghezza,altezza,sovrapposizione,profilo,raccordo):
        x,y,w,h,ov,edge=[int(p[0]) for p in (x,y,larghezza,altezza,sovrapposizione,raccordo)]
        if len(base)!=1 or base[0].ndim!=4 or base[0].shape[0]!=1:
            raise ValueError("SR11 richiede una singola immagine di riferimento.")
        ref=base[0].detach().cpu().float()[0,:,:,:3]
        if x<0 or y<0 or x+w>ref.shape[1] or y+h>ref.shape[0]:
            raise ValueError("Coordinate fuori dall'immagine di riferimento.")
        if not tasselli or any(t.ndim!=4 or t.shape[0]!=1 or t.shape[-1]!=3 for t in tasselli):
            raise ValueError("Usare la lista RGB di SplitImageToTileList, un elemento per ogni riquadro.")
        size=int(tasselli[0].shape[1])
        if size!=1024 or any(tuple(t.shape[1:3])!=(size,size)for t in tasselli):
            raise ValueError("Questo preset SR11 richiede tasselli 1024 x 1024.")
        X,Y=coords(w,size,ov),coords(h,size,ov)
        if len(tasselli)!=len(X)*len(Y):
            raise ValueError("Verificare la sovrapposizione del nodo di divisione e del nodo SR11.")
        result=ref.clone()
        area=result[y:y+h,x:x+w]
        for j,yy in enumerate(Y):
            row=torch.empty((size,w,3),dtype=torch.float32)
            for i,xx in enumerate(X):
                tex=as_bytes(tasselli[j*len(X)+i][0])
                src=rgb(tex)
                if i:
                    d=X[i-1]+size-xx
                    alpha=route(prev[:,-d:,::-1].copy(),tex[:,:d,::-1].copy())
                    composite(row[:,xx:xx+d],src[:,:d],alpha)
                else:d=0
                row[:,xx+d:xx+size]=src[:,d:]
                prev=tex
            rendered=as_bytes(row)
            if j:
                d=Y[j-1]+size-yy
                alpha=route(last[-d:,:,::-1].copy(),rendered[:d,:,::-1].copy(),True)
                composite(area[yy:yy+d],rgb(rendered[:d]),alpha)
            else:d=0
            area[yy+d:yy+size]=rgb(rendered[d:])
            last=rendered
        for z in range(0,h,256):
            area[z:z+256]=quantize(area[z:z+256])
        if bool(profilo[0]):
            interior,borders=profile_masks(cv.cvtColor(as_bytes(ref),cv.COLOR_RGB2BGR),(x,y,w,h),edge)
            section=ref[y:y+h,x:x+w]
            gray=lambda v:cv.cvtColor(as_bytes(v),cv.COLOR_RGB2GRAY)
            interior,_=protect_dark_regions(gray(section),gray(area),interior)
            for z in range(0,h,256):
                sl=slice(z,z+256)
                m=rgb(interior[sl]).unsqueeze(-1)
                area[sl]=m*area[sl]+(1.-m)*section[sl]
            for ox,oy,dx,dy,cw,ch,mask in borders:
                air=section[oy+dy:oy+dy+ch,ox+dx:ox+dx+cw]
                composite(area[oy:oy+ch,ox:ox+cw],air,mask)
        return (result.unsqueeze(0),)

NODE_CLASS_MAPPINGS={"DOGMASR11Intermedio":DOGMASR11Intermedio,"DOGMASR11Ricomponi":DOGMASR11Ricomponi}
NODE_DISPLAY_NAME_MAPPINGS={"DOGMASR11Intermedio":"SR11 \u00b7 Intermedio RGB","DOGMASR11Ricomponi":"SR11 \u00b7 Ricomposizione e profilo"}

class DOGMASR11Serie:
    @classmethod
    def INPUT_TYPES(cls):
        return {"required":{
            "originale":("IMAGE",{"rawLink":True}),
            "denoise":("FLOAT",{"min":0.05,"max":1.0,"step":0.01,"default":0.53}),
            "profilo":("BOOLEAN",{"default":True}),
            "raccordo":("INT",{"default":13,"min":3,"max":48})
        }}
    RETURN_TYPES=("IMAGE",)
    RETURN_NAMES=("master",)
    FUNCTION="execute"
    CATEGORY="DOGMA/SR11"
    DESCRIPTION="Vista quadrata da 860 px. Ideogram 4.6 in due passate, SolordZ, cucitura e profilo. Preset per fondale uniforme."
    def execute(self,originale,denoise,profilo,raccordo):
        import json
        from pathlib import Path
        from comfy_execution.graph_utils import GraphBuilder,is_link
        if not is_link(originale):
            raise TypeError("Collegare al nodo il PNG originale tramite un nodo di caricamento.")
        stock=json.loads(Path(__file__).with_name("fasi.json").read_text(encoding="utf-8"))
        stock["220"]["inputs"]["denoise"]=float(denoise)
        stock["226"]["inputs"].update(profilo=bool(profilo),raccordo=int(raccordo))
        graph=GraphBuilder()
        nodes={k:graph.node(n["class_type"],id=k) for k,n in stock.items()}
        for k,n in stock.items():
            for name,value in n["inputs"].items():
                if is_link(value):
                    parent,port=value
                    value=originale if parent=="1" else nodes[parent].out(port)
                nodes[k].set_input(name,value)
        return {"result":(nodes["226"].out(0),),"expand":graph.finalize()}

NODE_CLASS_MAPPINGS["DOGMASR11Serie"]=DOGMASR11Serie
NODE_DISPLAY_NAME_MAPPINGS["DOGMASR11Serie"]="SR11 \u00b7 Da 860 px a 8K"
