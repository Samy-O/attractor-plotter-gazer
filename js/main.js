// App wiring: controls, parameter views, preview rendering (Plot and Gaze), animation loop, theme and export.
import {state,LAYOUT,FEATURES,inMode,starsActive,partActive,flowActive,shimActive,labelActive,REDUCED_MOTION} from './state.js';
import {PAPERS,ENABLED_PAPERS,SYSTEMS,TIPS,EQUATIONS} from './systems.js';
import {$,el,enhanceSelect,addSlider,addCheck} from './controls.js';
import {enhanceColor} from './color-picker.js';
import {wireAbout} from './about.js';
import {integrate} from './integrate.js';
import {POLY_NAMES} from './polygon.js';
import {makePad} from './pad.js';
import {makeSquare} from './square.js';
import {buildLabel} from './label.js';
import {viewMatrix,rdp,starHash,starRays,wrap180} from './geometry.js';
import {mixHex,hexRgb} from './color.js';
import {buildSvg as svgDocument} from './svg.js';
import {readLink,writeLink} from './share.js';

const ctl={};          // programmatic access to sliders
let paramCtl=[];       // sliders for the current system's equation parameters
function buildStaticControls(){
  const sel=$('system');
  Object.keys(SYSTEMS).forEach(k=>{const op=el('option');op.value=k;op.textContent=SYSTEMS[k].name;sel.append(op);});
  sel.addEventListener('change',()=>setSystem(sel.value));

  const t=$('traj');
  ctl.steps=addSlider(t,{id:'steps',label:'Points drawn',tip:'How many steps of the path are drawn. More fills the shape in, fewer keeps it light and quick to plot.',min:1000,max:400000,log:true,value:state.steps,
    round:v=>v<10000?Math.round(v/100)*100:Math.round(v/1000)*1000,fmt:v=>v.toLocaleString('en-US'),onInput:v=>{state.steps=v;schedule();}});
  ctl.dt=addSlider(t,{id:'dt',label:'Time step (dt)',tip:'Size of each step. Smaller is smoother and more accurate, larger covers more ground but can distort or break the shape.',min:.0005,max:.1,log:true,value:state.dt,
    round:v=>Number(v.toPrecision(2)),fmt:v=>v.toFixed(4),onInput:v=>{state.dt=v;schedule();}});
  ctl.skip=addSlider(t,{id:'skip',label:'Skip transient (steps)',tip:'Steps thrown away at the start, before the path has settled onto the attractor.',min:0,max:5000,step:50,value:state.skip,onInput:v=>{state.skip=v;schedule();}});
  ctl.skip.row.dataset.only='plot';   // not shown in Gaze
  ctl.seed=addSlider(t,{id:'seed',label:'Start variation (0 = default)',tip:'Nudges the start point: same attractor, different tangle. 0 uses the default start.',min:0,max:999,step:1,value:0,onInput:v=>{state.seed=v;schedule();}});
  ctl.seed.row.dataset.only='plot';   // not shown in Gaze

  const v=$('view');
  ctl.spin=addSlider(v,{id:'spin',label:'Spin',min:-180,max:180,step:1,unit:'°',value:0,onInput:x=>{state.spin=x;schedule();}});
  ctl.tilt=addSlider(v,{id:'tilt',label:'Tilt',min:-180,max:180,step:1,unit:'°',value:-90,onInput:x=>{state.tilt=x;schedule();}});
  ctl.roll=addSlider(v,{id:'roll',label:'Roll',min:-180,max:180,step:1,unit:'°',value:0,onInput:x=>{state.roll=x;schedule();}});
  ctl.persp=addSlider(v,{id:'persp',label:'Perspective (0 = orthographic)',min:0,max:1,step:.05,value:0,onInput:x=>{state.persp=x;schedule();}});
  ctl.persp.row.dataset.only='plot';   // not shown in Gaze

  const gz=$('gazeCtl');
  {
    const l=el('label','check'),ck=el('input');ck.type='checkbox';ck.id='autoRot';ck.checked=autoRot;l.htmlFor='autoRot';
    l.append(ck,document.createTextNode('Auto-rotate'));gz.append(l);
    ck.addEventListener('change',()=>{autoRot=ck.checked;startLoop();});
  }
  ctl.rotSpeed=addSlider(gz,{id:'rotSpeed',label:'Rotation speed',min:-60,max:60,step:1,unit:'°/s',value:state.rotSpeed,
    tip:'Positive turns one way, negative the other. 0 stops the turning.',onInput:x=>{state.rotSpeed=x;startLoop();}});
  ctl.zoom=addSlider(gz,{id:'zoom',label:'Zoom',min:.2,max:8,log:true,fmt:v=>v.toFixed(2)+'x',value:state.gazeZoom,tip:'Magnification of the view. The mouse wheel or a pinch does the same.',onInput:x=>{state.gazeZoom=x;draw();}});

  const pg=$('paper');
  ENABLED_PAPERS.forEach(k=>{const op=el('option');op.value=k;op.textContent=k+' · '+PAPERS[k][0]+' × '+PAPERS[k][1]+' mm';pg.append(op);});
  pg.disabled=ENABLED_PAPERS.length<2;
  pg.addEventListener('change',()=>{state.paper=pg.value;schedule();});
  $('orient').addEventListener('change',e=>{state.orient=e.target.value;schedule();});
  ctl.margin=addSlider($('page'),{id:'margin',label:'Margin',min:0,max:50,step:1,unit:' mm',value:state.margin,onInput:x=>{state.margin=x;schedule();}});

  const p=$('pen');
  ctl.pen=addSlider(p,{id:'pen',label:'Pen width',min:.1,max:1.5,step:.05,unit:' mm',value:state.pen,onInput:x=>{state.pen=x;schedule();}});
  ctl.tol=addSlider(p,{id:'tol',label:'Simplify tolerance (0 = off)',min:0,max:.3,step:.01,unit:' mm',value:state.tol,onInput:x=>{state.tol=x;schedule();}});
  {const c=addCheck($('starHead'),{id:'starOn',label:'Draw as a constellation',tip:'Keeps one point in every n and draws it as a star. Brighter stars are bigger and get more rays, and the export stays a plain line drawing.',
    onChange:on=>{state.stars=on;$('starOpts').hidden=!on;syncNeeds();startLoop();schedule();}});c.row.style.marginBottom='11px';}
  ctl.starStep=addSlider($('starOpts'),{id:'starStep',label:'Draw every n points',min:2,max:400,log:true,round:Math.round,fmt:v=>String(Math.round(v)),value:state.starStep,tip:'Fewer points means a denser sky. 20 to 60 is a good range.',onInput:x=>{state.starStep=x;schedule();}});
  ctl.starSize=addSlider($('starOpts'),{id:'starSize',label:'Largest star',min:.5,max:6,step:.1,value:state.starSize,tip:'Size of the brightest stars. Dimmer ones are smaller. On the page this is the radius in millimetres.',onInput:x=>{state.starSize=x;schedule();}});
  {   // particles: many independent points, each stepping through the equations, so the attractor condenses out of a cloud
    const c=addCheck($('partHead'),{id:'partOn',label:'Simulate particles',tip:'Scatters thousands of points through space and moves each one with the equations. They are pulled onto the attractor, and the shape emerges from the cloud. Replaces the line and stars while on.',
      onChange:on=>{state.part=on;$('partOpts').hidden=!on;partClear=true;startLoop();draw();}});c.row.style.marginBottom='11px';
    const sl=$('partSliders');
    ctl.partN=addSlider(sl,{id:'partN',label:'Particles',min:1000,max:60000,log:true,round:v=>Math.round(v/100)*100,fmt:v=>v.toLocaleString('en-US'),value:state.partN,tip:'Number of points. More looks richer but is slower on weak machines.',onInput:x=>{state.partN=x;}});
    ctl.partSpeed=addSlider(sl,{id:'partSpeed',label:'Speed',min:.1,max:5,log:true,fmt:v=>v.toFixed(2)+'x',value:state.partSpeed,tip:'How fast time runs for the particles.',onInput:x=>{state.partSpeed=x;}});
    ctl.partTrail=addSlider(sl,{id:'partTrail',label:'Trail',min:0,max:.95,step:.01,fmt:v=>Math.round(v*100)+'%',value:state.partTrail,tip:'How long each particle leaves a fading streak behind it. 0 shows only the points.',onInput:x=>{state.partTrail=x;}});
    $('partShape').addEventListener('change',e=>{state.partShape=e.target.value;});
  }
  {   // flow and shimmer: extra star behaviours, offered in Gaze only (see FEATURES)
    const so=$('starOpts');
    const fl=addCheck(so,{id:'flowOn',label:'Flow',tip:'Stars drift along the curve like particles moving in space.',onChange:on=>{state.flow=on;applyLayout();startLoop();schedule();}});
    fl.row.dataset.feat='flow';
    const fo=el('div');fo.hidden=true;fo.dataset.feat='flow';fo.dataset.when='flow';
    ctl.flowSpeed=addSlider(fo,{id:'flowSpeed',label:'Flow speed',min:.1,max:100,log:true,round:v=>Math.round(v*10)/10,fmt:v=>v.toFixed(1)+' pts/s',value:state.flowSpeed,tip:'How fast the stars travel along the curve, in trajectory points per second. Each star moves at a slightly different pace.',onInput:x=>{state.flowSpeed=x;}});
    so.append(fo);
    const sh=addCheck(so,{id:'shimOn',label:'Shimmer',tip:'Star brightness drifts smoothly up and down over time. Every star keeps its own rhythm.',onChange:on=>{state.shimmer=on;applyLayout();startLoop();schedule();}});
    sh.row.dataset.feat='shimmer';
    const sp=el('div');sp.hidden=true;sp.dataset.feat='shimmer';sp.dataset.when='shimmer';
    ctl.shimSpeed=addSlider(sp,{id:'shimSpeed',label:'Shimmer speed',min:.05,max:3,log:true,fmt:v=>v.toFixed(2)+'x',value:state.shimSpeed,tip:'How fast the stars twinkle.',onInput:x=>{state.shimSpeed=x;}});
    so.append(sp);
  }
  $('labelOn').addEventListener('change',e=>{
    state.labelOn=e.target.checked;$('labelOpts').hidden=!state.labelOn;$('params').classList.toggle('noLabel',!labelActive());schedule();});
  $('labelPos').addEventListener('change',e=>{state.labelPos=e.target.value;schedule();});
  $('labelFont').addEventListener('change',e=>{state.labelFont=e.target.value;schedule();});
  ctl.labelSize=addSlider($('labelOpts'),{id:'labelSize',label:'Text height',min:2,max:10,step:.5,unit:' mm',value:state.labelSize,onInput:x=>{state.labelSize=x;schedule();}});
  $('speed').addEventListener('input',e=>{const v=+e.target.value;if(v>0){state.speed=v;updateStats();}});
  $('speedUp').addEventListener('input',e=>{const v=+e.target.value;if(v>0){state.speedUp=v;updateStats();}});
  $('lift').addEventListener('input',e=>{const v=+e.target.value;if(v>=0){state.lift=v;updateStats();}});

  $('shuffle').addEventListener('click',()=>{
    // new equation parameters and start, within a band around the defaults. A pick is rejected if the path diverges or dies
    // away (its last stretch covers much less space than the whole), so most shuffles land on a lively attractor.
    const sys=SYSTEMS[state.system],spread=(pts,a,b)=>{let lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];
      for(let i=a;i<b;i++)for(let k=0;k<3;k++){const v=pts[i*3+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}
      return Math.hypot(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);};
    let pick=null;
    for(let tries=0;tries<12&&!pick;tries++){
      const P={};
      sys.params.forEach(p=>{
        const r=(p.max-p.min)*.2,lo=Math.max(p.min,p.def-r),hi=Math.min(p.max,p.def+r),dec=(String(p.step).split('.')[1]||'').length;
        P[p.k]=+(Math.round((lo+Math.random()*(hi-lo))/p.step)*p.step).toFixed(dec);
      });
      const sd=1+Math.floor(Math.random()*998),T=integrate(sys,P,sd,state.steps,state.dt,state.skip);
      let ok=!T.diverged&&T.n>200&&spread(T.pts,Math.floor(T.n*.7),T.n)>=.6*spread(T.pts,0,T.n);
      if(ok){   // a plain loop fills very few cells of a coarse 3D grid; a chaotic tangle fills many
        const lo=[1e30,1e30,1e30],hi=[-1e30,-1e30,-1e30];
        for(let i=0;i<T.n;i++)for(let k=0;k<3;k++){const v=T.pts[i*3+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}
        const cells=new Set(),G=24;
        for(let i=0;i<T.n;i+=3){let c=0;for(let k=0;k<3;k++)c=c*G+Math.min(G-1,Math.floor((T.pts[i*3+k]-lo[k])/((hi[k]-lo[k])||1)*G));cells.add(c);}
        ok=cells.size>=150;
      }
      if(ok||tries===11)pick={P,sd};
    }
    sys.params.forEach((p,i)=>{state.P[p.k]=pick.P[p.k];paramCtl[i].set(pick.P[p.k]);});
    const ps=$('preset');if(ps)ps.value='';
    state.seed=pick.sd;ctl.seed.set(state.seed);
    state.spin=Math.round(Math.random()*360-180);ctl.spin.set(state.spin);
    state.tilt=Math.round(Math.random()*140-160);ctl.tilt.set(state.tilt);
    schedule();
  });
  $('reset').addEventListener('click',()=>setSystem(state.system));
}

function setSystem(key,from=null){   // from: the settings of a shared link, in place of the system's own
  const s=SYSTEMS[key];state.system=key;$('system').value=key;
  $('eqCode').textContent=(EQUATIONS[key]||[]).join('\n');   // the box keeps its open or closed state across systems
  state.P={};
  const box=$('params');box.textContent='';paramCtl=[];
  box.classList.toggle('noLabel',!labelActive());
  state.labelKeys=from?[...from.labelKeys]:s.params.slice(0,3).map(p=>p.k);
  const ticks=[];
  const syncTicks=()=>{const n=ticks.filter(c=>c.checked).length;ticks.forEach(c=>{c.disabled=!c.checked&&n>=3;});};
  // systems with 2 or more parameters get two views of them: the sliders, or a square (2, see makeSquare) or a polygon
  // (3 and more, see makePad); pad:false opts out
  pad=null;
  const two=s.params.length===2,padOn=s.pad!==false&&s.params.length>=2,tabBtns=[];
  let sl=box,padBox=null;
  const showView=v=>{
    state.paramView=v;
    tabBtns.forEach(b=>{const on=b.dataset.v===v;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1;});
    sl.hidden=v!=='sliders';padBox.hidden=v!=='pad';if(v==='pad'&&pad)pad.sync();
  };
  if(padOn){
    const tabs=el('div','ptabs');tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Parameter control');
    sl=el('div');sl.id='paramSliders';padBox=el('div');padBox.id='paramPad';
    [['sliders','Sliders',sl],['pad',two?'Square':POLY_NAMES[s.params.length]||'Polygon',padBox]].forEach(([v,txt,panel])=>{
      const b=el('button');b.type='button';b.id='ptab_'+v;b.dataset.v=v;b.textContent=txt;
      b.setAttribute('role','tab');b.setAttribute('aria-controls',panel.id);
      panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',b.id);
      b.addEventListener('click',()=>showView(v));
      b.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const o=tabBtns.find(x=>x!==b);o.click();o.focus();}});
      tabBtns.push(b);tabs.append(b);
    });
    box.append(tabs,sl,padBox);
  }
  let presetSel=null;
  if(s.presets){
    const r=el('div','field'),l=el('label');r.style.marginBottom='10px';
    presetSel=el('select');presetSel.id='preset';l.htmlFor='preset';l.textContent='Preset';
    const o0=el('option');o0.value='';o0.textContent='Custom';presetSel.append(o0);
    s.presets.forEach((pr,i)=>{const op=el('option');op.value=String(i);op.textContent=pr.name+' ('+s.params.map(p=>pr[p.k]).join(', ')+')';presetSel.append(op);});
    presetSel.value=from?String(s.presets.findIndex(pr=>s.params.every(p=>pr[p.k]===from.P[p.k]))).replace('-1',''):'0';
    presetSel.addEventListener('change',()=>{
      if(presetSel.value==='')return;
      const pr=s.presets[+presetSel.value];
      s.params.forEach((p,i)=>{state.P[p.k]=pr[p.k];paramCtl[i].set(pr[p.k]);});
      schedule();
    });
    r.append(l,presetSel);sl.append(r);enhanceSelect(presetSel);
  }
  s.params.forEach(p=>{
    state.P[p.k]=from?from.P[p.k]:p.def;
    const c=addSlider(sl,{id:'p_'+p.k,label:p.label,tip:(TIPS[key]||{})[p.k],min:p.min,max:p.max,step:p.step,value:state.P[p.k],editable:p.editable,onInput:v=>{state.P[p.k]=v;if(presetSel)presetSel.value='';schedule();},
      tick:{checked:state.labelKeys.includes(p.k),title:'Print '+p.label+' in the label',
        onChange:()=>{state.labelKeys=s.params.filter((q,i)=>ticks[i].checked).map(q=>q.k);syncTicks();schedule();}}});
    ticks.push(c.cb);paramCtl.push(c);
  });
  syncTicks();
  if(padOn){
    pad=(two?makeSquare:makePad)(padBox,s,(i,v)=>{const p=s.params[i];state.P[p.k]=v;paramCtl[i].set(v);if(presetSel)presetSel.value='';schedule();});
    showView(state.paramView);
  }
  const {steps,dt,skip,seed,spin,tilt,roll}=from||{...s,...s.view,seed:0};
  Object.assign(state,{steps,dt,skip,seed,spin,tilt,roll});
  ctl.steps.set(steps);ctl.dt.set(dt);ctl.skip.set(skip);ctl.seed.set(seed);
  ctl.spin.set(Math.round(spin));ctl.tilt.set(Math.round(tilt));ctl.roll.set(Math.round(roll));
  schedule();
}
let pad=null;
function pageMM(){const p=PAPERS[state.paper];return state.orient==='landscape'?[p[1],p[0]]:[p[0],p[1]];}
function starB(i){return Math.pow(starHash(i,state.starSeed),2.2);}   // mostly dim, a few bright
/* Shimmer: every star gets its own phase and rhythm, so brightness drifts smoothly between dark and its own maximum.
   shimT is a running clock (it keeps its value when paused, so the exported frame matches what is on screen). */
