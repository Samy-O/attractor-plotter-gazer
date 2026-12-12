// 3D view rotation, line simplification, star shapes and angle helpers. Pure, no DOM.

/* ---------- Projection, fit, simplify ---------- */
export function mul(A,B){const C=new Array(9).fill(0);for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)C[i*3+j]+=A[i*3+k]*B[k*3+j];return C;}
export function viewMatrix(spinD,tiltD,rollD){
  const d=Math.PI/180,cs=Math.cos(spinD*d),ss=Math.sin(spinD*d),ct=Math.cos(tiltD*d),st=Math.sin(tiltD*d),cr=Math.cos(rollD*d),sr=Math.sin(rollD*d);
  const Rz=[cs,-ss,0,ss,cs,0,0,0,1],Rx=[1,0,0,0,ct,-st,0,st,ct],Rr=[cr,-sr,0,sr,cr,0,0,0,1];
  return mul(Rr,mul(Rx,Rz));
}
export function starHash(i,seed){let t=Math.imul(i+1,0x9E3779B1)^Math.imul(seed+7,0x85EBCA6B);t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296;}
export function starRays(x,y,maxR,b,be){
  if(be===undefined)be=b;
  const r=maxR*(.25+.75*be);
  if(b<.25)return [x-.03,y,x+.03,y];                                   // faint star: a dot
  const k=b>.88?1.5:1,h=r*k,o=[x-h,y,x+h,y,x,y-h,x,y+h];               // plus; brightest get longer spikes
  if(b>=.6){const d=r*.7;o.push(x-d,y-d,x+d,y+d,x-d,y+d,x+d,y-d);}    // diagonals for bright stars
  return o;
}
export function rdp(xy,n,tol){
  if(tol<=0||n<3)return xy.slice(0,n*2);
  const keep=new Uint8Array(n);keep[0]=1;keep[n-1]=1;
  const stack=[0,n-1],t2=tol*tol;
  while(stack.length){
    const e=stack.pop(),s=stack.pop();
    if(e-s<2)continue;
    const x1=xy[2*s],y1=xy[2*s+1],dx=xy[2*e]-x1,dy=xy[2*e+1]-y1,len2=dx*dx+dy*dy;
    let maxd=-1,idx=-1;
    for(let i=s+1;i<e;i++){
      const px=xy[2*i]-x1,py=xy[2*i+1]-y1;let d2;
      if(len2===0)d2=px*px+py*py;
      else{let t=(px*dx+py*dy)/len2;t=t<0?0:t>1?1:t;const qx=px-t*dx,qy=py-t*dy;d2=qx*qx+qy*qy;}
      if(d2>maxd){maxd=d2;idx=i;}
    }
    if(maxd>t2){keep[idx]=1;stack.push(s,idx,idx,e);}
  }
  let c=0;for(let i=0;i<n;i++)if(keep[i])c++;
  const out=new Float64Array(c*2);let k=0;
  for(let i=0;i<n;i++)if(keep[i]){out[k++]=xy[2*i];out[k++]=xy[2*i+1];}
  return out;
}
export function wrap180(a){return ((a+180)%360+360)%360-180;}
