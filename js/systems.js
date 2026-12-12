// The attractors: equations, default values, slider ranges, help texts and fun-zone tests. Pure data, no DOM.
// Each system: x0 start point, dt, steps, skip, view angles, params [{k,label,min,max,step,def}], f(state, P, out)
// writing the derivatives, and optionally a fun zone with its funTip: fun(P) (exact test), funLyap (threshold on the
// largest Lyapunov exponent) or funDim (threshold on the box-counting dimension of the drawn path). See fun-shade.js.
// lyapSkip and lyapSteps lengthen the Lyapunov runs for systems whose transients are slow.
// No fun zone for Simone (rich spots scattered over the triangle) or Rabinovich-Fabrikant (by choice, for now).

/* ---------- Paper sizes (portrait, mm). Only ENABLED_PAPERS show in the menu. ---------- */
export const PAPERS={A6:[105,148],A5:[148,210],A4:[210,297],A3:[297,420],A2:[420,594],A1:[594,841],A0:[841,1189],'2A0':[1189,1682]};
export const ENABLED_PAPERS=['A4'];

/* ---------- Systems ---------- */
export const SYSTEMS={
  lorenz:{name:'Lorenz',x0:[1,1,1],dt:.005,steps:22000,skip:500,view:{spin:0,tilt:-90,roll:0},
    params:[{k:'sigma',label:'σ (sigma)',min:1,max:30,step:.1,def:10},{k:'rho',label:'ρ (rho)',min:5,max:60,step:.1,def:28},{k:'beta',label:'β (beta)',min:.5,max:6,step:.001,def:2.667}],
    f(s,P,o){o[0]=P.sigma*(s[1]-s[0]);o[1]=s[0]*(P.rho-s[2])-s[1];o[2]=s[0]*s[1]-P.beta*s[2];},
    /* fun zone, shaded on the parameter polygon: both fixed points unstable (ρ above the Hopf value), which the butterfly needs */
    fun:P=>P.sigma>P.beta+1&&P.rho>P.sigma*(P.sigma+P.beta+3)/(P.sigma-P.beta-1),
    funTip:'Where the path stays chaotic and draws the butterfly: σ > β + 1 and ρ > σ(σ + β + 3) / (σ − β − 1). Outside it the path spirals into a point or settles into a simple loop.'},
  rossler:{name:'Rössler',x0:[1,1,0],dt:.02,steps:25000,skip:500,view:{spin:0,tilt:-55,roll:0},
    params:[{k:'a',label:'a',min:.05,max:.4,step:.005,def:.2},{k:'b',label:'b',min:.05,max:2,step:.01,def:.2},{k:'c',label:'c',min:2,max:12,step:.05,def:5.7}],
    f(s,P,o){o[0]=-s[1]-s[2];o[1]=s[0]+P.a*s[1];o[2]=P.b+s[2]*(s[0]-P.c);},
    /* no closed form here: the fun zone is where the largest Lyapunov exponent, computed numerically, is above this value */
    funLyap:.02,
    funTip:'Where to look for chaotic shapes: two paths that start almost together drift apart (largest Lyapunov exponent above 0.02), so the drawing keeps folding instead of closing into a simple loop. It is computed numerically and smoothed, so take it as a hint: a few spots inside settle into loops, and a few outside are chaotic.'},
  aizawa:{name:'Aizawa',x0:[.1,1,.01],dt:.005,steps:75000,skip:2000,view:{spin:29,tilt:-63,roll:0},
    params:[{k:'a',label:'a',min:.5,max:1.2,step:.01,def:.95},{k:'b',label:'b',min:.3,max:1,step:.01,def:.7},{k:'c',label:'c',min:.2,max:1,step:.01,def:.6},
            {k:'d',label:'d',min:2,max:5,step:.05,def:3.5},{k:'e',label:'e',min:0,max:.6,step:.01,def:.25},{k:'f',label:'f',min:0,max:.3,step:.005,def:.1}],
    f(s,P,o){const x=s[0],y=s[1],z=s[2];o[0]=(z-P.b)*x-P.d*y;o[1]=P.d*x+(z-P.b)*y;
      o[2]=P.c+P.a*z-z*z*z/3-(x*x+y*y)*(1+P.e*z)+P.f*z*x*x*x;},
    /* box-counting dimension, not the Lyapunov exponent: from this start the classic shape is a long, slow approach onto
       a loop (exponent ~0), and that approach is what makes the drawing */
    funDim:1.3,
    funTip:'Where the drawing fills out into a surface instead of tracing a simple loop: the path as drawn has a box-counting dimension above 1.3 (about 1 for a loop, 2 for a surface). It is computed numerically and smoothed, so take it as a hint.'},
  thomas:{name:'Thomas',x0:[1.1,1.1,-.01],dt:.05,steps:40000,skip:200,view:{spin:20,tilt:-55,roll:0},
    params:[{k:'b',label:'b (damping)',min:.05,max:.4,step:.001,def:.208186}],
    f(s,P,o){o[0]=Math.sin(s[1])-P.b*s[0];o[1]=Math.sin(s[2])-P.b*s[1];o[2]=Math.sin(s[0])-P.b*s[2];}},
  halvorsen:{name:'Halvorsen',x0:[-1.48,-1.51,2.04],dt:.005,steps:40000,skip:1000,view:{spin:40,tilt:-60,roll:0},
    params:[{k:'a',label:'a',min:1,max:2.5,step:.01,def:1.89}],
    f(s,P,o){const x=s[0],y=s[1],z=s[2];o[0]=-P.a*x-4*y-4*z-y*y;o[1]=-P.a*y-4*z-4*x-z*z;o[2]=-P.a*z-4*x-4*y-x*x;}},
  chen:{name:'Chen',x0:[-3,2,20],dt:.002,steps:40000,skip:1000,view:{spin:0,tilt:-90,roll:0},
    params:[{k:'a',label:'a',min:20,max:45,step:.1,def:35},{k:'b',label:'b',min:1,max:8,step:.05,def:3},{k:'c',label:'c',min:15,max:35,step:.1,def:28}],
    f(s,P,o){o[0]=P.a*(s[1]-s[0]);o[1]=(P.c-P.a)*s[0]-s[0]*s[2]+P.c*s[1];o[2]=s[0]*s[1]-P.b*s[2];},
    /* long runs: with the default length, slow transients at low a look chaotic and add a false band along the bottom */
    funLyap:.1,lyapSkip:12000,lyapSteps:40000,
    funTip:'Where to look for chaotic shapes: two paths that start almost together drift apart (largest Lyapunov exponent above 0.1), so the two wings keep trading the path. It is computed numerically and smoothed, so take it as a hint. The classic values sit near its lower edge.'},
  dadras:{name:'Dadras',x0:[1,-3,2],dt:.005,steps:40000,skip:1000,view:{spin:20,tilt:-60,roll:0},
    params:[{k:'a',label:'a',min:1,max:5,step:.05,def:3},{k:'b',label:'b',min:1,max:4,step:.05,def:2.7},{k:'c',label:'c',min:.5,max:3,step:.05,def:1.7},
            {k:'d',label:'d',min:.5,max:4,step:.05,def:2},{k:'e',label:'e',min:3,max:12,step:.1,def:9}],
    f(s,P,o){const x=s[0],y=s[1],z=s[2];o[0]=y-P.a*x+P.b*y*z;o[1]=P.c*y-x*z+z;o[2]=P.d*x*y-P.e*z;},
    funLyap:.02,
    funTip:'Where to look for chaotic shapes: two paths that start almost together drift apart (largest Lyapunov exponent above 0.02), so the drawing keeps folding instead of closing into a loop or a point. It is computed numerically and smoothed, so take it as a hint: a few spots inside settle down, and a few outside are chaotic.'},
  rabfab:{name:'Rabinovich-Fabrikant',x0:[-1,0,.5],dt:.005,steps:30000,skip:500,view:{spin:0,tilt:-55,roll:0},
    params:[{k:'alpha',label:'α (alpha)',min:.05,max:1.2,step:.005,def:.14},{k:'gamma',label:'γ (gamma)',min:.01,max:1,step:.005,def:.1}],
    f(s,P,o){const x=s[0],y=s[1],z=s[2];o[0]=y*(z-1+x*x)+P.gamma*x;o[1]=x*(3*z+1-x*x)+P.gamma*y;o[2]=-2*z*(P.alpha+x*y);}},
  chenlee:{name:'Chen-Lee',x0:[.2,.2,.2],dt:.004,steps:15000,skip:1000,view:{spin:20,tilt:-60,roll:0},
    params:[{k:'a',label:'a',min:1,max:10,step:.1,def:5},{k:'b',label:'b',min:-20,max:-1,step:.1,def:-10},{k:'c',label:'c',min:-8,max:-.5,step:.05,def:-3.8}],
    f(s,P,o){const x=s[0],y=s[1],z=s[2];o[0]=P.a*x-y*z;o[1]=P.b*y+x*z;o[2]=P.c*z+x*y/3;},
    /* 0.15 rather than lower: the left side holds weakly positive exponents that come and go with the run length */
    funLyap:.15,
    funTip:'Where to look for chaotic shapes: two paths that start almost together drift apart (largest Lyapunov exponent above 0.15), so the drawing keeps folding instead of closing into a loop. It is computed numerically and smoothed, so take it as a hint: a few spots inside settle down, and a few outside are chaotic.'},
  /* 3D flow: dx/dt = scale*(sin(a*y) + cos(b*z)) - x, cyclic in x, y, z. Each variable relaxes toward a bounded target, so it cannot diverge. */
  simone:{name:'Simone',x0:[1,2,3],dt:.02,steps:30000,skip:500,view:{spin:20,tilt:-60,roll:0},
    params:[{k:'a',label:'a',min:1,max:12,step:.01,def:5.51},{k:'b',label:'b',min:1,max:12,step:.01,def:4.84},{k:'scale',label:'scale',min:.5,max:4,step:.05,def:2.5}],
    f(s,P,o){const x=s[0],y=s[1],z=s[2],k=P.scale;
      o[0]=k*(Math.sin(P.a*y)+Math.cos(P.b*z))-x;o[1]=k*(Math.sin(P.a*z)+Math.cos(P.b*x))-y;o[2]=k*(Math.sin(P.a*x)+Math.cos(P.b*y))-z;}}
};
// The equations as shown in the System section (collapsible box under the menu): one line per variable, written with
// the parameters' symbols (the first word of their label). Keep them in step with f() above.
export const EQUATIONS={
  lorenz:['dx/dt = σ(y − x)','dy/dt = x(ρ − z) − y','dz/dt = xy − βz'],
  rossler:['dx/dt = −y − z','dy/dt = x + ay','dz/dt = b + z(x − c)'],
  aizawa:['dx/dt = (z − b)x − dy','dy/dt = dx + (z − b)y','dz/dt = c + az − z³/3 − (x² + y²)(1 + ez) + fzx³'],
  thomas:['dx/dt = sin(y) − bx','dy/dt = sin(z) − by','dz/dt = sin(x) − bz'],
  halvorsen:['dx/dt = −ax − 4y − 4z − y²','dy/dt = −ay − 4z − 4x − z²','dz/dt = −az − 4x − 4y − x²'],
  chen:['dx/dt = a(y − x)','dy/dt = (c − a)x − xz + cy','dz/dt = xy − bz'],
  dadras:['dx/dt = y − ax + byz','dy/dt = cy − xz + z','dz/dt = dxy − ez'],
  rabfab:['dx/dt = y(z − 1 + x²) + γx','dy/dt = x(3z + 1 − x²) + γy','dz/dt = −2z(α + xy)'],
  chenlee:['dx/dt = ax − yz','dy/dt = by + xz','dz/dt = cz + xy/3'],
  simone:['dx/dt = scale·(sin(ay) + cos(bz)) − x','dy/dt = scale·(sin(az) + cos(bx)) − y','dz/dt = scale·(sin(ax) + cos(by)) − z'],
};
export const TAGS={sigma:'SIGMA',rho:'RHO',beta:'BETA',alpha:'ALPHA',gamma:'GAMMA'};  // other parameters print as their upper-case letter
export const TIPS={
  lorenz:{sigma:'Prandtl number: how strongly x is pulled toward y.',
          rho:'Rayleigh number, the main driving strength. Chaos starts near 24.7; 28 is the classic value.',
          beta:'Damping of z. The classic value is 8/3.'},
  rossler:{a:'Feeds y back into itself and sets how fast the x–y spiral grows.',
           b:'Constant drive on z, which sets the baseline of the tall spikes.',
           c:'Main bifurcation parameter: raising it takes the loop through period doubling to chaos near 5.7.'},
  aizawa:{a:'Linear drive on z, balanced by the cubic term.',
          b:'Height at which the x–y motion switches from growing to shrinking.',
          c:'Constant push on z.',
          d:'Rotation speed of the x–y swirl.',
          e:'How strongly the radius (x² + y²) feeds into z.',
          f:'Small z·x³ term that breaks the symmetry around the z axis.'},
  thomas:{b:'Damping. Lower values roam more widely and chaotically, higher values settle into simpler loops.'},
  halvorsen:{a:'Damping strength, in a system with three-fold symmetry between x, y and z.'},
  chen:{a:'Couples x to y, like σ in the Lorenz system.',
        b:'Damping of z.',
        c:'Overall drive strength in the y equation.'},
  dadras:{a:'Damping of x.',
          b:'Strength of the y·z feedback into x.',
          c:'Linear growth rate of y.',
          d:'Strength of the x·y drive on z.',
          e:'Damping of z.'},
  rabfab:{alpha:'Decay rate of z, coupled to the x·y product.',
          gamma:'Growth rate of x and y. The pair 0.14 and 0.1 is a classic chaotic choice.'},
  chenlee:{a:'Linear growth rate of x, fed back through the y·z term.',
           b:'Linear rate of y. Negative values damp it.',
           c:'Linear rate of z. Negative values damp it.'},
  simone:{a:'Frequency of the sine terms. Higher values fold the path into finer loops.',
          b:'Frequency of the cosine terms. The pair 5.51 and 4.84 is a known good choice.',
          scale:'Amplitude of the targets each variable chases. 2 settles into a repeating loop, 2.5 is chaotic.'}
};

for (const k in SYSTEMS) SYSTEMS[k].key = k;   // each system knows its own key (used by the fun-zone worker)
