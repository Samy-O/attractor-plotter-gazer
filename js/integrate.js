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
