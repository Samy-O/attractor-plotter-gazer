// The app's settings, shared by every module, and which features are active in the current mode.

/* ---------- State ---------- */
export const state={system:'lorenz',P:{},steps:22000,dt:.005,skip:500,seed:0,spin:0,tilt:-90,roll:0,persp:0,
  paper:'A4',orient:'landscape',margin:15,pen:.3,tol:.05,speed:40,speedUp:150,lift:.25,
  labelOn:false,labelPos:'bottom-left',labelFont:'plain',labelSize:4,labelKeys:[],
  part:false,partN:20000,partShape:'cube',partSpeed:1,partTrail:.7,stars:false,flow:false,flowSpeed:10,flowT:0,shimmer:false,shimSpeed:.5,shimT:0,starStep:20,starSize:2,starSeed:1,lineColor:'#a8dcff',bgColor:'#0e1114',bgSvg:false,
  mode:'gaze',gazeZoom:1,rotSpeed:14,paramView:'pad'};

/* ---------- Layout: which control sections each mode shows, in order ----------
   Section ids match the data-sec attribute in the HTML. To move a section to or from a mode, edit these lists.
   A feature is only active in a mode whose list contains its section (see starsActive and friends below). */
export const LAYOUT={
  gaze:['system','trajectory','stars','particles','color','view','tools'],
  plot:['system','trajectory','view','color','paper','stars','label','pen','tools']
};
/* Features that live inside another section (rows tagged data-feat) and are only offered in some modes */
export const FEATURES={gaze:['flow','shimmer'],plot:[]};
export const inMode=id=>LAYOUT[state.mode].includes(id)||FEATURES[state.mode].includes(id);
export const starsActive=()=>state.stars&&inMode('stars');
export const partActive=()=>state.part&&inMode('particles');
export const flowActive=()=>starsActive()&&inMode('flow')&&state.flow;
export const shimActive=()=>starsActive()&&inMode('shimmer')&&state.shimmer;
export const labelActive=()=>state.labelOn&&inMode('label');
export const REDUCED_MOTION=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
