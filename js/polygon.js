// The parameter polygon's maths: regular polygon geometry, Wachspress weights, value <-> weight mapping and
// the smoothing of fun zones. Pure, no DOM.

/* Turn a grid of Lyapunov exponents into a smooth, solid zone: a hint where to look, not an exact map.
   Threshold, keep the largest chaotic region only, fill the holes in it (periodic windows), then blur it so the
   0.5 contour is a smooth curve. NaN marks grid nodes that were not computed (outside the polygon). */
export function smoothZone(L,nx,ny,thr){
  const n=nx*ny,b=new Float32Array(n),known=new Uint8Array(n),D=[[1,0],[-1,0],[0,1],[0,-1]];
  const flood=(starts,ok,visit)=>{   // breadth-first fill over 4-neighbours
    const q=starts.slice();
    for(let h=0;h<q.length;h++){
      const i=q[h],x=i%nx,y=(i-x)/nx;
      for(const [dx,dy] of D){const X=x+dx,Y=y+dy;if(X<0||Y<0||X>=nx||Y>=ny)continue;const k=Y*nx+X;if(ok(k)){visit(k,i);q.push(k);}}
    }
  };
  const start=[];
  for(let i=0;i<n;i++)if(!isNaN(L[i])){known[i]=1;b[i]=L[i]>thr?1:0;start.push(i);}
  flood(start,k=>!known[k],(k,i)=>{known[k]=1;b[k]=b[i];});            // nodes outside take their nearest computed value
  const lab=new Int32Array(n);let best=0,bestN=0,id=0;                // largest connected chaotic region
  for(let i=0;i<n;i++)if(b[i]===1&&!lab[i]){
    id++;lab[i]=id;let cnt=1;flood([i],k=>b[k]===1&&!lab[k],k=>{lab[k]=id;cnt++;});
    if(cnt>bestN){bestN=cnt;best=id;}
  }
  for(let i=0;i<n;i++)b[i]=lab[i]===best&&best?1:0;
  const out=new Uint8Array(n),edge=[];                                // holes: non-chaotic regions not reaching the border
  for(let x=0;x<nx;x++)for(const y of [0,ny-1])edge.push(y*nx+x);
  for(let y=1;y<ny-1;y++)for(const x of [0,nx-1])edge.push(y*nx+x);
  const seeds=edge.filter(i=>b[i]===0);seeds.forEach(i=>{out[i]=1;});
  flood(seeds,k=>b[k]===0&&!out[k],k=>{out[k]=1;});
  for(let i=0;i<n;i++)if(b[i]===0&&!out[i])b[i]=1;
  let f=b;                                                            // three 3x3 box blurs ≈ a gaussian over ~2 cells
  for(let pass=0;pass<3;pass++){
    const g=new Float32Array(n);
    for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
      let s=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const X=Math.min(nx-1,Math.max(0,x+dx)),Y=Math.min(ny-1,Math.max(0,y+dy));s+=f[Y*nx+X];}
      g[y*nx+x]=s/9;
    }
    f=g;
  }
  return f;
}
/* Regular polygon with N corners on a circle of radius R around (cx, cy), first corner at the top, in the polygon
   control's SVG units (a triangle of side 200). Corner i stands for parameter i.
   weights(x, y): Wachspress coordinates, the polygon form of barycentric coordinates: 1 at their corner, 0 on the edges
   that do not touch it, 1/N at the centre, they add up to 1 and reproduce the point (sum of weight * corner = point).
   clampIn(x, y): nearest point inside the polygon. */
export function regularPolygon(N){
  const R=200/Math.sqrt(3),cx=100,cy=R;
  const V=Array.from({length:N},(_,i)=>{const a=(-90-i*360/N)*Math.PI/180;return [cx+R*Math.cos(a),cy+R*Math.sin(a)];});
  const area=(a,b,x)=>((b[0]-a[0])*(x[1]-a[1])-(b[1]-a[1])*(x[0]-a[0]))/2,sg=Math.sign(area(V[0],V[1],[cx,cy]));
  const edgeA=x=>V.map((v,j)=>sg*area(v,V[(j+1)%N],x));   // signed area of (point, edge j): all >= 0 inside
  const inside=(x,y)=>edgeA([x,y]).every(a=>a>=0);
  function weights(x,y){   // weight i is the product of the edge areas of the edges not touching corner i, normalised
    const E=edgeA([x,y]),w=V.map((_,i)=>{let m=1;for(let j=0;j<N;j++)if(j!==i&&j!==(i+N-1)%N)m*=Math.max(0,E[j]);return m;});
    const t=w.reduce((a,b)=>a+b,0)||1;return w.map(v=>v/t);
  }
  function clampIn(x,y){
    if(inside(x,y))return [x,y];
    let best=null,bd=Infinity;
    for(let i=0;i<N;i++){
      const a=V[i],b=V[(i+1)%N],dx=b[0]-a[0],dy=b[1]-a[1];
      const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy))),px=a[0]+t*dx,py=a[1]+t*dy,d=(px-x)**2+(py-y)**2;
      if(d<bd){bd=d;best=[px,py];}
    }
    return best;
  }
  return {N,R,cx,cy,V,edgeA,inside,weights,clampIn};
}
export const POLY_NAMES={3:'Triangle',4:'Square',5:'Pentagon',6:'Hexagon',7:'Heptagon',8:'Octagon'};
export function lamOf(p,v,N){   // parameter value -> weight 0..1 (default at 1/N)
  const c=1/N,l=v<=p.def?(p.def>p.min?(v-p.min)/(p.def-p.min)*c:0):(p.max>p.def?c+(v-p.def)/(p.max-p.def)*(1-c):1);
  return Math.max(0,Math.min(1,l));
}
export function valOf(p,l,N){   // weight 0..1 -> parameter value, rounded to the slider step
  const c=1/N,v=l<=c?p.min+(p.def-p.min)*l/c:p.def+(p.max-p.def)*(l-c)/(1-c),dec=(String(p.step).split('.')[1]||'').length;
  return Math.max(p.min,Math.min(p.max,+(Math.round(v/p.step)*p.step).toFixed(dec)));
}
export function spokeOf(p,v){   // parameter value -> position along its spoke: minimum 0, default .5, maximum 1
  const s=v<=p.def?(p.def>p.min?.5*(v-p.min)/(p.def-p.min):0):(p.max>p.def?.5+.5*(v-p.def)/(p.max-p.def):1);
  return Math.max(0,Math.min(1,s));
}
export function spokeVal(p,s){   // inverse of spokeOf, rounded to the slider step
  const v=s<=.5?p.min+(p.def-p.min)*s/.5:p.def+(p.max-p.def)*(s-.5)/.5,dec=(String(p.step).split('.')[1]||'').length;
  return Math.max(p.min,Math.min(p.max,+(Math.round(v/p.step)*p.step).toFixed(dec)));
}
