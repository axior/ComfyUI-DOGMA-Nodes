import cv2 as cv
import numpy as np

def pale_boundary(patch):
 # Casi in cui intonaco e fondale hanno una luminosita molto simile su un
 # lungo tratto verticale. Misura il lato interno 60-92 px oltre il profilo.
 a=patch[::4,::4]
 h,w=a.shape[:2]
 if h<300 or w<90:return False
 bg=np.median(np.concatenate([a[:,:5],a[:,-5:]],axis=1).reshape(-1,3),axis=0)
 b=a[:,:,0].astype(np.float32)
 dist=np.maximum(np.abs(b-bg[0]),np.abs(b-a[:,:,2]-(bg[0]-bg[2])))
 rows=np.arange(h)
 for field in (dist,dist[:,::-1]):
  x=np.argmax(field>25,axis=1)
  valid=(x>20)&(x<w-40)&(abs(x-np.roll(x,30))<5)&(abs(x-np.roll(x,-30))<5)
  level=np.median([field[rows,np.minimum(w-1,x+delta)]for delta in (15,17,19,21,23)],axis=0)
  if np.max(np.convolve((valid&(level<50)).astype(np.float32),np.ones(300),'valid'))>=270:return True
 return False

def detached_lines(contours,w,h):
 for c in contours:
  if cv.contourArea(c)<=max(150,w*h*.00008):continue
  dim=cv.boundingRect(c)[2:]
  if min(dim)<18 and max(dim)>=256:return True
 return False

def continuous_profile(matte,contours):
 # Si presume un unico soggetto. Escludi frange staccate e chiudi le sottili
 # intrusioni del cielo tra il corpo dell'edificio e il suo profilo.
 silhouette=np.zeros_like(matte)
 cv.drawContours(silhouette,[max(contours,key=cv.contourArea)],-1,1,-1)
 kernel=cv.getStructuringElement(cv.MORPH_ELLIPSE,(29,29))
 closed=cv.morphologyEx(silhouette,cv.MORPH_CLOSE,kernel)
 smooth=cv.morphologyEx(closed,cv.MORPH_OPEN,cv.getStructuringElement(cv.MORPH_ELLIPSE,(11,11)))
 return smooth

def protect_dark_regions(base,surface,interior):
 # Confronto sull'intera area, in luminanza a 8 bit. Rifiuta nuove macchie chiare
 # compatte nelle ombre quando il riferimento non contiene luci nelle vicinanze.
 hi=cv.dilate(cv.GaussianBlur(base,(7,7),1.25),np.ones((25,25),np.uint8))
 sr=cv.GaussianBlur(surface,(3,3),.65)
 seeds=((sr>148)&(hi<114)&(cv.subtract(sr,hi)>65)&(interior>230)).astype(np.uint8)
 if not np.any(seeds):return interior,0
 count,labels,stats,_=cv.connectedComponentsWithStats(seeds,8)
 relevant=[i for i in range(1,count) if 16<=stats[i,4]<=1000 and max(stats[i,2:4])<=58]
 if not relevant:return interior,0
 new=interior.copy()
 for i in relevant:
  x,y,w,h,_=stats[i]
  region=np.s_[max(0,y-54):y+h+54,max(0,x-54):x+w+54]
  dist=cv.distanceTransform((labels[region]!=i).astype(np.uint8),cv.DIST_L2,5)
  a=np.clip((dist-12)/32.,0,1)
  weight=a*a*(3-2*a)
  new[region]=np.minimum(new[region],np.rint(interior[region]*weight).astype(np.uint8))
 return new,len(relevant)

def coords(length,sz=1024,ov=112):
 if length<sz:raise ValueError('Soggetto troppo piccolo')
 out=[0]
 while out[-1]+sz<length:out.append(min(length-sz,out[-1]+sz-ov))
 return out