function starEff(i,b){
  if(!shimActive())return b;
  const h1=starHash(i,state.starSeed+101),h2=starHash(i,state.starSeed+202),ph=(h1+state.shimT*(.6+.8*h2))*6.283185;
  const m=Math.max(0,Math.min(1,.5+.5*(.72*Math.sin(ph)+.28*Math.sin(ph*2.3+h1*6.283))));
  return (.3+.7*b)*(.04+.96*m);
}
let cache={key:'',traj:null};
function ensureTraj(){   // the integrated path, shared by both modes and recomputed only when the system or its trajectory settings change
  const sys=SYSTEMS[state.system];
  const key=[state.system,JSON.stringify(state.P),state.steps,state.dt,state.skip,state.seed].join('|');
  if(key!==cache.key)cache={key,traj:integrate(sys,state.P,state.seed,state.steps,state.dt,state.skip)};
  return cache.traj;
}
function computeFlow(){
  const T=ensureTraj(),n=T.n,[W,H]=pageMM();
  if(n<2)return {W,H,xy:new Float64Array(0),n:0,raw:n,len:0,diverged:T.diverged};
  const M=viewMatrix(state.spin,state.tilt,state.roll),xy=new Float64Array(n*2),pp=state.persp*.5;
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(let i=0;i<n;i++){
    const x=T.pts[i*3]-T.cx,y=T.pts[i*3+1]-T.cy,z=T.pts[i*3+2]-T.cz;
    const vx=M[0]*x+M[1]*y+M[2]*z,vy=M[3]*x+M[4]*y+M[5]*z,vz=M[6]*x+M[7]*y+M[8]*z;
    const f=pp?1/(1-pp*vz/T.R):1,sx=vx*f,sy=-vy*f;
    xy[2*i]=sx;xy[2*i+1]=sy;
    if(sx<minX)minX=sx;if(sx>maxX)maxX=sx;if(sy<minY)minY=sy;if(sy>maxY)maxY=sy;
  }
  const lab=labelActive()?buildLabel(W,H):null;
  let areaTop=state.margin,areaBot=H-state.margin;
  if(lab){if(state.labelPos.indexOf('top')===0)areaTop+=lab.band;else areaBot-=lab.band;}
  const aw=Math.max(W-2*state.margin,1),ah=Math.max(areaBot-areaTop,1);
  const bw=maxX-minX||1,bh=maxY-minY||1,sc=Math.min(aw/bw,ah/bh);
  const ox=W/2-(minX+maxX)/2*sc,oy=(areaTop+areaBot)/2-(minY+maxY)/2*sc;
  for(let i=0;i<n;i++){xy[2*i]=xy[2*i]*sc+ox;xy[2*i+1]=xy[2*i+1]*sc+oy;}
  if(starsActive()){
    const paths=[],pts=[],step=Math.max(1,Math.round(state.starStep));let len=0,count=0;
    for(let i=0;i<n;i+=step){
      const b=starB(i),be=starEff(i,b),seg=starRays(xy[2*i],xy[2*i+1],state.starSize,b,be);count++;pts.push(xy[2*i],xy[2*i+1],i);
      for(let q=0;q<seg.length;q+=4){paths.push({xy:Float64Array.of(seg[q],seg[q+1],seg[q+2],seg[q+3]),n:2,a:be});len+=Math.hypot(seg[q+2]-seg[q],seg[q+3]-seg[q+1]);}
    }
    return {W,H,xy:new Float64Array(0),n:paths.length,raw:n,len:len+(lab?lab.len:0),diverged:T.diverged,text:lab?lab.strokes:[],paths,stars:count,starPts:Float64Array.from(pts)};
  }
  const out=rdp(xy,n,state.tol),m=out.length/2;
  let len=0;for(let i=1;i<m;i++)len+=Math.hypot(out[2*i]-out[2*i-2],out[2*i+1]-out[2*i-1]);
  return {W,H,xy:out,n:m,raw:n,len:len+(lab?lab.len:0),diverged:T.diverged,text:lab?lab.strokes:[]};
}

