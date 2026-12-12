import {el,wireInfo} from './controls.js';
import {smoothZone} from './polygon.js';
import {measureMany} from './fun-zone.js';

/* ---------- Fun zone shading, shared by the parameter polygon (pad.js) and square (square.js) ----------
   A system can say where its drawings are interesting in one of three ways:
   - fun(P): an exact test (Lorenz), checked at every pixel;
   - funLyap: a threshold on the largest Lyapunov exponent;
   - funDim: a threshold on the box-counting dimension of the drawn path.
   The last two are too slow for every pixel: they are measured on a coarse grid in Web Workers (fun-zone.js), cached
   per system and control, smoothed into one solid region (smoothZone) and interpolated between grid points.
   The zone is a raster mask over a tinted rectangle, placed just above the control's fill. */
const NS='http://www.w3.org/2000/svg',cache={};
export const hasFun=s=>!!(s.fun||s.funLyap||s.funDim);

/* Legend: swatch, 'Fun zone' and the system's ? tip. While a scan runs, the swatch is a spinner of the same size (class
   busy), so the text never changes; screen readers get the busy state from the swatch's label and aria-busy. */
export function funLegend(s){
  const key=el('div','funKey'),lw=el('div','lw'),sw=el('i'),t=el('span');
  const busy=on=>{
    sw.classList.toggle('busy',on);key.setAttribute('aria-busy',String(on));
    if(on){sw.removeAttribute('aria-hidden');sw.setAttribute('role','img');sw.setAttribute('aria-label','Computing the fun zone');}
    else{sw.removeAttribute('role');sw.removeAttribute('aria-label');sw.setAttribute('aria-hidden','true');}
  };
  t.textContent='Fun zone';busy(!s.fun);lw.append(sw,t);
  if(s.funTip){
    const b=el('button','info'),tp=el('span','tip');
    b.type='button';b.textContent='?';b.setAttribute('aria-label','About the fun zone');b.setAttribute('aria-expanded','false');
    tp.id='tip_fun';tp.setAttribute('role','tooltip');tp.textContent=s.funTip;b.setAttribute('aria-describedby',tp.id);
    wireInfo(b);lw.append(b,tp);
  }
  key.append(lw);
  return {key,ready(){busy(false);}};
}

/* Shade the zone. o: {s, svg, after (the shape the shading goes just above), x0, y0, bw, bh (the shape's box, in SVG
   units), inside(x, y), valuesAt(x, y) (parameter values at a point, clamped onto the shape), near(x, y) (whether a grid
   node is close enough to the shape to be worth measuring), cacheKey, onReady()} */
export function shadeFun(o){
  const {s,svg,after,x0,y0,bw,bh,inside,valuesAt,near,cacheKey,onReady}=o,k=2;
  const paint=test=>{
    const cv=document.createElement('canvas');cv.width=Math.ceil(bw*k);cv.height=Math.ceil(bh*k);
    const c=cv.getContext('2d'),img=c.createImageData(cv.width,cv.height);
    for(let py=0;py<cv.height;py++)for(let px=0;px<cv.width;px++){
      const x=x0+(px+.5)/k,y=y0+(py+.5)/k;
      if(!inside(x,y))continue;
      if(test(x,y)){const q=(py*cv.width+px)*4;img.data[q]=img.data[q+1]=img.data[q+2]=img.data[q+3]=255;}
    }
    c.putImageData(img,0,0);
    const id='funMask_'+Math.random().toString(36).slice(2),box={x:x0,y:y0,width:bw,height:bh};
    const defs=document.createElementNS(NS,'defs'),mask=document.createElementNS(NS,'mask'),im=document.createElementNS(NS,'image'),rect=document.createElementNS(NS,'rect');
    mask.id=id;mask.setAttribute('maskUnits','userSpaceOnUse');for(const a in box)mask.setAttribute(a,box[a]);
    im.setAttribute('href',cv.toDataURL());im.setAttribute('preserveAspectRatio','none');for(const a in box)im.setAttribute(a,box[a]);
    rect.setAttribute('class','fun');rect.setAttribute('mask','url(#'+id+')');for(const a in box)rect.setAttribute(a,box[a]);
    mask.append(im);defs.append(mask);after.after(defs,rect);
    // the dashed guide lines (.med) are about as dark as the shading, so inside the zone a copy of them, masked to the
    // zone, is drawn over them in the colour of the unshaded area
    const meds=[...svg.querySelectorAll('.med')];
    if(meds.length){
      const g=document.createElementNS(NS,'g');g.setAttribute('class','medFun');g.setAttribute('mask','url(#'+id+')');
      meds.forEach(m=>g.append(m.cloneNode()));meds[meds.length-1].after(g);
    }
  };
  if(s.fun){paint((x,y)=>s.fun(valuesAt(x,y)));return;}
  const G=6,nx=Math.ceil(bw/G)+2,ny=Math.ceil(bh/G)+2,thr=s.funLyap??s.funDim;
  if(!cache[cacheKey]){   // grid of measures, row by row; nodes far from the shape are skipped (null, then NaN)
    const pts=[];
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const x=x0+i*G,y=y0+j*G;pts.push(near(x,y,G)?valuesAt(x,y):null);}
    cache[cacheKey]=measureMany(s.key,pts);
  }
  cache[cacheKey].then(grid=>{
    if(!svg.isConnected)return;   // the system changed while the scan ran
    const z=smoothZone(grid,nx,ny,thr);
    paint((x,y)=>{   // bilinear interpolation of the smoothed zone, cut at its 0.5 contour
      const gx=(x-x0)/G,gy=(y-y0)/G,i=Math.min(nx-2,Math.floor(gx)),j=Math.min(ny-2,Math.floor(gy)),fx=gx-i,fy=gy-j;
      return z[j*nx+i]*(1-fx)*(1-fy)+z[j*nx+i+1]*fx*(1-fy)+z[(j+1)*nx+i]*(1-fx)*fy+z[(j+1)*nx+i+1]*fx*fy>.5;
    });
    if(onReady)onReady();
  });
}