# Percorso a costo minimo fra due tasselli. Il motore genera esclusivamente pesi e coordinate.
def route(a,b,swap=False):
 if swap:a,b=a.swapaxes(0,1),b.swapaxes(0,1)
 h,w=a.shape[:2]; t=np.arange(w,dtype=np.float32)
 gap=max(4,min(int(w*.15),62))
 def luma(x):return cv.cvtColor(x,cv.COLOR_BGR2GRAY).astype(np.float32)
 p,q=map(luma,(a,b))
 ga=cv.GaussianBlur(p,(5,5),1.1);gb=cv.GaussianBlur(q,(5,5),1.1)
 d=cv.absdiff(a,b).astype(np.float32).mean(2)
 edge=sum(np.abs(cv.Sobel(ga,-1,j,1-j)-cv.Sobel(gb,-1,j,1-j)) for j in (0,1))
 error=.37*d+.45*np.abs(ga-gb)+.055*edge+.25*np.abs((p-ga)-(q-gb))
 error=.5*error+.5*cv.GaussianBlur(error,(9,9),2.1)
 cost=error+4.0*((t-(w-1)/2)/(w/2))**2
 cost[:,:gap]=1e6;cost[:,-gap:]=1e6
 back=np.zeros((h,w),np.int8)
 prev=cost[0];temp=np.full((3,w),1e8,np.float32)
 for j in range(1,h):
  temp[0,1:]=prev[:-1]+.55;temp[1,:]=prev;temp[2,:-1]=prev[1:]+.55
  back[j]=np.argmin(temp,axis=0).astype(np.int8)-1
  prev=cost[j]+temp.min(0)
 path=np.empty(h,np.int32);path[-1]=np.argmin(prev)
 for j in range(h-1,0,-1):path[j-1]=path[j]+back[j,path[j]]
 dist=t[None,:]-path[:,None]
 weight=np.clip(.5+dist/7.,0.,1.)
 weight=weight*weight*(3.-2.*weight)
 weight=cv.GaussianBlur(weight,(7,7),.97)
 # Allarga leggermente la transizione se le versioni coincidono.
 loose=cv.GaussianBlur(weight,(39,39),6.)
 agree=np.clip(1-cv.blur(error,(9,9))/9,0,1)
 weight=weight+.47*agree*(loose-weight)
 alpha=np.rint(weight*255).astype(np.uint8)
 return alpha.T if swap else alpha