function compute(){
  const r=computeFlow();
  r.paths=r.paths||(r.n>=2?[{xy:r.xy,n:r.n}]:[]);
  return r;
}

/* ---------- Preview ---------- */
let last=null,pending=false;
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;update();});}
function update(){
  if(pad)pad.sync();
  if(state.mode==='gaze'){ensureTraj();draw();return;}
  viewDirty=false;last=compute();draw();updateStats();updateNotice();
}
function draw(){if(state.mode==='gaze')drawGaze();else drawPlot();}

function drawPlot(){
  if(!last)return;
  const cv=$('cv'),bench=$('bench'),W=last.W,H=last.H,pad=40;
  const aw=Math.max(bench.clientWidth-pad,50),ah=Math.max(bench.clientHeight-8,50),sc=Math.min(aw/W,ah/H),dpr=window.devicePixelRatio||1;
  cv.style.width=Math.floor(W*sc)+'px';cv.style.height=Math.floor(H*sc)+'px';
  cv.width=Math.floor(W*sc*dpr);cv.height=Math.floor(H*sc*dpr);
  const ctx=cv.getContext('2d'),k=cv.width/W;
  ctx.setTransform(1,0,0,1,0,0);ctx.fillStyle=state.bgColor;ctx.fillRect(0,0,cv.width,cv.height);
  ctx.setTransform(k,0,0,k,0,0);
  // paper outline, drawn just inside the edge so it is never clipped
  ctx.globalAlpha=.55;ctx.strokeStyle=state.lineColor;ctx.lineWidth=1.5/k;ctx.strokeRect(.75/k,.75/k,W-1.5/k,H-1.5/k);ctx.globalAlpha=1;
  if(state.margin>0){ctx.globalAlpha=.3;ctx.strokeStyle=state.lineColor;ctx.lineWidth=1/k;ctx.setLineDash([4/k,4/k]);ctx.strokeRect(state.margin,state.margin,W-2*state.margin,H-2*state.margin);ctx.setLineDash([]);ctx.globalAlpha=1;}
  if(last.n<2)return;
  ctx.strokeStyle=state.lineColor;ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=Math.max(state.pen,.6/k);
  if(last.stars){
    const shim=shimActive(),NB=shim?32:6,B=[];for(let b=0;b<NB;b++)B.push(new Path2D());
    const add=(a,x1,y1,x2,y2)=>{const q=B[Math.max(0,Math.min(NB-1,Math.floor(a*NB)))];q.moveTo(x1,y1);q.lineTo(x2,y2);};
    if(shim&&shimPlay&&last.starPts){            // animated frame: restyle the cached stars without recomputing
      const P=last.starPts;
      for(let j=0;j<P.length;j+=3){const b=starB(P[j+2]),be=starEff(P[j+2],b),seg=starRays(P[j],P[j+1],state.starSize,b,be);
        for(let q=0;q<seg.length;q+=4)add(be,seg[q],seg[q+1],seg[q+2],seg[q+3]);}
    }else last.paths.forEach(p=>add(p.a,p.xy[0],p.xy[1],p.xy[2],p.xy[3]));
    for(let b=0;b<NB;b++){ctx.globalAlpha=shim?.03+.97*(b+.5)/NB:.4+.6*(b+.5)/NB;ctx.stroke(B[b]);}
    ctx.globalAlpha=1;
  }else{
    ctx.beginPath();
    last.paths.forEach(p=>{const xy=p.xy,n=p.n;ctx.moveTo(xy[0],xy[1]);for(let i=1;i<n;i++)ctx.lineTo(xy[2*i],xy[2*i+1]);});
    ctx.stroke();
  }
  if(last.text&&last.text.length){
    ctx.beginPath();
    last.text.forEach(a=>{ctx.moveTo(a[0],a[1]);for(let i=1;i<a.length/2;i++)ctx.lineTo(a[2*i],a[2*i+1]);});
    ctx.stroke();
  }
}

