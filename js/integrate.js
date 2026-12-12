// Numerical integration of a system: RK4 paths, a seeded random generator and the largest Lyapunov exponent. Pure, no DOM.

/* ---------- Integration (RK4) ---------- */
export function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

export function integrate(sys,P,seed,n,dt,skip){
  const out=new Float64Array(n*3),s=new Float64Array(3),tmp=new Float64Array(3);
  const k1=new Float64Array(3),k2=new Float64Array(3),k3=new Float64Array(3),k4=new Float64Array(3);
  s[0]=sys.x0[0];s[1]=sys.x0[1];s[2]=sys.x0[2];
  if(seed){const r=mulberry32(seed*7919);for(let j=0;j<3;j++)s[j]+=(r()-.5)*.6;}
  const f=sys.f,h2=dt/2,h6=dt/6,total=n+skip;
  let m=0,diverged=-1;
  for(let i=0;i<total;i++){
    f(s,P,k1);
    for(let j=0;j<3;j++)tmp[j]=s[j]+h2*k1[j];f(tmp,P,k2);
    for(let j=0;j<3;j++)tmp[j]=s[j]+h2*k2[j];f(tmp,P,k3);
    for(let j=0;j<3;j++)tmp[j]=s[j]+dt*k3[j];f(tmp,P,k4);
    for(let j=0;j<3;j++)s[j]+=h6*(k1[j]+2*k2[j]+2*k3[j]+k4[j]);
    if(!(Math.abs(s[0])<1e5&&Math.abs(s[1])<1e5&&Math.abs(s[2])<1e5)){diverged=i;break;}
    if(i>=skip){out[m*3]=s[0];out[m*3+1]=s[1];out[m*3+2]=s[2];m++;}
  }
  let cx=0,cy=0,cz=0;
  for(let i=0;i<m;i++){cx+=out[i*3];cy+=out[i*3+1];cz+=out[i*3+2];}
  if(m){cx/=m;cy/=m;cz/=m;}
  let R=0;
  for(let i=0;i<m;i++){const dx=out[i*3]-cx,dy=out[i*3+1]-cy,dz=out[i*3+2]-cz;const r=dx*dx+dy*dy+dz*dz;if(r>R)R=r;}
  return {pts:out,n:m,cx,cy,cz,R:Math.sqrt(R)||1,diverged};
}
/* Largest Lyapunov exponent (Benettin's method): follow two paths that start 1e-8 apart and renormalise their
   separation every 10 steps. Positive means nearby paths drift apart: chaos. -1 means the path diverged.
   Slow systems can ask for longer runs with lyapSkip and lyapSteps. */
export function lyapunov(sys,P,skip=sys.lyapSkip||3000,steps=sys.lyapSteps||10000){
  const f=sys.f,dt=sys.dt,k1=new Float64Array(3),k2=new Float64Array(3),k3=new Float64Array(3),k4=new Float64Array(3),t=new Float64Array(3);
  const step=s=>{
    f(s,P,k1);for(let j=0;j<3;j++)t[j]=s[j]+dt/2*k1[j];
    f(t,P,k2);for(let j=0;j<3;j++)t[j]=s[j]+dt/2*k2[j];
    f(t,P,k3);for(let j=0;j<3;j++)t[j]=s[j]+dt*k3[j];
    f(t,P,k4);for(let j=0;j<3;j++)s[j]+=dt/6*(k1[j]+2*k2[j]+2*k3[j]+k4[j]);
  };
  const bad=v=>!(Math.abs(v[0])<1e5&&Math.abs(v[1])<1e5&&Math.abs(v[2])<1e5);   // also catches NaN
  const x=Float64Array.from(sys.x0),y=new Float64Array(3),d0=1e-8;
  for(let i=0;i<skip;i++){step(x);if(bad(x))return -1;}
  y.set(x);y[0]+=d0;let sum=0;
  for(let i=1;i<=steps;i++){
    step(x);step(y);if(bad(x))return -1;
    if(i%10===0){
      const d=Math.hypot(y[0]-x[0],y[1]-x[1],y[2]-x[2])||1e-300;sum+=Math.log(d/d0);
      for(let j=0;j<3;j++)y[j]=x[j]+(y[j]-x[j])*d0/d;
    }
  }
  return sum/(steps*dt);
}
/* Box-counting dimension of the path as the app draws it (the system's own skip and steps): the boxes it passes
   through at 1/16 and at 1/64 of its largest extent. About 1 for a loop, about 2 for a surface or a chaotic sheet, near
   0 for a point; -1 means the path diverged. The fun-zone measure for systems where the Lyapunov exponent misses what
   makes a drawing rich, e.g. Aizawa, whose classic shape is a long slow approach onto a loop (exponent ~0). */
export function boxDimension(sys,P){
  const T=integrate(sys,P,0,sys.steps,sys.dt,sys.skip);
  if(T.diverged>=0)return -1;
  const a=T.pts,n=T.n,lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){const v=a[i*3+k];if(v<lo[k])lo[k]=v;if(v>hi[k])hi[k]=v;}
  const span=Math.max(hi[0]-lo[0],hi[1]-lo[1],hi[2]-lo[2]);
  if(!(span>1e-9))return 0;
  const count=C=>{
    const seen=new Uint8Array(C*C*C),q=(i,k)=>Math.min(C-1,Math.floor((a[i*3+k]-lo[k])/span*C));let m=0;
    for(let i=0;i<n;i++){const c=(q(i,0)*C+q(i,1))*C+q(i,2);if(!seen[c]){seen[c]=1;m++;}}
    return m;
  };
  return Math.log2(count(64)/count(16))/2;
}
// The value a system's fun zone is thresholded on: box-counting dimension if it sets funDim, else the Lyapunov exponent.
export function funMeasure(sys,P){return sys.funDim?boxDimension(sys,P):lyapunov(sys,P);}