def profile_masks(bgr,bb,edge=13,outer=1.):
 x,y,w,h=bb
 # Il fondale deve essere quasi uniforme. Solo aree in continuita con l'esterno.
 corners=np.vstack([bgr[:64,:64].reshape(-1,3),bgr[-64:,-64:].reshape(-1,3),bgr[:64,-64:].reshape(-1,3),bgr[-64:,:64].reshape(-1,3)])
 bg=np.median(corners,axis=0)
 if np.median(np.abs(corners-bg))>14:raise ValueError('Fondo non uniforme. Disattivare profilo')
 patch=bgr[y:y+h,x:x+w]
 # Stima robusta del colore del fondo su un piccolo reticolo.
 local=cv.resize(patch,(max(w//24,1),max(h//24,1)),interpolation=cv.INTER_AREA)
 local=cv.dilate(local,np.ones((3,3),np.uint8))
 coef=cv.resize(np.clip(local[:,:,0].astype(np.float32),bg[0]-13,bg[0]+12),(w,h))
 b=patch[:,:,0].astype(np.float32)
 chroma=b-patch[:,:,2].astype(np.float32)
 dist=np.maximum(np.abs(b-coef),np.abs(chroma-(bg[0]-bg[2]))*.84)
 limit=np.clip(.425*cv.dilate(dist,np.ones((15,15),np.uint8)),16,76)
 approx=(dist>limit).astype(np.uint8)
 approx=cv.morphologyEx(approx,cv.MORPH_CLOSE,np.ones((3,3),np.uint8))
 contours,_=cv.findContours(approx,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
 matte=np.zeros_like(approx)
 cv.drawContours(matte,[c for c in contours if cv.contourArea(c)>max(150,w*h*.00008)],-1,1,-1)
 pale=pale_boundary(patch)
 repair=detached_lines(contours,w,h) or pale
 if repair:
  matte=continuous_profile(matte,contours)
  # Riduci la frangia luminosa esterna quando ripete il contorno a pochi pixel.
  near=cv.distanceTransform(matte,cv.DIST_L2,5)<17
  bound=np.clip(.43*cv.dilate(dist,np.ones((13,37),np.uint8)),17,59)
  matte[near & (dist<bound)]=0
  outline,_=cv.findContours(matte,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
  matte=continuous_profile(matte,outline)
  if pale:
   # Sui muri chiari le fughe possono avere lo stesso colore del cielo.
   # Recupera la continuita verticale, conservando l'inclinazione del muro.
   # Calcola una seconda sagoma senza lasciare che la fuga scura vicina
   # innalzi la soglia su malta e intonaco. I dettagli interni restano pieni.
   solid=((dist>35)|(np.abs(chroma-(bg[0]-bg[2]))>26)).astype(np.uint8)
   solid=cv.morphologyEx(solid,cv.MORPH_OPEN,np.ones((5,5),np.uint8))
   solid=cv.morphologyEx(solid,cv.MORPH_CLOSE,cv.getStructuringElement(cv.MORPH_ELLIPSE,(23,23)))
   bright,_=cv.findContours(solid,cv.RETR_EXTERNAL,cv.CHAIN_APPROX_SIMPLE)
   matte=continuous_profile(solid,bright)
   matte=cv.morphologyEx(matte,cv.MORPH_CLOSE,np.ones((77,1),np.uint8))
   # Escludi dalla sagoma la debole fascia grigia sotto i tratti di base
   # quasi rettilinei. Preserva le discontinuita maggiori e i bordi scuri.
   cols=np.arange(w)
   bottom=h-1-np.argmax(matte[::-1],axis=0)
   bottom[matte[bottom,cols]==0]=-1
   smooth=cv.GaussianBlur(bottom.astype('f')[None,:],(125,1),22)[0]
   close=np.abs(bottom-smooth)<10
   shadow=dist[bottom.clip(0,h-1),cols]
   weight=cv.GaussianBlur((close&(shadow<60)&(bottom>h*.78)).astype('f')[None,:],(65,1),12)[0]
   trim=np.rint(np.clip(weight*(bottom-smooth+8),0,17)).astype(np.int32)
   for k in range(17):
    keep=(trim>k)&(bottom>h*.78)&close
    matte[bottom[keep]-k,cols[keep]]=0
 if not .015<matte.mean()<.985:raise ValueError('Contorno non valido. Disattivare profilo')
 inside=cv.distanceTransform(matte,cv.DIST_L2,5)
 outside=cv.distanceTransform(1-matte,cv.DIST_L2,5)
 def ramp(v):
  v=np.clip(v,0,1)
  return v*v*(3.-2.*v)
 subject=ramp((inside-4.0)/(edge*1.65))
 # Raccordo antialias con il fondo in una fascia esterna stretta.
 cleanup=cv.GaussianBlur((outside>.5).astype(np.float32),(7,7),.84)*ramp((19-outside)/9)*outer
 if repair:cleanup=cv.GaussianBlur((outside>.5).astype(np.float32),(7,7),.90)*ramp((66-outside)/19)*outer
 # Pesi per il campionamento del fondo. Ottengo il colore dalle aree libere del master.
 iy,ix=np.nonzero(cleanup>.001)
 shift=76 if repair else 26
 dirs=[(0,-shift),(shift,0),(0,shift),(-shift,0)]
 if repair:dirs.extend([(dx,dy)for dx in (-shift,shift)for dy in (-shift,shift)])
 influence=[]
 for dx,dy in dirs:
  sample=outside[np.clip(iy+dy,0,h-1),np.clip(ix+dx,0,w-1)]
  if repair:
   error=dist[np.clip(iy+dy,0,h-1),np.clip(ix+dx,0,w-1)]
   sample=sample*ramp((14-error)/8)
  influence.append(ramp((sample-10)/17.)**2)
 influence=np.array(influence)
 rawsum=influence.sum(0)
 influence*=cleanup[iy,ix]/np.maximum(rawsum,.09)
 res=[]
 remain=np.ones(len(ix),np.float32)
 for k in reversed(range(len(dirs))):
  dx,dy=dirs[k]
  weight=np.zeros((h,w),np.uint8)
  weight[iy,ix]=np.rint(255*np.clip(influence[k]/np.maximum(remain,1.e-6),0,1)).astype(np.uint8)
  remain-=influence[k]
  ox=max(0,-dx);oy=max(0,-dy);cw=w-abs(dx);ch=h-abs(dy)
  mask=weight[oy:oy+ch,ox:ox+cw].copy()
  res.insert(0,(ox,oy,dx,dy,cw,ch,mask))
 return np.rint(subject*255).astype(np.uint8),res