/* ---------- Gaze: full-bleed 3D view. Auto-rotates, drag to rotate, wheel or pinch to zoom ---------- */
let autoRot=!REDUCED_MOTION,shimPlay=!REDUCED_MOTION,viewDirty=false,dragging=false,rafId=0,lastT=0,velS=0,velT=0,velR=0,lastMv=0;   // vel*: drag inertia in deg/s (spin, tilt, roll)
/* ---------- Particles: independent points, each integrated with the system's equations ---------- */
const part={pos:null,n:0,key:''};
let partClear=true;   // next frame starts from a clean canvas (otherwise old frames fade out slowly to make the trails)
function partSpawn(i,T){
  const a=part.pos,R=T.R;
  if(state.partShape==='sphere'){
    let x,y,z,r;do{x=Math.random()*2-1;y=Math.random()*2-1;z=Math.random()*2-1;r=Math.hypot(x,y,z);}while(r>1||r<.05);
    a[i*3]=T.cx+x/r*R;a[i*3+1]=T.cy+y/r*R;a[i*3+2]=T.cz+z/r*R;
  }else{a[i*3]=T.cx+(Math.random()*2-1)*R;a[i*3+1]=T.cy+(Math.random()*2-1)*R;a[i*3+2]=T.cz+(Math.random()*2-1)*R;}
}
const pS=new Float64Array(3),pT=new Float64Array(3),pK1=new Float64Array(3),pK2=new Float64Array(3),pK3=new Float64Array(3),pK4=new Float64Array(3);
function stepParticles(dt){
  const T=cache.traj;if(!T||T.n<2)return;
  const sys=SYSTEMS[state.system],n=Math.round(state.partN),key=[state.system,n,state.partShape].join('|');
  if(key!==part.key||!part.pos||part.n!==n){part.key=key;part.n=n;part.pos=new Float32Array(n*3);for(let i=0;i<n;i++)partSpawn(i,T);partClear=true;}
  const f=sys.f,P=state.P,h=sys.dt*state.partSpeed*2*Math.min(dt*60,3),h2=h/2,h6=h/6,a=part.pos,lim=50*T.R;
  for(let i=0;i<n;i++){
    const o=i*3;pS[0]=a[o];pS[1]=a[o+1];pS[2]=a[o+2];
    f(pS,P,pK1);for(let j=0;j<3;j++)pT[j]=pS[j]+h2*pK1[j];
    f(pT,P,pK2);for(let j=0;j<3;j++)pT[j]=pS[j]+h2*pK2[j];
    f(pT,P,pK3);for(let j=0;j<3;j++)pT[j]=pS[j]+h*pK3[j];
    f(pT,P,pK4);
    const x=pS[0]+h6*(pK1[0]+2*pK2[0]+2*pK3[0]+pK4[0]),y=pS[1]+h6*(pK1[1]+2*pK2[1]+2*pK3[1]+pK4[1]),z=pS[2]+h6*(pK1[2]+2*pK2[2]+2*pK3[2]+pK4[2]);
    if(Math.abs(x-T.cx)<lim&&Math.abs(y-T.cy)<lim&&Math.abs(z-T.cz)<lim){a[o]=x;a[o+1]=y;a[o+2]=z;}else partSpawn(i,T);   // also catches NaN
  }
}
function drawGaze(){
  const cv=$('gz'),box=$('gazeView'),dpr=window.devicePixelRatio||1,w=box.clientWidth,h=box.clientHeight;
  if(w<2||h<2)return;
  const cw=Math.round(w*dpr),ch=Math.round(h*dpr);
  if(cv.width!==cw||cv.height!==ch){cv.width=cw;cv.height=ch;}
  const ctx=cv.getContext('2d');ctx.setTransform(1,0,0,1,0,0);
  const parts=partActive();
  if(cv._pw!==cw||cv._ph!==ch){cv._pw=cw;cv._ph=ch;partClear=true;}
  if(parts&&state.partTrail>0&&!partClear){ctx.globalAlpha=1-state.partTrail;ctx.fillStyle=state.bgColor;ctx.fillRect(0,0,cw,ch);}   // old frames fade out: trails
  else{ctx.globalAlpha=1;ctx.fillStyle=state.bgColor;ctx.fillRect(0,0,cw,ch);partClear=false;}
  ctx.globalAlpha=1;
  const T=cache.traj;
  if(!T||T.n<2){
    ctx.fillStyle=state.lineColor;ctx.globalAlpha=.7;ctx.font=(14*dpr)+'px '+getComputedStyle(document.body).fontFamily;ctx.textAlign='center';
    ctx.fillText('Nothing to draw. Lower the time step or reset the system.',cw/2,ch/2);ctx.globalAlpha=1;return;
  }
  const M=viewMatrix(state.spin,state.tilt,state.roll),pp=state.persp*.5,R=T.R||1,z=state.gazeZoom;
  // on wide screens the controls float over the left of the canvas: centre the model in the free area to their right
  const ox=window.matchMedia('(min-width:821px)').matches&&!document.querySelector('.app').classList.contains('ui-off')?Math.round(document.querySelector('.panel').offsetWidth*dpr):0,mx=ox+(cw-ox)/2;
  const sc=Math.min(cw-ox,ch)/(2*R)*(1-pp)*.9*z,stars=starsActive();
  if(parts&&part.pos&&part.n){
    const n=part.n,a=part.pos,sx=new Float32Array(n),sy=new Float32Array(n),vz=new Float32Array(n);let zmin=1e30,zmax=-1e30;
    for(let i=0;i<n;i++){
      const x=a[i*3]-T.cx,y=a[i*3+1]-T.cy,zz=a[i*3+2]-T.cz;
      const vx=M[0]*x+M[1]*y+M[2]*zz,vy=M[3]*x+M[4]*y+M[5]*zz,vzz=M[6]*x+M[7]*y+M[8]*zz,f=pp?1/(1-pp*vzz/R):1;
      sx[i]=mx+vx*f*sc;sy[i]=ch/2-vy*f*sc;vz[i]=vzz;if(vzz<zmin)zmin=vzz;if(vzz>zmax)zmax=vzz;
    }
    const NB=8,B=[],zr=(zmax-zmin)||1,sz=Math.max(1,1.25*dpr);for(let b=0;b<NB;b++)B.push(new Path2D());
    for(let i=0;i<n;i++)B[Math.max(0,Math.min(NB-1,Math.floor((vz[i]-zmin)/zr*NB)))].rect(sx[i]-sz/2,sy[i]-sz/2,sz,sz);   // nearer points are brighter
    for(let b=0;b<NB;b++){ctx.fillStyle=mixHex(state.lineColor,state.bgColor,.35+.65*(b+.5)/NB);ctx.fill(B[b]);}
    return;
  }
  const stride=stars?Math.max(Math.round(state.starStep),Math.ceil(T.n/8000)):Math.max(1,Math.ceil(T.n/30000)),m=Math.floor((T.n-1)/stride)+1;
  const sx=new Float32Array(m),sy=new Float32Array(m),vz=new Float32Array(m),flow=stars&&flowActive(),fade=flow?new Float32Array(m):null,L=T.n-1;
  for(let j=0;j<m;j++){
    let x,y,zz;
    if(flow){   // each star slides along the curve at its own pace, wrapping round and fading out/in at the ends
      const pos=(j*stride+state.flowT*(.7+.6*starHash(j,state.starSeed+303)))%L,i0=Math.floor(pos),fr=pos-i0,i1=Math.min(i0+1,L),P=T.pts;
      x=P[i0*3]+(P[i1*3]-P[i0*3])*fr-T.cx;y=P[i0*3+1]+(P[i1*3+1]-P[i0*3+1])*fr-T.cy;zz=P[i0*3+2]+(P[i1*3+2]-P[i0*3+2])*fr-T.cz;
      const u=pos/L;fade[j]=Math.min(1,u*25,(1-u)*25);
    }else{const i=j*stride;x=T.pts[i*3]-T.cx;y=T.pts[i*3+1]-T.cy;zz=T.pts[i*3+2]-T.cz;}
    const vx=M[0]*x+M[1]*y+M[2]*zz,vy=M[3]*x+M[4]*y+M[5]*zz,vzz=M[6]*x+M[7]*y+M[8]*zz,f=pp?1/(1-pp*vzz/R):1;
    sx[j]=mx+vx*f*sc;sy[j]=ch/2-vy*f*sc;vz[j]=vzz/R;
  }
  // Depth shading uses the depth range actually on screen (so the full brightness ramp is used), and for the line
  // it is averaged over neighbouring points so the shade changes gradually along the path instead of flickering.
  let zmin=Infinity,zmax=-Infinity;
  for(let j=0;j<m;j++){if(vz[j]<zmin)zmin=vz[j];if(vz[j]>zmax)zmax=vz[j];}
  const zr=(zmax-zmin)||1,dn=v=>(v-zmin)/zr;
  // Shades are opaque mixes of the background and line colours, painted far to near, not translucent strokes: overlapping
  // translucent segments add up and leave bright dashes and dots wherever the path doubles back or changes level.
  const shade=t=>mixHex(state.lineColor,state.bgColor,Math.max(0,Math.min(1,t)));   // mixHex weights its first colour by t
  ctx.strokeStyle=state.lineColor;ctx.lineJoin='round';ctx.lineCap='round';ctx.lineWidth=1.1*dpr;
  if(stars){
    const shim=shimActive(),NB=shim?32:10,B=[];for(let b=0;b<NB;b++)B.push(new Path2D());
    const unit=state.starSize*3*dpr*Math.sqrt(z);
    for(let j=0;j<m;j++){
      const b=starB(j*stride),be=starEff(j*stride,b),dep=dn(vz[j]),al=Math.max(0,Math.min(.999,(.6+.4*dep)*(.35+.65*be)*(flow?fade[j]:1)));
      const seg=starRays(sx[j],sy[j],unit*(.7+.5*dep),b,be),q=B[Math.floor(al*NB)];
      for(let t=0;t<seg.length;t+=4){q.moveTo(seg[t],seg[t+1]);q.lineTo(seg[t+2],seg[t+3]);}
    }
    for(let b=0;b<NB;b++){ctx.strokeStyle=shade(shim?.03+.97*(b+.5)/NB:.3+.7*(b+.5)/NB);ctx.stroke(B[b]);}
    return;
  }
  const W2=Math.max(2,Math.min(12,Math.round(m/2000))),vs=new Float32Array(m);   // moving average of depth
  {let acc=0,cnt=0;
   for(let j=0;j<m+W2;j++){
     if(j<m){acc+=vz[j];cnt++;}
     const o=j-2*W2-1;if(o>=0){acc-=vz[o];cnt--;}
     const c=j-W2;if(c>=0&&c<m)vs[c]=acc/cnt;
   }}
  /* Each depth shade is drawn as a list of short paths (CHUNK segments at most), not as one path. Chrome rasterizes a
     stroked path as a single filled outline, and its cost grows with how many of its edges cross each pixel row. When
     hundreds of long segments pile up in one band (seen when the step size is too large for the system and the path
     zigzags across the band), one path per shade cost 1.3 s per frame; short paths cut that to about 0.4 s. They look
     the same: a shade is one opaque colour, so overlaps between chunks are invisible. */
  const NB=64,CHUNK=256,P=[],cur=[],cnt=[],end=[];
  for(let b=0;b<NB;b++){cur.push(new Path2D());P.push([cur[b]]);cnt.push(0);end.push(-1);}
  for(let j=1;j<m;j++){
    const d=dn((vs[j]+vs[j-1])*.5),b=Math.max(0,Math.min(NB-1,Math.floor(d*NB)));
    if(cnt[b]>=CHUNK){cur[b]=new Path2D();P[b].push(cur[b]);cnt[b]=0;end[b]=-1;}
    if(end[b]!==j-1)cur[b].moveTo(sx[j-1],sy[j-1]);
    cur[b].lineTo(sx[j],sy[j]);end[b]=j;cnt[b]++;
  }
  // far to near, so the bright near strokes are painted last
  // light sits at the viewer's eye: nearer = brighter and slightly thicker, with a gentle falloff
  for(let b=0;b<NB;b++){const t=(b+.5)/NB;ctx.strokeStyle=shade(.5+.5*t);ctx.lineWidth=(.95+.3*t)*dpr;for(const q of P[b])ctx.stroke(q);}
}
function syncView(){if(viewDirty)update();}
function animating(){
  const shim=shimActive()&&shimPlay;
  return state.mode==='gaze'?((autoRot&&state.rotSpeed!==0)||dragging||shim||flowActive()||partActive()||Math.abs(velS)>.5||Math.abs(velT)>.5||Math.abs(velR)>.5):shim;
}
function startLoop(){if(!rafId&&animating()){lastT=performance.now();rafId=requestAnimationFrame(loop);}}
function loop(t){
  rafId=0;
  const dt=Math.max(0,Math.min((t-lastT)/1000,.1));lastT=t;let moved=false;   // the first frame's time can be just before startLoop's
  if(state.mode==='gaze'){
    if(autoRot&&state.rotSpeed){state.spin=wrap180(state.spin+state.rotSpeed*dt);ctl.spin.set(Math.round(state.spin));moved=true;}
    if(dragging)moved=true;
    if(!dragging&&(Math.abs(velS)>.5||Math.abs(velT)>.5)){   // inertia after release: keep turning, decaying smoothly
      state.spin=wrap180(state.spin+velS*dt);
      const t0=state.tilt;state.tilt=Math.max(-180,Math.min(0,t0+velT*dt));if(state.tilt!==t0+velT*dt)velT=0;
      ctl.spin.set(Math.round(state.spin));ctl.tilt.set(Math.round(state.tilt));
      const k=Math.exp(-dt/.12);velS*=k;velT*=k;moved=true;
    }
    if(!dragging&&Math.abs(velR)>.5){   // the same inertia for a roll drag
      state.roll=wrap180(state.roll+velR*dt);ctl.roll.set(Math.round(state.roll));
      velR*=Math.exp(-dt/.12);moved=true;
    }
  }
  if(state.mode==='gaze'&&partActive()){stepParticles(dt);moved=true;}
  if(state.mode==='gaze'&&flowActive()){state.flowT+=dt*state.flowSpeed;moved=true;}
  if(shimActive()&&shimPlay){state.shimT+=dt*state.shimSpeed;if(state.mode==='plot')viewDirty=true;moved=true;}
  if(moved)draw();
  if(animating())rafId=requestAnimationFrame(loop);
}
$('uiToggle').addEventListener('click',()=>{
  const off=document.querySelector('.app').classList.toggle('ui-off'),b=$('uiToggle');
  b.setAttribute('aria-pressed',off);b.setAttribute('aria-label',off?'Show controls':'Hide controls');b.title=off?'Show controls':'Hide controls';
  if(!animating())draw();
});
(function(){
  const cv=$('gz'),ptr=new Map();let pinch=0;
  if(/Mac|iPhone|iPad/.test(navigator.userAgentData?.platform||navigator.platform||''))$('rollKey').textContent='⌘';   // the controls list in About names the Mac key
  const dist=()=>{const p=[...ptr.values()];return Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])||1;};
  const setZoom=z=>{state.gazeZoom=Math.max(.2,Math.min(8,z));ctl.zoom.set(state.gazeZoom);if(!animating())draw();};
  const nudge=(ds,dt)=>{state.spin=wrap180(state.spin+ds);state.tilt=Math.max(-180,Math.min(0,state.tilt+dt));ctl.spin.set(Math.round(state.spin));ctl.tilt.set(Math.round(state.tilt));};
  const nudgeRoll=dr=>{state.roll=wrap180(state.roll+dr);ctl.roll.set(Math.round(state.roll));};
  /* Ctrl (⌘ on a Mac) + drag rolls the view like a dial: roll changes by the angle the pointer sweeps around the
     model's centre on screen, so the image follows the hand (positive roll turns it counterclockwise). */
  let rolling=false;
  const centre=()=>{   // the model's centre in client pixels: the canvas centre, or right of the floating panel (see drawGaze)
    const r=cv.getBoundingClientRect(),ox=window.matchMedia('(min-width:821px)').matches&&!document.querySelector('.app').classList.contains('ui-off')?document.querySelector('.panel').offsetWidth:0;
    return [r.left+ox+(r.width-ox)/2,r.top+r.height/2];
  };
  cv.addEventListener('pointerdown',e=>{
    cv.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);dragging=true;velS=velT=velR=0;cv.style.cursor='grabbing';
    if(ptr.size===1)rolling=e.ctrlKey||e.metaKey;else rolling=false;
    if(ptr.size===2)pinch=dist();startLoop();
  });
  cv.addEventListener('contextmenu',e=>{if(e.ctrlKey)e.preventDefault();});   // a Mac turns Ctrl+click into a right-click
  cv.addEventListener('pointermove',e=>{
    if(!ptr.has(e.pointerId))return;
    const p=ptr.get(e.pointerId),dx=e.clientX-p[0],dy=e.clientY-p[1];ptr.set(e.pointerId,[e.clientX,e.clientY]);
    if(ptr.size===1&&rolling){
      const [cx,cy]=centre();
      if(Math.hypot(e.clientX-cx,e.clientY-cy)<12||Math.hypot(p[0]-cx,p[1]-cy)<12)return;   // too near the centre for a stable angle
      const dr=wrap180((Math.atan2(cy-e.clientY,e.clientX-cx)-Math.atan2(cy-p[1],p[0]-cx))*180/Math.PI);
      nudgeRoll(dr);
      const now=e.timeStamp,h=Math.max((now-lastMv)/1000,.004);lastMv=now;
      velR=velR*.6+(dr/h)*.4;
    }
    else if(ptr.size===1){
      nudge(dx*.5,dy*.5);
      const now=e.timeStamp,h=Math.max((now-lastMv)/1000,.004);lastMv=now;   // smoothed drag velocity
      velS=velS*.6+(dx*.5/h)*.4;velT=velT*.6+(dy*.5/h)*.4;
    }
    else if(ptr.size===2){const d=dist();if(pinch)setZoom(state.gazeZoom*d/pinch);pinch=d;}
    if(!animating())draw();
  });
  const end=e=>{
    ptr.delete(e.pointerId);pinch=0;
    if(ptr.size===0){
      dragging=false;cv.style.cursor='grab';
      if(e.timeStamp-lastMv>120||e.type==='pointercancel'){velS=velT=velR=0;}   // held still before release: no fling
      else{const c=300;velS=Math.max(-c,Math.min(c,velS));velT=Math.max(-c,Math.min(c,velT));velR=Math.max(-c,Math.min(c,velR));}
      rolling=false;
      startLoop();
    }
  };
  cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
  cv.addEventListener('wheel',e=>{e.preventDefault();setZoom(state.gazeZoom*Math.exp(-e.deltaY*.0015));},{passive:false});
  // double-click (or the 0 key): back to the system's starting view and zoom, stopping any fling
  const resetView=()=>{
    const v=SYSTEMS[state.system].view;velS=velT=velR=0;
    Object.assign(state,{spin:v.spin,tilt:v.tilt,roll:v.roll});ctl.spin.set(v.spin);ctl.tilt.set(v.tilt);ctl.roll.set(v.roll);
    setZoom(1);
  };
  cv.addEventListener('dblclick',resetView);
  cv.addEventListener('keydown',e=>{
    const st=e.shiftKey?15:5;let ok=true;
    if(e.key==='ArrowLeft')nudge(-st,0);else if(e.key==='ArrowRight')nudge(st,0);
    else if(e.key==='ArrowUp')nudge(0,-st);else if(e.key==='ArrowDown')nudge(0,st);
    else if(e.key==='[')nudgeRoll(st);else if(e.key===']')nudgeRoll(-st);   // roll: [ counterclockwise, ] clockwise
    else if(e.key==='+'||e.key==='=')setZoom(state.gazeZoom*1.15);
    else if(e.key==='-'||e.key==='_')setZoom(state.gazeZoom/1.15);
    else if(e.key==='0')resetView();
    else ok=false;
    if(!ok)return;e.preventDefault();if(!animating())draw();
  });
})();

