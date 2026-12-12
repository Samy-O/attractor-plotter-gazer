import {state} from './state.js';
import {el,wireInfo} from './controls.js';
import {POLY_NAMES,lamOf,valOf,spokeOf,smoothZone,regularPolygon} from './polygon.js';
import {lyapunovMany} from './fun-zone.js';

/* ---------- Parameter polygon: an alternative to the sliders for systems with 3 or more parameters ----------
   A regular polygon with one corner per parameter. The point's weight for each corner is its generalized barycentric
   (Wachspress) coordinate: 1 at that corner, 0 on the edges that do not touch it, 1/N at the centre, and all N weights
   add up to 1. Weight 1/N, the centre, gives the default value; 0 and 1 give the minimum and maximum. So moving the
   point sets every parameter at once, and the polygon reaches a 2D slice of the parameter space, not all of it.
   Triangle (3 parameters): the weight is the point's position along the median from that corner, so the medians are
   drawn as the sliders. Larger polygons: a spoke from the centre to each corner carries a dot at the value's position
   (centre = minimum, halfway = default, corner = maximum), and the dots are joined into a faint radar outline. */
const funCache={};   // per system and polygon: promise of the Lyapunov grid used to shade its fun zone
export function makePad(box,s,onSet){
  const N=s.params.length,NS='http://www.w3.org/2000/svg',tri=N===3;
  const {R,cx,cy,V,edgeA,inside,weights,clampIn}=regularPolygon(N);   // corner i is parameter i, first at the top
  const name=(POLY_NAMES[N]||'Polygon').toLowerCase();
  const dec=s.params.map(p=>(String(p.step).split('.')[1]||'').length);
  const txtOf=(p,i,v)=>p.label.split(' ')[0]+' '+v.toFixed(dec[i]);
  // label placement: above the top corner, below the lower corners, beside the others; the view box is sized to fit them
  const lab=V.map((v,i)=>{
    const p=s.params[i],dx=(v[0]-cx)/R,dy=(v[1]-cy)/R,w=6.7*Math.max(txtOf(p,i,p.min).length,txtOf(p,i,p.max).length,txtOf(p,i,p.def).length);
    if(Math.abs(dx)<.3&&dy<0)return {x:v[0],y:v[1]-12,a:'middle',x0:v[0]-w/2,x1:v[0]+w/2,y0:v[1]-24,y1:v[1]};
    if(dy>.3)return {x:v[0],y:v[1]+22,a:'middle',x0:v[0]-w/2,x1:v[0]+w/2,y0:v[1],y1:v[1]+26};
    return dx<0?{x:v[0]-10,y:v[1]+4,a:'end',x0:v[0]-10-w,x1:v[0],y0:v[1]-10,y1:v[1]+8}
               :{x:v[0]+10,y:v[1]+4,a:'start',x0:v[0],x1:v[0]+10+w,y0:v[1]-10,y1:v[1]+8};
  });
  const bx0=Math.min(...lab.map(l=>l.x0),...V.map(v=>v[0]))-6,bx1=Math.max(...lab.map(l=>l.x1),...V.map(v=>v[0]))+6;
  const by0=Math.min(...lab.map(l=>l.y0),...V.map(v=>v[1]))-4,by1=Math.max(...lab.map(l=>l.y1),...V.map(v=>v[1]))+4;
  const svg=document.createElementNS(NS,'svg');
  const mk=(tag,cls,at)=>{const e=document.createElementNS(NS,tag);if(cls)e.setAttribute('class',cls);for(const k in at)e.setAttribute(k,at[k]);svg.append(e);return e;};
  svg.setAttribute('viewBox',[bx0,by0,bx1-bx0,by1-by0].map(v=>v.toFixed(1)).join(' '));
  svg.setAttribute('class','pad');svg.setAttribute('tabindex','0');svg.setAttribute('role','group');
  const shape=mk('polygon','tri',{points:V.map(v=>v.join(',')).join(' ')});
  // triangle: medians from each corner to the midpoint of the opposite edge; larger polygons: spokes from the centre
  const A=tri?V.map((_,i)=>{const a=V[(i+1)%3],b=V[(i+2)%3];return [(a[0]+b[0])/2,(a[1]+b[1])/2];}):V.map(()=>[cx,cy]);
  V.forEach((v,i)=>mk('line','med',{x1:v[0],y1:v[1],x2:A[i][0],y2:A[i][1]}));
  const radar=tri?null:mk('polygon','ctr');
  mk('path','ctr',{d:'M'+(cx-4)+' '+cy+'h8M'+cx+' '+(cy-4)+'v8'});   // centre = defaults
  const guides=tri?V.map(()=>mk('line','guide')):[],feet=V.map(()=>mk('circle','foot',{r:2.5}));
  const knob=mk('circle','knob',{r:7});
  const labels=lab.map(l=>mk('text',null,{x:l.x,y:l.y,'text-anchor':l.a}));
  const hint=el('p','hint'),note=el('p','hint');
  hint.textContent=tri?'Each corner is one parameter and its median is that parameter\'s slider. The centre gives the default values. Moving toward a corner raises that parameter and lowers the other two.'
                      :'Each corner is one parameter. The centre gives the default values. Moving toward a corner raises that parameter and lowers the others. The dot on each spoke shows its value: centre is the minimum, halfway the default, the corner the maximum.';
  note.hidden=true;note.textContent='The current values are not on the '+name+', so the point shows the nearest match. Drag it to take over.';
  let key=null,keyLabel=null;
  if(s.fun||s.funLyap){   // legend for the fun zone shading (the shading itself is drawn below, once weights() exists)
    key=el('div','funKey');
    const lw=el('div','lw'),sw=el('i'),t=el('span');sw.setAttribute('aria-hidden','true');
    t.textContent=s.fun?'Fun zone':'Fun zone (computing…)';keyLabel=t;lw.append(sw,t);
    if(s.funTip){
      const b=el('button','info'),tp=el('span','tip');
      b.type='button';b.textContent='?';b.setAttribute('aria-label','About the fun zone');b.setAttribute('aria-expanded','false');
      tp.id='tip_fun';tp.setAttribute('role','tooltip');tp.textContent=s.funTip;b.setAttribute('aria-describedby',tp.id);
      wireInfo(b);lw.append(b,tp);
    }
    key.append(lw);
  }
  const wrap=el('div','padWrap');wrap.append(svg);if(key)wrap.append(key);   // the legend sits over the top right of the polygon's box
  box.append(wrap,hint,note);
  let pos=[cx,cy],drag=false;
  /* Fun zone: a raster mask over a tinted rectangle, just above the polygon's fill and under the guides and the point.
     s.fun (an exact test, Lorenz) is checked at every pixel. s.funLyap (a threshold on the largest Lyapunov exponent) is
     too slow for that: the exponent is computed on a coarse grid in a Web Worker (see fun-zone.js), cached per system,
     smoothed into one solid region and interpolated between grid points. */
  if(s.fun||s.funLyap){
    const xs=V.map(v=>v[0]),ys=V.map(v=>v[1]),x0=Math.min(...xs),y0=Math.min(...ys),bw=Math.max(...xs)-x0,bh=Math.max(...ys)-y0,k=2;
    const valuesAt=(x,y)=>{const l=weights(...clampIn(x,y)),P={};s.params.forEach((p,i)=>{P[p.k]=valOf(p,l[i],N);});return P;};
    const paint=test=>{
      const cv=document.createElement('canvas');cv.width=Math.ceil(bw*k);cv.height=Math.ceil(bh*k);
      const c=cv.getContext('2d'),img=c.createImageData(cv.width,cv.height);
      for(let py=0;py<cv.height;py++)for(let px=0;px<cv.width;px++){
        const x=x0+(px+.5)/k,y=y0+(py+.5)/k;
        if(!inside(x,y))continue;
        if(test(x,y)){const o=(py*cv.width+px)*4;img.data[o]=img.data[o+1]=img.data[o+2]=img.data[o+3]=255;}
      }
      c.putImageData(img,0,0);
      const id='funMask_'+Math.random().toString(36).slice(2),box4={x:x0,y:y0,width:bw,height:bh};
      const defs=mk('defs'),mask=document.createElementNS(NS,'mask'),im=document.createElementNS(NS,'image');
      mask.id=id;mask.setAttribute('maskUnits','userSpaceOnUse');for(const a in box4)mask.setAttribute(a,box4[a]);
      im.setAttribute('href',cv.toDataURL());im.setAttribute('preserveAspectRatio','none');for(const a in box4)im.setAttribute(a,box4[a]);
      mask.append(im);defs.append(mask);
      shape.after(defs,mk('rect','fun',Object.assign({mask:'url(#'+id+')'},box4)));
    };
    if(s.fun)paint((x,y)=>s.fun(valuesAt(x,y)));
    else{
      const G=6,nx=Math.ceil(bw/G)+2,ny=Math.ceil(bh/G)+2,ck=s.key+'|'+N;
      if(!funCache[ck]){   // grid of exponents, row by row; nodes far outside the polygon are skipped (null, then NaN)
        const pts=[];
        for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
          const x=x0+i*G,y=y0+j*G,q=clampIn(x,y);
          pts.push(Math.hypot(q[0]-x,q[1]-y)<1.5*G?valuesAt(x,y):null);
        }
        funCache[ck]=lyapunovMany(s.key,pts);
      }
      funCache[ck].then(grid=>{
        const z=smoothZone(grid,nx,ny,s.funLyap);
        paint((x,y)=>{   // bilinear interpolation of the smoothed zone, cut at its 0.5 contour
          const gx=(x-x0)/G,gy=(y-y0)/G,i=Math.min(nx-2,Math.floor(gx)),j=Math.min(ny-2,Math.floor(gy)),fx=gx-i,fy=gy-j;
          return z[j*nx+i]*(1-fx)*(1-fy)+z[j*nx+i+1]*fx*(1-fy)+z[(j+1)*nx+i]*(1-fx)*fy+z[(j+1)*nx+i+1]*fx*fy>.5;
        });
        if(keyLabel)keyLabel.textContent='Fun zone';
      });
    }
  }
  function render(){
    knob.setAttribute('cx',pos[0]);knob.setAttribute('cy',pos[1]);
    const l=tri?weights(pos[0],pos[1]):null,pts=[];
    V.forEach((v,i)=>{
      const t=tri?l[i]:spokeOf(s.params[i],state.P[s.params[i].k]),fx=A[i][0]+t*(v[0]-A[i][0]),fy=A[i][1]+t*(v[1]-A[i][1]);
      feet[i].setAttribute('cx',fx);feet[i].setAttribute('cy',fy);pts.push(fx.toFixed(2)+','+fy.toFixed(2));
      if(tri){guides[i].setAttribute('x1',pos[0]);guides[i].setAttribute('y1',pos[1]);guides[i].setAttribute('x2',fx);guides[i].setAttribute('y2',fy);}
    });
    if(radar)radar.setAttribute('points',pts.join(' '));
    const txt=s.params.map((p,i)=>txtOf(p,i,state.P[p.k]));
    labels.forEach((t,i)=>{t.textContent=txt[i];});
    svg.setAttribute('aria-label','Parameter '+name+': '+txt.join(', ')+'. Drag the point or use the arrow keys; Home returns to the defaults.');
  }
  function moveTo(x,y){
    pos=clampIn(x,y);
    const l=weights(pos[0],pos[1]);
    s.params.forEach((p,i)=>onSet(i,valOf(p,l[i],N)));
    note.hidden=true;render();
  }
  function sync(){   // place the point from the current values (after the sliders, Shuffle or Reset change them)
    if(drag)return;
    const l=s.params.map(p=>lamOf(p,state.P[p.k],N)),sum=l.reduce((a,b)=>a+b,0)||1;
    pos=clampIn(...[0,1].map(k=>l.reduce((a,li,i)=>a+li*V[i][k],0)/sum));
    // the values sit on the polygon only if their weights add up to 1 and match the weights of the point they give
    const w=weights(pos[0],pos[1]);
    note.hidden=Math.abs(sum-1)<.02&&w.every((wi,i)=>Math.abs(wi-l[i])<.02);render();
  }
  const toSvg=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [p.x,p.y];};
  svg.addEventListener('pointerdown',e=>{drag=true;svg.setPointerCapture(e.pointerId);svg.focus({preventScroll:true});moveTo(...toSvg(e));e.preventDefault();});
  svg.addEventListener('pointermove',e=>{if(drag)moveTo(...toSvg(e));});
  const end=()=>{drag=false;};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
  svg.addEventListener('keydown',e=>{
    if(e.key==='Home'){e.preventDefault();moveTo(cx,cy);return;}
    const st=e.shiftKey?12:3,d={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,-st],ArrowDown:[0,st]}[e.key];
    if(!d)return;e.preventDefault();moveTo(pos[0]+d[0],pos[1]+d[1]);
  });
  sync();
  return {sync};
}
