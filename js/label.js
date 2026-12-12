import {state,labelActive} from './state.js';
import {SYSTEMS,TAGS} from './systems.js';
import {FONTS,handXform} from './font.js';

// The optional label on the plotted page: system name and up to three parameter values, as single-stroke text.

export function labelText(){
  const sys=SYSTEMS[state.system],parts=[sys.name.toUpperCase()];
  sys.params.forEach(p=>{if(state.labelKeys.includes(p.k))parts.push((TAGS[p.k]||p.k.toUpperCase())+'='+Number(state.P[p.k].toPrecision(8)));});
  return parts.join('  ');
}
export function buildLabel(W,H){
  const text=labelText(),font=FONTS[state.labelFont]||FONTS.plain,GL=font.g,GAP=font.gap;let units=-GAP;
  for(const ch of text){const gl=GL[ch];units+=(gl?gl.w:3)+GAP;}
  const aw=Math.max(W-2*state.margin,1);let s=state.labelSize/8;
  if(units*s>aw)s=aw/units;                       // shrink to fit the page width
  const wid=units*s,cap=8*s,band=cap*1.3+4,top=state.labelPos.indexOf('top')===0;
  const base=top?state.margin+cap:H-state.margin;
  const x0=state.labelPos.endsWith('left')?state.margin:state.labelPos.endsWith('right')?W-state.margin-wid:(W-wid)/2;
  const strokes=[];let cur=0,len=0;
  let ci=0;
  for(const ch of text){
    const gl=GL[ch],tf=font.hand&&gl?handXform(ch,ci++):null;
    if(gl)gl.s.forEach(raw=>{
      const st=tf?tf(raw):raw;
      const a=new Float64Array(st.length*2);
      for(let i=0;i<st.length;i++){a[2*i]=x0+(cur+st[i][0])*s;a[2*i+1]=base-st[i][1]*s;if(i)len+=Math.hypot(a[2*i]-a[2*i-2],a[2*i+1]-a[2*i-1]);}
      strokes.push(a);
    });
    cur+=(gl?gl.w:3)+GAP;
  }
  return {strokes,len,band};
}
