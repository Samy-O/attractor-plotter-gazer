import {state} from './state.js';
import {el} from './controls.js';
import {spokeOf,spokeVal} from './polygon.js';
import {hasFun,funLegend,shadeFun} from './fun-shade.js';

/* ---------- Parameter square: the polygon control's counterpart for systems with 2 parameters ----------
   The first parameter runs left to right, the second bottom to top. As on the polygon's spokes, the centre gives the
   defaults and each edge a minimum or maximum (spokeOf), so every pair of values has a point and the two dashed lines
   through the centre mark the defaults. The dots on the bottom and left edges show the values, like slider thumbs.
   Same look, keys and return value as makePad, so main.js treats the two alike. */
export function makeSquare(box,s,onSet){
  const NS='http://www.w3.org/2000/svg',S=180,c=S/2,[px,py]=s.params;
  const dec=s.params.map(p=>(String(p.step).split('.')[1]||'').length);
  const txtOf=(i,v)=>s.params[i].label.split(' ')[0]+' '+v.toFixed(dec[i]);
  const w=Math.max(...[py.min,py.max,py.def].map(v=>txtOf(1,v).length))*6.7;   // room for the left label
  const legend=hasFun(s)?funLegend(s):null,top=legend?30:6;   // with a fun zone, room above the square for its legend
  const svg=document.createElementNS(NS,'svg');
  const mk=(tag,cls,at)=>{const e=document.createElementNS(NS,tag);if(cls)e.setAttribute('class',cls);for(const k in at)e.setAttribute(k,at[k]);svg.append(e);return e;};
  svg.setAttribute('viewBox',[-w-14,-top,S+w+20,S+26+top].map(v=>v.toFixed(1)).join(' '));
  svg.setAttribute('class','pad');svg.setAttribute('tabindex','0');svg.setAttribute('role','group');
  const shape=mk('rect','tri',{x:0,y:0,width:S,height:S});
  mk('line','med',{x1:c,y1:0,x2:c,y2:S});mk('line','med',{x1:0,y1:c,x2:S,y2:c});
  mk('path','ctr',{d:'M'+(c-4)+' '+c+'h8M'+c+' '+(c-4)+'v8'});   // centre = defaults
  const guides=[mk('line','guide'),mk('line','guide')],feet=[mk('circle','foot',{r:2.5}),mk('circle','foot',{r:2.5})];
  const knob=mk('circle','knob',{r:7});
  const labels=[mk('text',null,{x:c,y:S+20,'text-anchor':'middle'}),mk('text',null,{x:-10,y:c+4,'text-anchor':'end'})];
  const nm=s.params.map(p=>p.label.split(' ')[0]);
  const hint=el('p','hint');
  hint.textContent=`Left to right is ${nm[0]}, bottom to top is ${nm[1]}. The centre gives the default values, the edges the minimum and maximum.`;
  const wrap=el('div','padWrap');wrap.append(svg);if(legend)wrap.append(legend.key);
  box.append(wrap,hint);
  let pos=[c,c],drag=false;
  const clamp=v=>Math.max(0,Math.min(S,v));
  if(legend)shadeFun({s,svg,after:shape,x0:0,y0:0,bw:S,bh:S,cacheKey:s.key+'|square',onReady:legend.ready,
    inside:(x,y)=>x>=0&&x<=S&&y>=0&&y<=S,
    valuesAt:(x,y)=>({[px.k]:spokeVal(px,clamp(x)/S),[py.k]:spokeVal(py,1-clamp(y)/S)}),
    near:(x,y,G)=>Math.hypot(clamp(x)-x,clamp(y)-y)<1.5*G});
  function render(){
    const [x,y]=pos;
    knob.setAttribute('cx',x);knob.setAttribute('cy',y);
    feet[0].setAttribute('cx',x);feet[0].setAttribute('cy',S);feet[1].setAttribute('cx',0);feet[1].setAttribute('cy',y);
    [[x,S],[0,y]].forEach(([fx,fy],i)=>{const g=guides[i];g.setAttribute('x1',x);g.setAttribute('y1',y);g.setAttribute('x2',fx);g.setAttribute('y2',fy);});
    const txt=s.params.map((p,i)=>txtOf(i,state.P[p.k]));
    labels.forEach((t,i)=>{t.textContent=txt[i];});
    svg.setAttribute('aria-label','Parameter square: '+txt.join(', ')+'. Drag the point or use the arrow keys; Home returns to the defaults.');
  }
  function moveTo(x,y){
    pos=[clamp(x),clamp(y)];
    onSet(0,spokeVal(px,pos[0]/S));onSet(1,spokeVal(py,1-pos[1]/S));
    render();
  }
  function sync(){   // place the point from the current values (after the sliders, a preset, Shuffle or Reset)
    if(drag)return;
    pos=[spokeOf(px,state.P[px.k])*S,(1-spokeOf(py,state.P[py.k]))*S];render();
  }
  const toSvg=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());return [p.x,p.y];};
  svg.addEventListener('pointerdown',e=>{drag=true;svg.setPointerCapture(e.pointerId);svg.focus({preventScroll:true});moveTo(...toSvg(e));e.preventDefault();});
  svg.addEventListener('pointermove',e=>{if(drag)moveTo(...toSvg(e));});
  const end=()=>{drag=false;};svg.addEventListener('pointerup',end);svg.addEventListener('pointercancel',end);
  svg.addEventListener('keydown',e=>{
    if(e.key==='Home'){e.preventDefault();moveTo(c,c);return;}
    const st=e.shiftKey?12:3,d={ArrowLeft:[-st,0],ArrowRight:[st,0],ArrowUp:[0,-st],ArrowDown:[0,st]}[e.key];
    if(!d)return;e.preventDefault();moveTo(pos[0]+d[0],pos[1]+d[1]);
  });
  sync();
  return {sync};
}
