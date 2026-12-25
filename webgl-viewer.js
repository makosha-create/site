/* Physically lit, rotatable WebGL2 visualisations with depth testing and soft shadows.
   The meshes remain simplified architectural/technical concepts, not engineering drawings. */
(function(){
const Previous=window.ReactionViewer, G=window.ReactionGeometry;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), scale=(a,k)=>a.map(v=>v*k), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], norm=a=>scale(a,1/(Math.hypot(...a)||1));
function matMul(a,b){let out=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];return out}
function view(eye,target,up=[0,1,0]){let z=norm(sub(eye,target)),x=norm(cross(up,z)),y=cross(z,x);return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1])}
function ortho(l,r,b,t,n,f){return new Float32Array([2/(r-l),0,0,0,0,2/(t-b),0,0,0,0,-2/(f-n),0,-(r+l)/(r-l),-(t+b)/(t-b),-(f+n)/(f-n),1])}
function perspective(fov,aspect,n,f){let d=1/Math.tan(fov/2);return new Float32Array([d/aspect,0,0,0,0,d,0,0,0,0,(f+n)/(n-f),-1,0,0,(2*f*n)/(n-f),0])}
function program(gl,vs,fs){const shaders=[vs,fs].map((src,i)=>{let s=gl.createShader(i?gl.FRAGMENT_SHADER:gl.VERTEX_SHADER);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s});let p=gl.createProgram();shaders.forEach(s=>gl.attachShader(p,s));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));shaders.forEach(s=>gl.deleteShader(s));return p}
const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aUV;
layout(location=3) in vec3 aColor;
layout(location=4) in vec3 aMaterial;
uniform mat4 uViewProj;
uniform mat4 uLight;
out vec3 vPosition;out vec3 vNormal;out vec2 vUV;out vec3 vColor;flat out vec3 vMaterial;out vec4 vShadow;
void main(){vPosition=aPosition;vNormal=aNormal;vUV=aUV;vColor=aColor;vMaterial=aMaterial;vShadow=uLight*vec4(aPosition,1.0);gl_Position=uViewProj*vec4(aPosition,1.0);}
`;
const FS=`#version 300 es
precision highp float;
in vec3 vPosition;in vec3 vNormal;in vec2 vUV;in vec3 vColor;flat in vec3 vMaterial;in vec4 vShadow;
uniform vec3 uEye;
uniform vec3 uLightDir;
uniform sampler2D uShadow;
uniform float uGround;uniform float uScale;
out vec4 color;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float hash3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);}
float noise3(vec3 p){vec3 i=floor(p), f=fract(p);vec3 u=f*f*(3.0-2.0*f);return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),u.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),u.x),u.y),mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),u.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),u.x),u.y),u.z);}
float shadow(vec3 n){vec3 p=vShadow.xyz/vShadow.w*.5+.5;if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0||p.z<0.0||p.z>1.0)return 1.0;float b=max(.0009*(1.0-dot(n,uLightDir)),.00035),v=0.;vec2 ds=1./vec2(textureSize(uShadow,0));for(int j=-2;j<=2;j++){for(int i=-2;i<=2;i++){float d=texture(uShadow,p.xy+vec2(float(i),float(j))*ds*1.5).r;v+=step(p.z-b,d);}}return v/25.;}
void main(){
 vec3 n=normalize(vNormal),base=vColor;float mat=vMaterial.x, bump=0., rough=.82;
 float noise=noise3(vPosition*90.0),noiseFine=noise3(vPosition*390.0);
 if(mat<.5){base*=.925+.145*noise+.07*(noiseFine-.5);bump=(noise-.5)*.014;}
 else if(mat<2.5){
   vec2 repeat=max(vMaterial.yz,vec2(1));vec2 st=vUV*repeat;float row=floor(st.y);float s=st.x+mod(row,2.)*.5;vec2 id=vec2(floor(s),row),cell=vec2(fract(s),fract(st.y));float mort=mat<1.5?.040:.027;
   vec2 edge=min(cell,1.-cell);float dist=min(edge.x,edge.y);float face=smoothstep(mort,mort+.021,dist);float shade=.87+.22*hash(id);
   vec3 brick=base*shade*(.92+.18*noise+.12*(noiseFine-.5));vec3 mortar=mix(vec3(.43,.42,.39),base,.48);base=mix(mortar,brick,face);
   bump=.014*face+(noise-.5)*.007;rough=.92;
 }else if(mat<3.5){float grains=noise3(vPosition*130.);float por=1.-smoothstep(.17,.32,grains);base*=.80+.25*noise+.12*(noiseFine-.5)-.19*por;bump=(noise-.5)*.025-por*.005;rough=.99;}
 else if(mat<4.5){float seam=pow(abs(sin(vUV.x*vMaterial.y*3.14159)),20.);base*=.88+.22*seam;bump=seam*.003;rough=.52;}
 else if(mat<5.5){rough=.24;base*=.89+.19*noise;bump=0.;}
 else if(mat<6.5){rough=.17;vec3 ref=reflect(-normalize(uEye-vPosition),n);float sky=clamp(ref.y*.5+.5,0.,1.);float streak=smoothstep(.45,.58,sin((vPosition.x+vPosition.z)*8.+vPosition.y*4.));base=mix(vec3(.075,.13,.15),vec3(.50,.62,.67),sky*.75+.13*streak);bump=0.;}
 else if(mat<7.5){rough=.99;float fade=1.-smoothstep(2.2*uScale,5.8*uScale,length(vPosition.xz));base=mix(vec3(.87,.90,.85),vec3(.78,.82,.76),fade*.5);base*=.97+.03*noise;bump=0.;}
 // Surface gradients create subtle physically shaded micro-relief.
 vec3 dpdx=dFdx(vPosition),dpdy=dFdy(vPosition);
 vec3 r1=cross(dpdy,n),r2=cross(n,dpdx);float det=dot(dpdx,r1);
 if(abs(det)>1e-7){vec3 pert=(dFdx(bump)*r1+dFdy(bump)*r2)*sign(det);n=normalize(n*abs(det)-pert*.23);}
 float ndl=max(dot(n,uLightDir),0.),s=shadow(normalize(vNormal));vec3 v=normalize(uEye-vPosition),h=normalize(v+uLightDir);
 float hemi=.67+.14*n.y;
 float spec=pow(max(dot(n,h),0.),mix(7.,110.,1.-rough))*(1.-rough)*.27;
 float a=clamp((vPosition.y-uGround)/(uScale*.25)+.76,.76,1.);
 vec3 light=vec3(hemi)*mix(vec3(.90,.97,1.04),vec3(1.0),max(n.y,0.))+vec3(1.0,.92,.80)*ndl*(.65*s+.08);
 vec3 c=base*light*a+spec*s;
 // Low-contrast tonal response, with the ground fading into the panel backdrop.
 c=clamp(c,0.,1.);if(mat>6.5){c=mix(c,vec3(.875,.90,.85),smoothstep(1.6*uScale,5.5*uScale,length(vPosition.xz)));}
 color=vec4(c,1.);
}
`;
const SHVS=`#version 300 es
layout(location=0) in vec3 aPosition;uniform mat4 uLight;void main(){gl_Position=uLight*vec4(aPosition,1.0);}`;
const SHFS=`#version 300 es
precision highp float;void main(){}`;
function rgb(hex){let n=parseInt(hex.slice(1),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}
const LIGHT=norm([-.65,1.25,.86]);
function point(v,u,t){return add(add(scale(v[0],(1-u)*(1-t)),scale(v[1],u*(1-t))),add(scale(v[2],u*t),scale(v[3],(1-u)*t)))}
function makeMesh(faces,kind){
 let verts=[],ground=[],bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
 function drawFace(f,forceMat){let st=f.style||{},c=rgb(f.color),mt=forceMat!==undefined?forceMat:st.texture==='brick'?1:st.texture==='stone'?2:st.texture==='foam'?3:st.texture==='roof'?4:f.color==='#525a55'?5:0,rep=[st.cols||14,st.rows||6],v=f.v;
 let uv=[[0,0],[1,0],[1,1],[0,1]];
 if(st.roofAxis){let q=st.roofAxis==='x'?0:2,lo=Math.min(...v.map(p=>p[q])),hi=Math.max(...v.map(p=>p[q])),minY=Math.min(...v.map(p=>p[1])),maxY=Math.max(...v.map(p=>p[1]));uv=v.map(p=>[(p[q]-lo)/(hi-lo||1),(p[1]-minY)/(maxY-minY||1)])}
 for(let i=1;i<v.length-1;i++)for(let j of [0,i,i+1]){let p=v[j];for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],p[k]);bounds.max[k]=Math.max(bounds.max[k],p[k])}verts.push(...p,...f.n,...(uv[j]||[0,0]),...c,mt,...rep)}
 if(st.windows&&v.length===4){
   let n=f.n;function rect(u,t,w,h,colour,m,offset){let points=[[u,t],[u+w,t],[u+w,t+h],[u,t+h]].map(([x,y])=>add(point(v,x,y),scale(n,offset)));drawFace({v:points,n,color:colour},m)}
   for(let [u,t,w,h,typ] of st.windows){
     if(st.modern){
       // Distinct reveal, dark aluminium frame, glass and narrow mullions.
       rect(u-.009,t-.011,w+.018,h+.022,'#7b7c70',0,.006);
       rect(u-.003,t-.004,w+.006,h+.008,'#323c3d',5,.012);
       if(typ==='door'){
         rect(u+.008,t+.012,w-.016,h-.024,'#414640',0,.018);
         rect(u+w*.65,t+h*.43,w*.07,h*.21,'#b5b9b2',5,.028);
       }else{
         rect(u+.009,t+.013,w-.018,h-.026,'#41545e',6,.019);
         if(w>.25){for(let f of [1/3,2/3])rect(u+w*f-.003,t+.009,.006,h-.018,'#333d3d',5,.026)}
         else if(w>.17){rect(u+w*.5-.003,t+.009,.006,h-.018,'#333d3d',5,.026)}
         rect(u-.012,t-.017,w+.024,.016,'#90938a',0,.027);
       }
     }else{
       rect(u-.015,t-.017,w+.03,h+.034,'#d5d4c8',0,.007);
       rect(u-.004,t-.004,w+.008,h+.008,'#3b443c',5,.013);
       if(typ==='door'){rect(u+.011,t+.012,w-.022,h-.024,'#353c37',0,.019);rect(u+w*.73,t+h*.45,w*.13,h*.028,'#c2c4ba',5,.029)}
       else{rect(u+.012,t+.012,w-.024,h-.024,'#41545e',6,.020);rect(u+w/2-.007,t+.005,.014,h-.010,'#e0e2d6',0,.028);rect(u+.005,t+h*.54-.006,w-.01,.012,'#e0e2d6',0,.028);rect(u-.018,t-.032,w+.036,.026,'#b6bcb1',0,.019)}
     }
   }
 }
 }
 faces.forEach(f=>drawFace(f));
 let mid=bounds.min.map((v,i)=>(v+bounds.max[i])/2), radius=Math.max(.3,Math.hypot(...sub(bounds.max,bounds.min))/2),groundY=bounds.min[1]-.019;
 let g=radius*8, v=[[-g,groundY,-g],[-g,groundY,g],[g,groundY,g],[g,groundY,-g]],n=[0,1,0],c=rgb('#dce4d5');
 for(let j of [0,1,2,0,2,3])ground.push(...v[j],...n,0,0,...c,7,1,1)
 return {vertices:new Float32Array(verts.concat(ground)),objectCount:verts.length/14,groundCount:6,mid,radius,groundY}
}
class WebViewer{
 constructor(canvas,kind,software=false){
  this.canvas=canvas;this.kind=kind;this.gl=software?null:canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,preserveDrawingBuffer:false,powerPreference:'high-performance'});if(!software&&!this.gl)throw Error('WebGL2 not available');
  this.explosion=.78;this.mode=kind==='wall'?'cut':kind==='step'?0:1;this.texture='brick';this.color='#c9ab87';this.yaw=-.65;this.pitch=.37;this.zoom=1;this.down=false;this.queued=false;this.setup();this.upload();
  this.observer=new ResizeObserver(()=>this.requestDraw());this.observer.observe(canvas);
  canvas.addEventListener('pointerdown',e=>{this.down=true;this.lastX=e.clientX;this.lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});
  canvas.addEventListener('pointermove',e=>{if(!this.down)return;this.yaw+=(e.clientX-this.lastX)*.012;this.pitch=clamp(this.pitch+(e.clientY-this.lastY)*.009,-.04,1.30);this.lastX=e.clientX;this.lastY=e.clientY;this.requestDraw()});
  for(let ev of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(ev,()=>this.down=false);
  canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','-','=','0'].includes(e.key)){e.preventDefault();if(e.key==='ArrowLeft')this.yaw-=.18;if(e.key==='ArrowRight')this.yaw+=.18;if(e.key==='ArrowUp')this.pitch=clamp(this.pitch+.12,-.04,1.30);if(e.key==='ArrowDown')this.pitch=clamp(this.pitch-.12,-.04,1.30);if(e.key==='+'||e.key==='=')this.action('plus');if(e.key==='-')this.action('minus');if(e.key==='0')this.action('reset');this.requestDraw()}});
  this.requestDraw()
 }
 setup(){let gl=this.gl;this.program=program(gl,VS,FS);this.shadowProgram=program(gl,SHVS,SHFS);this.vao=gl.createVertexArray();this.buffer=gl.createBuffer();gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
 let offsets=[0,3,6,8,11], sizes=[3,3,2,3,3];for(let i=0;i<5;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,sizes[i],gl.FLOAT,false,56,offsets[i]*4)}
 this.shadowSize=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));this.shadowTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,this.shadowSize,this.shadowSize,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);this.fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,this.shadowTex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Depth framebuffer unavailable');gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 const uniforms=['uViewProj','uLight','uEye','uLightDir','uShadow','uGround','uScale'];this.u=Object.fromEntries(uniforms.map(k=>[k,gl.getUniformLocation(this.program,k)]));this.sLight=gl.getUniformLocation(this.shadowProgram,'uLight');gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE)
 }
 build(){return this.kind==='wall'?G.wallMesh(this.mode,this.explosion):this.kind==='step'?G.stepMesh(this.mode):G.houseMesh(this.mode,this.texture,this.color)}
 upload(){
  const gl=this.gl;this.mesh=makeMesh(this.build().faces,this.kind);gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);gl.bufferData(gl.ARRAY_BUFFER,this.mesh.vertices,gl.STATIC_DRAW);this.shadowDirty=true
 }
 update(opts){Object.assign(this,opts);this.upload();this.requestDraw()}
 action(a){if(a==='reset'){this.yaw=-.65;this.pitch=.37;this.zoom=1}else this.zoom=clamp(this.zoom*(a==='plus'?1.15:1/1.15),.68,1.62);this.requestDraw()}
 requestDraw(){if(this.queued)return;this.queued=true;requestAnimationFrame(()=>{this.queued=false;this.draw()})}
 draw(){
 let gl=this.gl,c=this.canvas,rect=c.getBoundingClientRect();if(rect.width<10||rect.height<10)return;let dpr=Math.min(2,window.devicePixelRatio||1),W=Math.round(rect.width*dpr),H=Math.round(rect.height*dpr);
 if(c.width!==W||c.height!==H){c.width=W;c.height=H}
 let {mid,radius,groundY}=this.mesh,eye=add(mid,scale([Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch)],radius*(this.kind==='house'?4.35:3.65)/this.zoom*Math.max(1,1.12/(W/H))));
 let target=add(mid,[0,radius*.04,0]),vp=matMul(perspective(.68,W/H,.05,Math.max(40,radius*25)),view(eye,target));
 let lightEye=add(mid,scale(LIGHT,radius*5)),le=radius*2.0,lmat=matMul(ortho(-le,le,-le,le,.02,radius*10),view(lightEye,mid));
 gl.bindVertexArray(this.vao);
 if(this.shadowDirty){gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo);gl.viewport(0,0,this.shadowSize,this.shadowSize);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(this.shadowProgram);gl.uniformMatrix4fv(this.sLight,false,lmat);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);gl.drawArrays(gl.TRIANGLES,0,this.mesh.objectCount);gl.disable(gl.POLYGON_OFFSET_FILL);this.shadowDirty=false;}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,W,H);gl.clearColor(.875,.90,.85,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(this.program);gl.uniformMatrix4fv(this.u.uViewProj,false,vp);gl.uniformMatrix4fv(this.u.uLight,false,lmat);gl.uniform3fv(this.u.uEye,eye);gl.uniform3fv(this.u.uLightDir,LIGHT);gl.uniform1f(this.u.uGround,groundY);gl.uniform1f(this.u.uScale,radius);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,this.shadowTex);gl.uniform1i(this.u.uShadow,0);gl.drawArrays(gl.TRIANGLES,0,this.mesh.objectCount+this.mesh.groundCount);
 }
}

// Software renderer for devices where hardware WebGL is unavailable.
// Depth buffer, orthographic directional shadow map, material shading and bevel-like relief.
function transform(m,p){let [x,y,z]=p;return [m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14],m[3]*x+m[7]*y+m[11]*z+m[15]]}
function mapped(m,x,y,z,W,H){let q=transform(m,[x,y,z]);return [(q[0]/q[3]*.5+.5)*W,(.5-q[1]/q[3]*.5)*H,q[2]/q[3]]}
function hashInt(a,b){let n=Math.imul(a,374761393)^Math.imul(b,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
const grain=new Float32Array(256*256);for(let y=0;y<256;y++)for(let x=0;x<256;x++)grain[y*256+x]=hashInt(x,y);
class SoftwareViewer extends WebViewer{
 constructor(canvas,kind){super(canvas,kind,true)}
 setup(){this.ctx=this.canvas.getContext('2d',{alpha:false});this.shadowSize=512;this.shadowDepth=new Float32Array(this.shadowSize*this.shadowSize)}
 upload(){this.mesh=makeMesh(this.build().faces,this.kind);this.shadowDirty=true}
 shadowPass(mat){
  const M=this.shadowSize,buf=this.shadowDepth,V=this.mesh.vertices;buf.fill(Infinity);
  for(let i=0;i<this.mesh.objectCount*14;i+=42){
   const a=mapped(mat,V[i],V[i+1],V[i+2],M,M),b=mapped(mat,V[i+14],V[i+15],V[i+16],M,M),c=mapped(mat,V[i+28],V[i+29],V[i+30],M,M);
   let minX=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),maxX=Math.min(M-1,Math.ceil(Math.max(a[0],b[0],c[0]))),minY=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),maxY=Math.min(M-1,Math.ceil(Math.max(a[1],b[1],c[1])));
   let det=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);if(Math.abs(det)<1e-6)continue;
   let inv=1/det,ax=(b[1]-c[1])*inv,ay=(c[0]-b[0])*inv,bx=(c[1]-a[1])*inv,by=(a[0]-c[0])*inv;
   for(let y=minY;y<=maxY;y++){
    let wa=ax*(minX+.5-c[0])+ay*(y+.5-c[1]),wb=bx*(minX+.5-c[0])+by*(y+.5-c[1]);
    for(let x=minX;x<=maxX;x++,wa+=ax,wb+=bx){let wc=1-wa-wb;if(wa<-.0001||wb<-.0001||wc<-.0001)continue;let z=a[2]*wa+b[2]*wb+c[2]*wc,j=y*M+x;if(z<buf[j])buf[j]=z}
   }
  }
  this.shadowDirty=false
 }
 draw(){
  const c=this.canvas,rect=c.getBoundingClientRect();if(rect.width<10||rect.height<10)return;
  const pixelScale=Math.min(1.35,900/rect.width,640/rect.height),W=Math.max(1,Math.round(rect.width*pixelScale)),H=Math.max(1,Math.round(rect.height*pixelScale));
  if(c.width!==W||c.height!==H||!this.depth){c.width=W;c.height=H;this.depth=new Float32Array(W*H);this.im=this.ctx.createImageData(W,H)}
  const V=this.mesh.vertices,depth=this.depth,px=this.im.data;depth.fill(Infinity);
  for(let i=0;i<px.length;i+=4){let y=Math.floor((i/4)/W),d=(1-y/H)*5;px[i]=224+d;px[i+1]=233+d;px[i+2]=220+d;px[i+3]=255}
  let {mid,radius,groundY}=this.mesh,dir=[Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),Math.cos(this.yaw)*Math.cos(this.pitch)],eye=add(mid,scale(dir,radius*5)),vm=view(eye,mid),aspect=W/H;
  let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
  for(let i=0;i<this.mesh.objectCount*14;i+=14){let p=transform(vm,[V[i],V[i+1],V[i+2]]);xmin=Math.min(xmin,p[0]);xmax=Math.max(xmax,p[0]);ymin=Math.min(ymin,p[1]);ymax=Math.max(ymax,p[1])}
  let extent=Math.max((ymax-ymin)/2/.75,(xmax-xmin)/2/.84/aspect)/this.zoom,
    cx=(xmin+xmax)/2,cy=(ymin+ymax)/2+extent*.06;
  let vp=matMul(ortho(cx-extent*aspect,cx+extent*aspect,cy-extent,cy+extent,.02,radius*25),vm);
  let lightEye=add(mid,scale(LIGHT,radius*5)),le=radius*2.0,lmat=matMul(ortho(-le,le,-le,le,.02,radius*10),view(lightEye,mid));
  if(this.shadowDirty)this.shadowPass(lmat);
  const SM=this.shadowSize,SB=this.shadowDepth;
  // Ground is rendered first, then every triangle is depth-tested. Since geometry is
  // sorted by depth per pixel, overlapping panels do not show through each other.
  const order=[];for(let i=this.mesh.objectCount*14;i<V.length;i+=42)order.push(i);for(let i=0;i<this.mesh.objectCount*14;i+=42)order.push(i);
  for(let i of order){
   let nx=V[i+3],ny=V[i+4],nz=V[i+5];if(nx*dir[0]+ny*dir[1]+nz*dir[2]<-0.025)continue;
   let a=mapped(vp,V[i],V[i+1],V[i+2],W,H),b=mapped(vp,V[i+14],V[i+15],V[i+16],W,H),cc=mapped(vp,V[i+28],V[i+29],V[i+30],W,H);
   let sa=mapped(lmat,V[i],V[i+1],V[i+2],SM,SM),sb=mapped(lmat,V[i+14],V[i+15],V[i+16],SM,SM),sc=mapped(lmat,V[i+28],V[i+29],V[i+30],SM,SM);
   let minX=Math.max(0,Math.floor(Math.min(a[0],b[0],cc[0]))),maxX=Math.min(W-1,Math.ceil(Math.max(a[0],b[0],cc[0]))),minY=Math.max(0,Math.floor(Math.min(a[1],b[1],cc[1]))),maxY=Math.min(H-1,Math.ceil(Math.max(a[1],b[1],cc[1])));
   let det=(b[1]-cc[1])*(a[0]-cc[0])+(cc[0]-b[0])*(a[1]-cc[1]);if(Math.abs(det)<1e-6||minX>maxX||minY>maxY)continue;
   let inv=1/det,ax=(b[1]-cc[1])*inv,ay=(cc[0]-b[0])*inv,bx=(cc[1]-a[1])*inv,by=(a[0]-cc[0])*inv;
   let mat=V[i+11],rx=V[i+12],ry=V[i+13],r=V[i+8]*255,g=V[i+9]*255,bl=V[i+10]*255;
   let ndl=Math.max(0,nx*LIGHT[0]+ny*LIGHT[1]+nz*LIGHT[2]),ambient=.67+.15*ny;
   let baseLight=ambient+.49*ndl;
   let ua=V[i+6],ub=V[i+20],uc=V[i+34],va=V[i+7],vb=V[i+21],vc=V[i+35];
   let wya=V[i+1],wyb=V[i+15],wyc=V[i+29],wxa=V[i],wxb=V[i+14],wxc=V[i+28],wza=V[i+2],wzb=V[i+16],wzc=V[i+30];
   for(let y=minY;y<=maxY;y++){
    let wa=ax*(minX+.5-cc[0])+ay*(y+.5-cc[1]),wb=bx*(minX+.5-cc[0])+by*(y+.5-cc[1]);
    for(let x=minX;x<=maxX;x++,wa+=ax,wb+=bx){
     let wc=1-wa-wb;if(wa<-.0001||wb<-.0001||wc<-.0001)continue;
     let z=a[2]*wa+b[2]*wb+cc[2]*wc,j=y*W+x;if(z>=depth[j])continue;depth[j]=z;
     let u=ua*wa+ub*wb+uc*wc,v=va*wa+vb*wb+vc*wc,wy=wya*wa+wyb*wb+wyc*wc;
     let sx=sa[0]*wa+sb[0]*wb+sc[0]*wc,sy=sa[1]*wa+sb[1]*wb+sc[1]*wc,sz=sa[2]*wa+sb[2]*wb+sc[2]*wc;
     let sh=1;if(sx>=3&&sy>=3&&sx<SM-3&&sy<SM-3){let ix=sx|0,iy=sy|0,bias=.0019+(1-ndl)*.0017,check=sz-bias;let total=0;for(let dy=-2;dy<=2;dy+=2)for(let dx=-2;dx<=2;dx+=2)total+=check<=SB[(iy+dy)*SM+ix+dx]?1:0;sh=total/9}
     let lum=ambient+.49*ndl*(.21+.79*sh),texture=1,rr=r,gg=g,bb=bl;
     let wx=wxa*wa+wxb*wb+wxc*wc,wz=wza*wa+wzb*wb+wzc*wc;
     let nu=((Math.floor((u+v*.11)*997)+Math.floor(wz*131))&255),nv=((Math.floor(v*887)+Math.floor(wx*147))&255),fine=grain[(nv<<8)|nu];
     let broad=grain[(((Math.floor(v*147))&255)<<8)|((Math.floor(u*169))&255)];
     if(mat===1||mat===2){
       let stx=u*rx,sty=v*ry,row=Math.floor(sty),st=stx+(row&1)*.5,bc=Math.floor(st),fu=st-bc,fv=sty-row,edge=Math.min(fu,1-fu,fv,1-fv),mortar=mat===1?.033:.023;
       let vary=.90+hashInt(bc+87,row+11)*.21;
       if(edge<mortar){rr=r*.53+103*.47;gg=g*.53+102*.47;bb=bl*.53+99*.47;texture=.87+.14*fine}
       else{texture=vary*(.94+.09*fine+.07*(broad-.5));if(edge<mortar+.026)texture*=.87+(edge-mortar)/.026*.13;if(fv>1-mortar-.04)texture*=1.08;if(fu<mortar+.03)texture*=1.05}
     }else if(mat===3){let pore=fine<.14?-.16:0;texture=.86+.20*fine+.12*(broad-.5)+pore}
     else if(mat===4){let rib=Math.pow(Math.abs(Math.sin(u*rx*Math.PI)),16);texture=.91+rib*.2+(fine-.5)*.04}
     else if(mat===5){texture=.97+(fine-.5)*.06;lum+=.16*Math.pow(Math.max(0,ndl),4)}
     else if(mat===6){let refl=.4+.6*Math.max(0,ny+dir[1]*.3),band=.5+.5*Math.sin(u*9+v*4);rr=48+refl*70+band*15;gg=70+refl*75+band*15;bb=77+refl*83+band*16;lum=1}
     else if(mat===7){let dist=Math.hypot(wx,wz)/radius,fade=clamp((dist-1.4)/4,0,1);rr=222;gg=231;bb=218;lum=1-.18*(1-sh)*(1-fade);texture=.98+.025*fine}
     else{texture=.94+.09*fine+.065*(broad-.5)}
     let ao=mat===7?1:clamp((wy-groundY)/(radius*.25)+.79,.79,1);
     let k=j*4;px[k]=clamp(rr*texture*lum*ao,0,255);px[k+1]=clamp(gg*texture*lum*ao,0,255);px[k+2]=clamp(bb*texture*lum*ao,0,255);px[k+3]=255;
    }
   }
  }
  this.ctx.putImageData(this.im,0,0);
 }
}
window.ReactionViewer=function(canvas,kind){
 try{return new WebViewer(canvas,kind)}
 catch(e){console.info('Using software 3D rendering:',e.message);
   const clone=canvas.cloneNode(true);canvas.replaceWith(clone);
   try{return new SoftwareViewer(clone,kind)}
   catch(e2){console.warn('Using simple drawing:',e2.message);const clone2=clone.cloneNode(true);clone.replaceWith(clone2);return new Previous(clone2,kind)}
 }
};
})();