function fmtLen(mm){return mm<1000?Math.round(mm)+' mm':(mm/1000).toFixed(1)+' m';}
function fmtTime(s){if(s<90)return Math.round(s)+' s';const m=Math.round(s/60);if(m<60)return m+' min';return Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min';}
/* Rough time estimate: drawing at the pen speed, plus moving between strokes at the pen-up speed (straight lines),
   plus a fixed delay for each pen lift and drop. Acceleration is ignored. */
function timeEstimate(){
  const all=last.paths.concat((last.text||[]).map(a=>({xy:a,n:a.length/2}))).filter(p=>p.n>=2);
  let travel=0;
  for(let i=1;i<all.length;i++){
    const a=all[i-1],b=all[i];
    travel+=Math.hypot(b.xy[0]-a.xy[2*(a.n-1)],b.xy[1]-a.xy[2*(a.n-1)+1]);
  }
  const strokes=all.length;
  return {strokes,travel,total:last.len/state.speed+travel/state.speedUp+strokes*state.lift};
}
function updateStats(){
  if(!last)return;
  const box=$('stats');box.textContent='';
  const est=timeEstimate();
  const items=[
    last.stars?[last.stars.toLocaleString('en-US'),'stars (every '+Math.round(state.starStep)+' points)']:[last.n.toLocaleString('en-US'),'points'+(last.raw!==last.n?' (from '+last.raw.toLocaleString('en-US')+')':'')],
    [fmtLen(last.len),'line length'],
    [fmtTime(last.len/state.speed),(est.strokes>2?'drawing only':'drawing time')+', at '+state.speed+' mm/s'],
    [state.paper+' '+state.orient,last.W+' × '+last.H+' mm']
  ];
  if(est.strokes>2)items.splice(3,0,[fmtTime(est.total),'with '+est.strokes.toLocaleString('en-US')+' pen lifts and travel']);   // only worth showing when there are separate strokes
  items.forEach(([a,b])=>{const d=el('div','stat'),x=el('b'),y=el('small');x.textContent=a;y.textContent=b;d.append(x,y);box.append(d);});
}
function updateNotice(){
  const n=$('notice');let msg='';
  if(last.diverged>=0&&last.n<state.steps)msg='The trajectory diverged after '+Math.max(last.diverged-state.skip,0).toLocaleString('en-US')+' points. Lower the time step or move the parameters back toward their defaults.';
  if(last.n<2)msg='Nothing to draw. Lower the time step or reset the system.';
  n.textContent=msg;n.hidden=!msg;
}

/* ---------- Layers and SVG export (multi-pen hook: return several layers here) ---------- */
function getLayers(){
  return [{id:'layer1',label:'1',color:state.lineColor,pen:state.pen,paths:last.paths.concat((last.text||[]).map(a=>({xy:a,n:a.length/2})))}];
}
function buildSvg(){
  return svgDocument({W:last.W,H:last.H,layers:getLayers(),paper:state.bgSvg?{bgColor:state.bgColor,lineColor:state.lineColor,pen:state.pen}:null});
}
function fileName(){return state.system+'-'+state.paper+'-'+state.orient+'-s'+state.seed+'.svg';}

$('lineColor').addEventListener('input',e=>{state.lineColor=e.target.value;applyTheme();draw();});
$('bgColor').addEventListener('input',e=>{state.bgColor=e.target.value;applyTheme();draw();});
$('bgSvg').addEventListener('change',e=>{state.bgSvg=e.target.checked;});

/* ---------- Theme: the whole UI follows the pen and background colours ---------- */
function applyTheme(){
  const bg=state.bgColor,fg=state.lineColor,st=document.documentElement.style,L=hexRgb(bg).reduce((x,v)=>x+v,0)/3;
  st.setProperty('--bg',bg);st.setProperty('--panel',bg);st.setProperty('--stage',bg);st.setProperty('--field',bg);
  st.setProperty('--ink',fg);st.setProperty('--accent',fg);st.setProperty('--accent-ink',bg);st.setProperty('--warn',fg);
  st.setProperty('--muted',mixHex(fg,bg,.62));st.setProperty('--line',mixHex(fg,bg,.2));st.setProperty('--warn-bg',mixHex(fg,bg,.12));
  st.setProperty('color-scheme',L<128?'dark':'light');
}

/* ---------- Custom scrollbar for the controls column ---------- */
(function(){
  const panel=document.querySelector('.panel'),sb=$('sb'),th=$('sbThumb');let drag=null,raf=0;
  function upd(){
    raf=0;const ch=panel.clientHeight,sh=panel.scrollHeight;
    if(sh<=ch+1||window.innerWidth<=820){sb.hidden=true;return;}
    sb.hidden=false;const tr=sb.clientHeight,h=Math.max(32,tr*ch/sh),y=panel.scrollTop/(sh-ch)*(tr-h);
    th.style.height=h+'px';th.style.top=y+'px';
  }
  const sched=()=>{if(!raf)raf=requestAnimationFrame(upd);};
  panel.addEventListener('scroll',sched);window.addEventListener('resize',sched);
  new ResizeObserver(sched).observe(panel);new MutationObserver(sched).observe(panel,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  panel.addEventListener('pointerenter',()=>sb.classList.add('on'));
  panel.addEventListener('pointerleave',()=>{if(!drag)sb.classList.remove('on');});
  th.addEventListener('pointerdown',e=>{drag={y:e.clientY,s:panel.scrollTop};th.setPointerCapture(e.pointerId);sb.classList.add('on');e.preventDefault();});
  th.addEventListener('pointermove',e=>{
    if(!drag)return;const tr=sb.clientHeight,h=th.offsetHeight,ch=panel.clientHeight,sh=panel.scrollHeight;
    panel.scrollTop=drag.s+(e.clientY-drag.y)*(sh-ch)/Math.max(1,tr-h);
  });
  const end=e=>{if(!drag)return;drag=null;if(!panel.matches(':hover'))sb.classList.remove('on');};
  th.addEventListener('pointerup',end);th.addEventListener('pointercancel',end);
  sched();
})();

let statusTimer=0;
function say(msg){const s=$('status');s.textContent=msg;clearTimeout(statusTimer);statusTimer=setTimeout(()=>{s.textContent='';},4000);}

let downloads=null;   // set when the page runs inside claude.ai; otherwise the browser's own download is used
$('download').addEventListener('click',async()=>{
  syncView();
  if(!last||last.n<2)return;
  if(downloads){
    try{await downloads.save({filename:fileName(),data:buildSvg()});say('Saved '+fileName());}
    catch(e){if(e&&e.code==='declined')return;say('Could not save the file. Use Copy SVG instead.');}
    return;
  }
  const url=URL.createObjectURL(new Blob([buildSvg()],{type:'image/svg+xml'})),a=document.createElement('a');
  a.href=url;a.download=fileName();document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);say('Saved '+fileName());
});
$('copy').addEventListener('click',async()=>{
  syncView();
  if(!last||last.n<2)return;
  const svg=buildSvg();
  try{await navigator.clipboard.writeText(svg);say('SVG copied. Paste it into a .svg file.');return;}catch(e){}
  try{
    const ta=document.createElement('textarea');ta.value=svg;ta.style.position='fixed';ta.style.opacity='0';document.body.append(ta);ta.select();
    const ok=document.execCommand('copy');ta.remove();say(ok?'SVG copied. Paste it into a .svg file.':'Copy was blocked here. Open the page in a full browser tab.');
  }catch(e){say('Copy was blocked here. Open the page in a full browser tab.');}
});

if(window.claude&&typeof window.claude.use==='function'){
  window.claude.use('downloads').then(d=>{if(d){downloads=d;$('download').hidden=false;}}).catch(()=>{});
}else $('download').hidden=false;   // standalone: the button uses a normal browser download

/* ---------- Share: a link with all the settings ---------- */
let shareTimer=0;
$('share').addEventListener('click',async()=>{
  const url=location.href.split('#')[0]+'#'+writeLink(state,autoRot),info=$('shareInfo');
  try{await navigator.clipboard.writeText(url);}catch(e){prompt('The browser blocked the copy. Copy this link:',url);return;}
  info.textContent='Link copied. It opens this attractor with all its settings.';
  clearTimeout(shareTimer);shareTimer=setTimeout(()=>{info.textContent='';},4000);
});
function syncStatic(){   // the controls that do not take their first value from the state
  ['lineColor','bgColor','paper','orient','partShape','labelFont','labelPos','speed','speedUp','lift'].forEach(k=>{$(k).value=state[k];});
  Object.entries({starOn:'stars',partOn:'part',flowOn:'flow',shimOn:'shimmer',labelOn:'labelOn',bgSvg:'bgSvg'}).forEach(([id,k])=>{$(id).checked=state[k];});
  Object.entries({starOpts:'stars',partOpts:'part',labelOpts:'labelOn'}).forEach(([id,k])=>{$(id).hidden=!state[k];});
  ctl.persp.set(state.persp);
}
addEventListener('hashchange',()=>{if(readLink(location.hash))location.reload();});   // another link pasted in the same tab

/* ---------- Start ---------- */
const link=readLink(location.hash);
if(link){Object.assign(state,link.settings);if(link.autoRot===false)autoRot=false;}
applyTheme();
buildStaticControls();
syncStatic();
document.querySelectorAll('select').forEach(enhanceSelect);
// colour pickers, with presets: pen and ink colours for the line, paper and screen tones for the background
enhanceColor($('lineColor'),{presets:['#a8dcff','#ffffff','#111111','#e8d5a3','#ff7a6b','#7ee0b5','#c3a6ff','#ffb85c']});
enhanceColor($('bgColor'),{presets:['#0e1114','#000000','#1b1f3a','#10231c','#2a1220','#f4f1ea','#ffffff','#e6ecf0']});
wireAbout();
setSystem(state.system,link&&link.settings);

/* ---------- Modes ---------- */
function syncNeeds(){   // a section can depend on a feature being on (data-needs="stars"): hide it until then
  const root=$("sections");
  [...root.children].forEach(x=>{
    const inL=LAYOUT[state.mode].includes(x.dataset.sec),need=x.dataset.needs&&!state[x.dataset.needs];
    x.hidden=!inL||!!need;x.classList.remove('last');
  });
  const shown=LAYOUT[state.mode].map(id=>[...root.children].find(x=>x.dataset.sec===id)).filter(x=>x&&!x.hidden);
  if(shown.length)shown[shown.length-1].classList.add('last');
}
function applyLayout(){
  const root=$('sections'),secs=[...root.children],order=LAYOUT[state.mode];
  order.forEach(id=>{if(!secs.some(x=>x.dataset.sec===id))console.warn('LAYOUT lists a section that does not exist: '+id);});
  order.map(id=>secs.find(x=>x.dataset.sec===id)).filter(Boolean).forEach(x=>root.append(x));
  // a control can be limited to one mode (row.dataset.only); it keeps its value but is not shown in the other
  document.querySelectorAll('[data-feat]').forEach(r=>{r.hidden=!FEATURES[state.mode].includes(r.dataset.feat)||(!!r.dataset.when&&!state[r.dataset.when]);});
  document.querySelectorAll('[data-only]').forEach(r=>{r.hidden=r.dataset.only!==state.mode;});
  syncNeeds();
  $('params').classList.toggle('noLabel',!labelActive());
}
function setMode(m){
  if(!LAYOUT[m])return;
  state.mode=m;document.querySelector('.app').dataset.mode=m;
  document.querySelectorAll('.modes button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===m)));
  $('gazeView').hidden=m!=='gaze';$('plotView').hidden=m!=='plot';
  applyLayout();document.querySelector('.panel').scrollTop=0;update();startLoop();
}
document.querySelectorAll('.modes button').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
setMode(state.mode);
if('ResizeObserver' in window){const ro=new ResizeObserver(()=>draw());ro.observe($('bench'));ro.observe($('gazeView'));}
else window.addEventListener('resize',()=>draw());
