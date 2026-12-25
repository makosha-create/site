/* Lightweight, dependency-free orthographic 3D renderer. Illustrative geometry, not engineering CAD. */
(function(){
const palette={concrete:'#deddd2',inner:'#d9d9d0',core:'#aeb7ae',steel:'#525a55',facade:'#bda184',joint:'#c8c7bc',roof:'#3f4947',window:'#283b42'};
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function mix(hex,f){let n=parseInt(hex.replace('#',''),16);return 'rgb('+[n>>16,(n>>8)&255,n&255].map(v=>clamp(Math.round(v*f),0,255)).join(',')+')'}
function normal(v){let a=v[1].map((x,i)=>x-v[0][i]),b=v[2].map((x,i)=>x-v[0][i]);let n=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],l=Math.hypot(...n);return n.map(x=>x/(l||1))}
class Mesh{
 constructor(){this.faces=[]}
 face(v,color,style){this.faces.push({v,color,style,n:normal(v)})}
 box(x,y,z,w,h,d,color,style={}){
 const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
 const v=[[a,c,f],[b,c,f],[b,e,f],[a,e,f],[a,c,g],[b,c,g],[b,e,g],[a,e,g]];
 const fs=[[1,0,3,2],[4,5,6,7],[0,1,5,4],[3,7,6,2],[0,4,7,3],[5,1,2,6]];
 fs.forEach((face,i)=>this.face(face.map(j=>v[j]),color,style[i]||style.all||null))
 }
 rod(x,y,z,len){this.box(x,y,z,.017,.017,len,palette.steel);this.box(x,y,z-len/2,.047,.047,.018,palette.steel);this.box(x,y,z+len/2,.047,.047,.018,palette.steel)}
 panel(x,y,z,outer=true,w=1,h=.5,color=palette.facade,texture='brick'){
 let c=outer?color:palette.inner;let s=outer?{texture,rows:Math.max(2,Math.round(h/.083)),cols:Math.max(2,Math.round(w/.15)),rough:true}:{rough:true};
 let first=this.faces.length;this.box(x,y,z,w,h,.04,c,{1:s,0:outer?{rough:true}:s,2:{rough:true},3:{rough:true},4:{rough:true},5:{rough:true}});
 // simplified tongue at top and recessed edge, model for demonstration only
 this.box(x,y+h/2+.006,z,w-.025,.012,.016,palette.joint,{all:{rough:true}});
 this.box(x-w/2-.004,y,z,.008,h-.02,.015,palette.joint);for(let f of this.faces.slice(first)){f.panelZ=z;}
 }
}
function wallMesh(mode, split=.78){
 let m=new Mesh(),fy=0,outerZ=.18,innerZ=-.18;
 if(mode==='panel'){m.panel(0,0,0,true);for(let x of [-.32,.32])for(let y of [-.14,.14])m.box(x,y,-.025,.046,.046,.014,palette.steel);return m}
 if(mode==='cut'){outerZ=.18+.31*split;innerZ=-.18-.24*split;
 m.panel(-.08,0,outerZ,true);
 m.panel(.02,0,innerZ,false);
 // Pull the core apart from the face for a clear exploded view.
 m.box(.035,0,.02,.94,.48,.29,palette.core,{all:{texture:'foam',rough:true}});
 for(let x of [-.33,.34])for(let y of [-.15,.15])m.rod(x,y,(outerZ+innerZ)/2,outerZ-innerZ-.04);
 return m}
 if(mode==='assembly')return stepMesh(2)
 m.panel(0,0,outerZ,true);m.panel(0,0,innerZ,false);
 for(let x of [-.32,.32])for(let y of [-.15,.15])m.rod(x,y,0,.36);
 return m;
}
function stepMesh(step){
 let m=new Mesh();m.box(0,-.30,0,2.65,.12,.85,'#b1b7ab',{all:{rough:true}});
 if(step===-1){
  for(const z of [-.18,.18])m.box(0,-.237,z,2.62,.006,.014,'#be1c30');
  for(const x of [-1,0,1])m.box(x,-.237,0,.014,.006,.68,'#be1c30');
  return m
 }
 const count=step>=2?3:2;
 for(let row=0;row<(step>=2?2:1);row++){
  let yy=-.04+row*.50;
  for(let i=0;i<count;i++){
   let w=step>=2?.80:1,x=(i-(count-1)/2)*(w+.006)+(row===1?.13:0);
   m.panel(x,yy,.18,true,w,.49,step===5?'#455568':step===4?'#f5e9cd':'#bbb9af');
   if(step>=1){m.panel(x,yy,-.18,false,w,.49);for(let d of [-.25,.25])m.rod(x+d,yy,.0,.36)}
   if(step>=3)m.box(x,yy-.02,0,w-.016,.45,.32,palette.core,{all:{texture:'foam',rough:true}});
  }
 }
 return m
}
function roof(m,x,y,z,w,d,rise,gableColor){let a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2;
 const v=[[a,y,c],[b,y,c],[b,y,e],[a,y,e],[x,y+rise,c],[x,y+rise,e]];
 m.face([v[3],v[5],v[4],v[0]],palette.roof,{texture:'roof',rows:1,cols:20});
 m.face([v[5],v[2],v[1],v[4]],palette.roof,{texture:'roof',rows:1,cols:20});
 m.face([v[2],v[5],v[3]],gableColor||'#e1ddd1');m.face([v[0],v[4],v[1]],gableColor||'#c9c8bd');
 m.box(x,y-.025,z,w,.05,d,'#414844');
}
// Architectural massing for the facade configurator. Not a working building design.
function hipRoof(m,x,y,z,w,d,rise){
 const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,halfRidge=Math.max(.16,(w-d)/2+.13);
 const fl=[a,y,e],fr=[b,y,e],br=[b,y,c],bl=[a,y,c],rl=[x-halfRidge,y+rise,z],rr=[x+halfRidge,y+rise,z];
 const cover='#3b4242',roofStyle={texture:'roof',rows:1,cols:24,roofAxis:'x'};
 // Four slopes with correctly oriented surfaces, eaves and a compact ridge.
 m.face([fl,fr,rr,rl],cover,roofStyle);
 m.face([br,bl,rl,rr],cover,roofStyle);
 m.face([fr,br,rr],cover,{texture:'roof',cols:20,roofAxis:'z'});
 m.face([bl,fl,rl],cover,{texture:'roof',cols:20,roofAxis:'z'});
 m.box(x,y-.026,z,w,.065,d,'#333b39');
 m.box(x,y-.017,e,w+.04,.038,.045,'#383f3d');
 m.box(x,y-.017,c,w+.04,.038,.045,'#383f3d');
 m.box(a,y-.017,z,.045,.038,d,'#383f3d');
 m.box(b,y-.017,z,.045,.038,d,'#383f3d');
 m.box(x,y+rise,z,2*halfRidge+.045,.045,.075,'#4b5350');
}
function houseMesh(floors=1,texture='brick',color='#c9ab87'){
 const m=new Mesh(),w=4.05,d=3.13,story=1.08,base=-.41,h=story*floors;
 const ground=base-.15,stone='#a9aaa0',trim='#3e4847';
 // Thin plinth and paved entry rather than a thick model-display slab.
 m.box(0,ground+.018,0,w+.44,.044,d+.39,'#a7aea2',{all:{rough:true}});
 m.box(0,base-.065,0,w+.085,.13,d+.085,'#6d756e',{all:{rough:true}});
 const rows=texture==='brick'?28:texture==='stone'?13:1;
 const cols=texture==='brick'?42:texture==='stone'?19:1;
 const fstyle=(windows,depth=w)=>({texture,rough:true,rows,cols:Math.round(cols*depth/w),windows,modern:true});
 for(let i=0;i<floors;i++){
  const y=base+story*(i+.5);
  const front=i===0?[[.085,.19,.31,.64],[.485,.035,.145,.79,'door'],[.72,.28,.20,.51]]:[[.09,.24,.30,.54],[.49,.26,.15,.51],[.725,.24,.19,.54]];
  const back=i===0?[[.09,.18,.32,.65],[.61,.285,.25,.49]]:[[.12,.25,.25,.52],[.61,.25,.27,.52]];
  const side=i===0?[[.12,.23,.27,.56],[.63,.27,.23,.51]]:[[.14,.27,.24,.52],[.63,.27,.23,.52]];
  m.box(0,y,0,w,story,d,color,{0:fstyle(back),1:fstyle(front),4:fstyle(side,d),5:fstyle(side,d),3:{rough:true}});
 }
 hipRoof(m,0,base+h+.045,0,w+.34,d+.34,floors===1?.61:.57);
 // Separate entry architecture: low landing, steps, slim posts and flat canopy.
 const entryX=(.485+.145/2-.5)*w,entryZ=d/2;
 m.box(entryX,base-.092,entryZ+.29,.98,.095,.58,stone,{all:{rough:true}});
 m.box(entryX,base-.137,entryZ+.64,1.06,.055,.21,stone,{all:{rough:true}});
 m.box(entryX,ground+.015,entryZ+.90,1.10,.035,.38,'#b9bcb0',{all:{rough:true}});
 const canopyY=base+.93;
 m.box(entryX,canopyY,entryZ+.30,1.08,.079,.65,trim,{all:{rough:true}});
 m.box(entryX,canopyY-.049,entryZ+.29,1.01,.021,.58,'#b2ada0');
 for(let dx of [-.465,.465])m.box(entryX+dx,(base-.045+canopyY-.045)/2,entryZ+.55,.052,canopyY-base,.052,trim);
 // Modest rainwater detail, paired with the dark fascia.
 for(let xx of [-w/2+.10,w/2-.10])m.box(xx,base+h/2,entryZ+.036,.045,h+.03,.045,trim);
 return m
}
function bilerp(v,u,t){const a=v[0],b=v[1],c=v[2],d=v[3];return [0,1].map(i=>(a[i]*(1-u)+b[i]*u)*(1-t)+(d[i]*(1-u)+c[i]*u)*t)}
function poly(ctx,v,fill,stroke,width=.8){ctx.beginPath();ctx.moveTo(v[0][0],v[0][1]);for(let i=1;i<v.length;i++)ctx.lineTo(v[i][0],v[i][1]);ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function line(ctx,a,b,col,width=1){ctx.strokeStyle=col;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke()}
function decorate(ctx,p,q,style,shade){
 if(!style||p.v.length!==4)return;
 const pt=(u,v)=>bilerp(q,u,v);
 ctx.save();poly(ctx,q,null,null);ctx.clip();
 let cols=style.cols||8,rows=style.rows||5;
 if(style.rough){
  let seed=7891;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  for(let i=0;i<Math.min(180,Math.max(25,Math.round(Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1])*1.4)));i++){
   let a=pt(rand(),rand());ctx.fillStyle=i%2?'#222a2115':'#ffffff40';ctx.fillRect(a[0],a[1],1+rand()*1.3,1+rand()*1.1)
  }
 }
 if(style.texture==='brick'||style.texture==='stone'){
  const stone=style.texture==='stone';if(stone){rows=Math.max(2,Math.round(rows*.62));cols=Math.max(3,Math.round(cols*.57))}
  for(let r=0;r<rows;r++){
    line(ctx,pt(0,r/rows),pt(1,r/rows),mix(p.color,.75*shade),.8);
    for(let c=0;c<=cols;c++){
      const u=(c+(r%2)*.5)/cols;if(u>0&&u<1){line(ctx,pt(u,r/rows),pt(u,(r+1)/rows),mix(p.color,.73*shade),.8)}
      if(c<cols&&((c+r*5)%7===2)){
       const u0=Math.max(0,u),u1=Math.min(1,u+1/cols);
       if(u0<u1)poly(ctx,[pt(u0,r/rows),pt(u1,r/rows),pt(u1,(r+1)/rows),pt(u0,(r+1)/rows)],'#ffffff13',null)
      }
    }
  }
 }else if(style.texture==='foam'){
  let seed=22;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
  for(let i=0;i<140;i++){
    let p=pt(rand(),rand());ctx.beginPath();ctx.arc(p[0],p[1],.6+rand()*1.5,0,Math.PI*2);ctx.fillStyle=i%2?'#424e3d20':'#fff7';ctx.fill()
  }
 }else if(style.texture==='roof'){for(let j=1;j<cols;j++)line(ctx,pt(j/cols,0),pt(j/cols,1),'#13272144',.8)}
 if(style.windows){
  for(let [u,v,w,h,t] of style.windows){
   const rect=(a,b,c,d,color,stroke)=>poly(ctx,[pt(a,b),pt(a+c,b),pt(a+c,b+d),pt(a,b+d)],color,stroke,.6);
   rect(u-.012,v-.015,w+.024,h+.03,'#eeeade','#758076');rect(u,v,w,h,t==='door'?'#414c48':'#34494e','#1d2829');if(t!=='door'){
   rect(u+.012,v+.018,w*.42,h-.035,'#8cabad70');line(ctx,pt(u+w/2,v),pt(u+w/2,v+h),'#e5e5d9',2);line(ctx,pt(u,v+h*.60),pt(u+w,v+h*.60),'#d9dfd6',1.4);
   }else{line(ctx,pt(u+w*.85,v+h*.45),pt(u+w*.68,v+h*.45),'#f5f3e9',2)}
  }
 }
 ctx.restore()
}
class Viewer{
 constructor(canvas,kind){
  this.canvas=canvas;this.kind=kind;this.ctx=canvas.getContext('2d');this.explosion=.78;this.mode=kind==='wall'?'cut':kind==='step'?0:1;this.texture='brick';this.color='#c9ab87';this.yaw=-.57;this.pitch=.44;this.zoom=1;this.down=false;this.mesh=null;
  this.mesh=this.build();this.observer=new ResizeObserver(()=>this.draw());this.observer.observe(canvas);
  canvas.addEventListener('pointerdown',e=>{this.down=true;this.lastX=e.clientX;this.lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{if(!this.down)return;this.yaw+=(e.clientX-this.lastX)*.012;this.pitch=clamp(this.pitch+(e.clientY-this.lastY)*.009,-.12,1.38);this.lastX=e.clientX;this.lastY=e.clientY;this.draw()});
  for(let ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>this.down=false);
  canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','0'].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft')this.yaw-=.18;if(e.key==='ArrowRight')this.yaw+=.18;if(e.key==='ArrowUp')this.pitch=clamp(this.pitch+.12,-.12,1.38);if(e.key==='ArrowDown')this.pitch=clamp(this.pitch-.12,-.12,1.38);if(e.key==='+'||e.key==='=')this.action('plus');if(e.key==='-')this.action('minus');if(e.key==='0')this.action('reset');this.draw()}});
  this.draw()
 }
 build(){return this.kind==='wall'?wallMesh(this.mode,this.explosion):this.kind==='step'?stepMesh(this.mode):houseMesh(this.mode,this.texture,this.color)}
 update(opts){Object.assign(this,opts);this.mesh=this.build();this.draw()}
 action(a){if(a==='reset'){this.yaw=-.57;this.pitch=.44;this.zoom=1}else this.zoom=clamp(this.zoom*(a==='plus'?1.15:1/1.15),.65,1.7);this.draw()}
 draw(){
 const c=this.canvas,rect=c.getBoundingClientRect();if(rect.width<10||rect.height<10)return;
 const W=rect.width,H=rect.height,dpr=Math.min(2,window.devicePixelRatio||1);
 if(c.width!==Math.round(W*dpr)||c.height!==Math.round(H*dpr)){c.width=Math.round(W*dpr);c.height=Math.round(H*dpr)}
 const ctx=this.ctx;ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);
 const C=Math.cos(this.yaw),S=Math.sin(this.yaw),cp=Math.cos(this.pitch),sp=Math.sin(this.pitch);
 const rot=([x,y,z])=>[C*x-S*z,cp*y-sp*(S*x+C*z),sp*y+cp*(S*x+C*z)];
 const all=this.mesh.faces.flatMap(f=>f.v.map(rot));let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 all.forEach(([x,y])=>{xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)});
 const cmx=(xmin+xmax)/2,cmy=(ymin+ymax)/2;
 let availW=W*(this.kind==='wall'?.82:.83),availH=H*(this.kind==='wall'?.68:.72);
 const scale=Math.min(availW/(xmax-xmin),availH/(ymax-ymin))*this.zoom;
 const ox=W/2-cmx*scale,oy=H*.53+cmy*scale;
 const project=v=>{let [x,y,z]=rot(v);return [ox+x*scale,oy-y*scale,z]};
 // ground grid in world coordinates, clipped to the canvas
 const minY=Math.min(...this.mesh.faces.flatMap(f=>f.v.map(v=>v[1])))-.02;
 const step=this.kind==='house'?.5:this.kind==='step'?.25:.125, extent=this.kind==='house'?5:this.kind==='step'?3:1.5;
 for(let t=-extent;t<=extent+.001;t+=step){
 line(ctx,project([t,minY,-extent]),project([t,minY,extent]),'#87948524',.75);
 line(ctx,project([-extent,minY,t]),project([extent,minY,t]),'#87948524',.75)
 }
 // Soft elliptical grounding shadow
 let shadow=ctx.createRadialGradient(W/2,H*.70,4,W/2,H*.70,Math.min(W,H)*.38);shadow.addColorStop(0,'#42483f36');shadow.addColorStop(1,'#42483f00');ctx.save();ctx.translate(W/2,H*.72);ctx.scale(1,.42);ctx.translate(-W/2,-H*.72);ctx.fillStyle=shadow;ctx.fillRect(0,0,W,H*1.8);ctx.restore();
 let faces=this.mesh.faces.map(f=>{const p=f.v.map(project),rz=rot(f.n)[2];return {...f,p,rz,depth:p.reduce((s,v)=>s+v[2],0)/p.length}}).filter(f=>f.rz>0.0001).sort((a,b)=>{if(this.kind==='wall'&&['cut','block'].includes(this.mode)&&Math.abs(C)>.25){const near=f=>f.panelZ!==undefined&&f.panelZ*C>0?1:0;return near(a)-near(b)||a.depth-b.depth}return a.depth-b.depth});
 for(let f of faces){
 let n=f.n,light=.79+.21*Math.max(0,n[0]*-.3+n[1]*.86+n[2]*.42)+.055*Math.max(0,f.rz);
 poly(ctx,f.p,mix(f.color,light),'#4d564c60',.62);decorate(ctx,f,f.p,f.style,light)
 }
 }
}
window.ReactionViewer=Viewer;window.ReactionGeometry={wallMesh,stepMesh,houseMesh,normal};
})();
