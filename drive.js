// 겨울 드라이브 컷신 — 실시간 3D 렌더링 파이프라인
//  1 표면   : 절차적 노이즈 · 노멀맵 · 러프니스맵 · 앰비언트 오클루전
//  2 빛     : 하늘 환경광(HDRI) · 부드러운 그림자 · 호수 평면 반사 · 눈 속 빛 투과(SSS)
//  3 공기   : 눈보라 입자 · 헤드라이트 볼류메트릭 광선
//  4 카메라 : 모션 블러 · 영화 색보정
const ST=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k);};
const mix=(a,b,k)=>a+(b-a)*k;
function h2(x,y){let h=Math.imul(x|0,374761393)+Math.imul(y|0,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return ((h^h>>>16)>>>0)/4294967296;}
function vn(x,y){const xi=Math.floor(x),yi=Math.floor(y),f=x-xi,g=y-yi,u=f*f*(3-2*f),v=g*g*(3-2*g);return mix(mix(h2(xi,yi),h2(xi+1,yi),u),mix(h2(xi,yi+1),h2(xi+1,yi+1),u),v);}
const fbm=(x,y,o)=>{let s=0,a=.5,n=0;for(let i=0;i<o;i++){s+=a*vn(x,y);n+=a;x=x*2.03+17;y=y*2.03+9;a*=.5;}return s/n;};
const RD=z=>16*Math.sin(z*.0105)+7*Math.sin(z*.023+1.3),RDD=z=>.168*Math.cos(z*.0105)+.161*Math.cos(z*.023+1.3);
const WY=-1.15; // 수면 높이
const shoreAt=z=>9.5+3.5*vn(z*.045,3);
function HT(d,z){const x=RD(z)+d,a=Math.abs(d);if(a<3.3)return -.05*Math.exp(-Math.pow((a-1.05)/.32,2));
 const n=fbm(x*.09,z*.09,3),bank=.62*Math.exp(-Math.pow((a-4.3)/.62,2))*(.55+n*.9);
 if(d<0){const t=a-3.3;let h=bank+ST(0,3,t)*(.15+n*.5)+ST(2,40,t)*(3+9*n)+Math.max(0,t-4)*.06;const r=1-Math.abs(vn(x*.017,z*.017)*2-1);h+=ST(40,130,t)*(18+44*r*r+6*vn(x*.07,z*.07));return h;}
 const s=shoreAt(z);let h=bank+ST(3.3,5,d)*(.1+n*.35);h=mix(h,-3.2,ST(s-2.2,s+4,d));const fs=104+16*vn(z*.012,9);if(d>fs-8){const r=1-Math.abs(vn(x*.014+7,z*.014)*2-1);h+=ST(fs-8,fs+6,d)*3.4+ST(fs,fs+90,d)*(5+17*r*r+4*vn(x*.06,z*.06));}return h;}

const SKY=`
float sh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(sh(i),sh(i+vec2(1,0)),f.x),mix(sh(i+vec2(0,1)),sh(i+vec2(1,1)),f.x),f.y);}
float sf(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*sn(p);p=p*2.03+vec2(17.,9.);a*=.5;}return s;}
vec3 skyBase(vec3 d,vec3 S){float y=max(d.y,0.);float az=max(0.,dot(normalize(d.xz+1e-4),normalize(S.xz)));
 vec3 zen=vec3(.022,.045,.150),mid=vec3(.120,.140,.330),hc=vec3(.300,.200,.330),hw=vec3(1.45,.52,.17);
 vec3 hor=mix(hc,hw,pow(az,2.6));vec3 c=mix(hor,mid,smoothstep(0.,.30,y+(1.-az)*.05));c=mix(c,zen,smoothstep(.18,.75,y));return c;}
vec3 skyColor(vec3 d,vec3 S){vec3 c=skyBase(d,S);float sd=max(0.,dot(d,S));
 vec2 q=d.xz/(max(d.y,0.)+.16);float cl=sf(q*vec2(.55,1.1)+vec2(3.,1.));cl=smoothstep(.44,.78,cl)*smoothstep(.0,.10,d.y);
 vec3 cc=mix(vec3(.10,.10,.22),vec3(1.7,.62,.30),pow(sd,2.)*.9+.10);c=mix(c,cc,cl*.72);
 float st=step(.9975,sh(floor(d.xz/(d.y+.3)*190.)))*smoothstep(.30,.7,d.y)*(1.-cl);c+=st*.7;
 c+=vec3(1.6,.62,.20)*pow(sd,22.)*.55+vec3(3.,1.5,.6)*pow(sd,240.)+vec3(30.,16.,7.)*smoothstep(.99935,.9997,sd);return c;}`;
const FSQ=`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

export function createDrive(T,o){
 const cv=o.canvas,snowAmt=o.snow??1;const rd=new T.WebGLRenderer({canvas:cv,antialias:false,powerPreference:'high-performance',preserveDrawingBuffer:!!o.keep});
 rd.outputColorSpace=T.LinearSRGBColorSpace;rd.toneMapping=T.NoToneMapping;rd.shadowMap.enabled=true;rd.shadowMap.type=T.PCFShadowMap;rd.shadowMap.autoUpdate=false;rd.autoClear=true;rd.setPixelRatio(1);
 const S=new T.Scene(),cam=new T.PerspectiveCamera(56,1,.25,700),vcam=new T.PerspectiveCamera(56,1,.25,700);cam.layers.enable(1);
 const V=(x,y,z)=>new T.Vector3(x,y,z);const sunD=V(.70,.165,.70).normalize();const junk=[];const own=x=>{junk.push(x);return x;};
 const U={uSun:{value:sunD},uT:{value:0},uTex:{value:1},uLit:{value:1},uAir:{value:1},uFilm:{value:1},uFogC:{value:.0054*(.6+snowAmt*.6)}};

 // ---------- 1. 표면: 절차적 노이즈 → 노멀맵/러프니스맵 ----------
 const N=256,per=(x,y,p)=>{const xi=Math.floor(x),yi=Math.floor(y),f=x-xi,g=y-yi,u=f*f*(3-2*f),v=g*g*(3-2*g),w=q=>((q%p)+p)%p;return mix(mix(h2(w(xi),w(yi)+p*7),h2(w(xi+1),w(yi)+p*7),u),mix(h2(w(xi),w(yi+1)+p*7),h2(w(xi+1),w(yi+1)+p*7),u),v);};
 const hf=new Float32Array(N*N);for(let y=0;y<N;y++)for(let x=0;x<N;x++){let s=0,a=.5;for(const p of [6,13,29,64,128]){s+=a*per(x/N*p,y/N*p,p);a*=.56;}hf[y*N+x]=s;}
 const nd=new Uint8Array(N*N*4),rdt=new Uint8Array(N*N*4);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const at=(a,b)=>hf[((b+N)%N)*N+(a+N)%N];const dx=(at(x+1,y)-at(x-1,y))*5.2,dy=(at(x,y+1)-at(x,y-1))*5.2,l=1/Math.hypot(dx,dy,1),i=(y*N+x)*4;nd[i]=(-dx*l*.5+.5)*255;nd[i+1]=(-dy*l*.5+.5)*255;nd[i+2]=(l*.5+.5)*255;nd[i+3]=255;const r=Math.max(0,Math.min(255,150+(at(x,y)-.55)*330));rdt[i]=rdt[i+1]=rdt[i+2]=r;rdt[i+3]=255;}
 const DT=(d)=>{const t=own(new T.DataTexture(d,N,N,T.RGBAFormat));t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;};
 const nTex=DT(nd),rTex=DT(rdt);

 // ---------- 2. 빛: 하늘 환경광(PMREM) ----------
 const skyM=own(new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{uSun:U.uSun},vertexShader:`varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}`,fragmentShader:SKY+`varying vec3 vD;uniform vec3 uSun;void main(){vec3 d=normalize(vD);vec3 c=d.y<-.02?mix(vec3(.16,.17,.27),skyBase(vec3(d.x,0.,d.z),uSun),.35):skyColor(d,uSun);gl_FragColor=vec4(c,1.);}`}));
 const skyG=own(new T.SphereGeometry(500,32,20));const sky=new T.Mesh(skyG,skyM);sky.frustumCulled=false;sky.renderOrder=-10;
 {const pm=new T.PMREMGenerator(rd),es=new T.Scene();es.add(new T.Mesh(own(new T.SphereGeometry(50,32,20)),skyM));const e=pm.fromScene(es,.02,.1,100);S.environment=e.texture;junk.push(e);pm.dispose();}S.environmentIntensity=.50;S.add(sky);
 const sun=new T.DirectionalLight(new T.Color(1,.46,.20),3.5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-46,right:46,top:34,bottom:-34,near:1,far:190});sun.shadow.bias=-.0006;sun.shadow.normalBias=.09;sun.shadow.radius=3.2;S.add(sun,sun.target);

 // 공통 셰이더 패치: 안개 + 눈 SSS + 반짝임
 const patch=(m,k={})=>{m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;'+(k.rough?'attribute float aR;varying float vR;':'')).replace('#include <project_vertex>','#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvW=(modelMatrix*wq).xyz;'+(k.rough?'vR=aR;':''));
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform vec3 uSun;uniform float uFogC,uLit,uTex,uT;'+(k.rough?'varying float vR;':'')+SKY)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(k.rough?'roughnessFactor=mix(.85,clamp(roughnessFactor*vR,.08,1.),uTex);':''))
    .replace('#include <normal_fragment_maps>',k.rough?'vec3 nrm0=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(nrm0,normal,uTex));':'#include <normal_fragment_maps>')
    .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
 #if NUM_DIR_LIGHTS > 0
 {float sw=smoothstep(.42,.75,min(diffuseColor.r,diffuseColor.b));vec3 Ld=directionalLights[0].direction,Lc=directionalLights[0].color;float nl=dot(geometryNormal,Ld);
  float wr=clamp((nl+.6)/1.6,0.,1.)-clamp(nl,0.,1.);reflectedLight.directDiffuse+=uLit*sw*Lc*wr*vec3(.085,.050,.052);
  float tr=pow(clamp(dot(geometryViewDir,-normalize(Ld+geometryNormal*.4)),0.,1.),3.);reflectedLight.directDiffuse+=uLit*sw*Lc*tr*vec3(.20,.10,.085);
  reflectedLight.indirectDiffuse+=uLit*sw*vec3(.008,.020,.052);
  float dc=length(cameraPosition-vW);if(dc<26.){vec3 g=floor(vW*34.);float r=sh(g.xz+g.y*3.1);vec3 vv=normalize(cameraPosition-vW);float gl=step(.986,r)*pow(max(0.,sin(r*900.+dot(vv,vec3(41.,63.,37.))*2.2)),18.);reflectedLight.directSpecular+=uTex*sw*gl*Lc*.38*(1.-dc/26.);}}
 #endif`)
    .replace('#include <opaque_fragment>',`#include <opaque_fragment>
 {vec3 vd=vW-cameraPosition;float ds=length(vd);vd/=ds;float f=1.-exp(-pow(ds*uFogC,1.35));f*=mix(1.,.55,clamp(vW.y/60.,0.,1.));vec3 fc=skyBase(vec3(vd.x,.03,vd.z),uSun)*.44+vec3(.02,.03,.065);gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,clamp(f,0.,1.));}`);};
  m.customProgramCacheKey=()=>'dr'+(k.rough?1:0);return own(m);};

 // ---------- 지형 ----------
 const D=[];for(let d=-150,st;d<=280;d+=st){D.push(d);const a=Math.abs(d);st=a<9?.55:a<16?1.1:a<40?3:a<110?7:13;}
 const terM=patch(new T.MeshStandardMaterial({vertexColors:true,normalMap:nTex,normalScale:new T.Vector2(.9,.9),roughnessMap:rTex,roughness:1.5}),{rough:1});
 const CL=48,RS=32,NC=o.chunks||9,W=D.length;const idx=[];for(let j=0;j<RS;j++)for(let i=0;i<W-1;i++){const a=j*W+i;idx.push(a,a+W,a+1,a+1,a+W,a+W+1);}
 // 소나무
 const merge=L=>{const P=[],Q=[],C=[];for(const [g,f] of L){const q=g.index?g.toNonIndexed():g;const p=q.attributes.position,n=q.attributes.normal;for(let i=0;i<p.count;i++){P.push(p.getX(i),p.getY(i),p.getZ(i));Q.push(n.getX(i),n.getY(i),n.getZ(i));C.push(...f(p.getX(i),p.getY(i),p.getZ(i),n.getY(i)));}}const g=own(new T.BufferGeometry());g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(Q,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));return g;};
 const pine=sd=>{const L=[];const tr=new T.CylinderGeometry(.10,.2,1.7,6);tr.translate(0,.8,0);L.push([tr,()=>[.10,.065,.05]]);const n=10;for(let k=0;k<n;k++){const r=1.72*Math.pow(1-k/n,.82)+.10,hh=1.25-k*.045,y=.85+k*.60;const g=new T.ConeGeometry(r,hh,15,2,true);const p=g.attributes.position;for(let i=0;i<p.count;i++){const px=p.getX(i),pz=p.getZ(i),py=p.getY(i),a=Math.atan2(pz,px),e=Math.hypot(px,pz)/r;const j=h2(Math.round((a+4)*2.39),k*7+Math.round(sd*9));const w=1+((j-.5)*.62+Math.sin(a*3+k*2+sd)*.08)*e;p.setXYZ(i,px*w,py-e*e*.30*(.5+j*1.2),pz*w);}g.translate(Math.sin(k*2+sd)*.06,y+hh/2,0);g.computeVertexNormals();
   L.push([g,(x,yy,z)=>{const e=Math.hypot(x,z)/r,s=h2(Math.round(x*9+sd*31),Math.round(z*9+k*17));const sn=ST(.52,.80,(1-Math.abs(e-.55)*1.1)*.45+s*.66-.05)*(.22+.50*snowAmt);const g0=.30+.85*e;return [mix(.020*g0,.64,sn),mix(.092*g0,.76,sn),mix(.074*g0,.96,sn)];}]);}return merge(L);};
 const pG=[pine(1),pine(2.6)],pM=patch(new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.DoubleSide}));
 const rockG=(()=>{const g=new T.IcosahedronGeometry(1,2),p=g.attributes.position;for(let i=0;i<p.count;i++){const k=.72+.5*vn(p.getX(i)*1.7+5,p.getZ(i)*1.7+p.getY(i)*2);p.setXYZ(i,p.getX(i)*k*1.2,p.getY(i)*k*.8,p.getZ(i)*k);}g.computeVertexNormals();return merge([[g,(x,y,z,ny)=>{const s=ST(.35,.7,ny);return [mix(.11,.85,s),mix(.11,.89,s),mix(.14,.98,s)];}]]);})();
 const box=own(new T.BoxGeometry(1,1,1));const metal=patch(new T.MeshStandardMaterial({color:0x9aa2b0,metalness:.85,roughness:.38}));const dark=patch(new T.MeshStandardMaterial({color:0x23252c,roughness:.6,metalness:.4}));const refl=own(new T.MeshBasicMaterial({color:new T.Color(2.6,.9,.15)})),lampM=own(new T.MeshBasicMaterial({color:new T.Color(9,5.6,2.4)}));
 const signTex=(()=>{const c=document.createElement('canvas');c.width=512;c.height=256;const x=c.getContext('2d');x.fillStyle='#0c6b3e';x.fillRect(0,0,512,256);x.strokeStyle='#fff';x.lineWidth=9;x.strokeRect(13,13,486,230);x.fillStyle='#fff';x.textAlign='center';x.font='700 64px Gal,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';x.fillText(o.dest||'캠핑장',256,112);x.font='700 50px Gal,"Apple SD Gothic Neo","Noto Sans KR",sans-serif';x.fillText('↑  '+(o.km||12)+' km',256,196);const t=own(new T.CanvasTexture(c));t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;})();
 const signM=patch(new T.MeshStandardMaterial({map:signTex,roughness:.5,emissive:0xffffff,emissiveMap:signTex,emissiveIntensity:.10}));
 const chunks=[];const M=new T.Matrix4(),Qt=new T.Quaternion(),UP=V(0,1,0);const TMAX=112;
 for(let c=0;c<NC;c++){const g=own(new T.BufferGeometry());const nV=(RS+1)*W;for(const [k,n] of [['position',3],['normal',3],['color',3],['uv',2],['aR',1]])g.setAttribute(k,new T.BufferAttribute(new Float32Array(nV*n),n));g.setIndex(idx);const m=new T.Mesh(g,terM);m.receiveShadow=true;m.frustumCulled=false;const tr=pG.map(q=>{const i=new T.InstancedMesh(q,pM,TMAX);i.castShadow=i.receiveShadow=true;i.frustumCulled=false;return i;});const rk=new T.InstancedMesh(rockG,pM,10);rk.castShadow=rk.receiveShadow=true;rk.frustumCulled=false;
  const rail=new T.InstancedMesh(box,metal,12*2),post=new T.InstancedMesh(box,dark,13),rf=new T.InstancedMesh(box,refl,12);for(const q of [rail,post,rf])q.frustumCulled=false;rail.castShadow=true;
  const lamp=new T.Group();{const a=new T.Mesh(box,dark);a.scale.set(.12,6,.12);a.position.y=3;a.castShadow=true;const b=new T.Mesh(box,dark);b.scale.set(1.7,.09,.09);b.position.set(.8,6,0);const h=new T.Mesh(box,lampM);h.scale.set(.5,.10,.24);h.position.set(1.5,5.93,0);lamp.add(a,b,h);}
  const sign=new T.Group();{const p=new T.Mesh(own(new T.PlaneGeometry(3.2,1.6)),signM);p.position.set(0,2.9,-.06);p.rotation.y=Math.PI;const b=new T.Mesh(box,dark);b.scale.set(3.3,1.7,.08);b.position.y=2.9;for(const s of [-1.1,1.1]){const q=new T.Mesh(box,dark);q.scale.set(.1,3,.1);q.position.set(s,1.2,.05);q.castShadow=true;sign.add(q);}sign.add(b,p);}
  S.add(m,...tr,rk,rail,post,rf,lamp,sign);chunks.push({i:null,m,tr,rk,rail,post,rf,lamp,sign,lp:V(0,0,0)});}
 const HB=new Float32Array((RS+3)*W);
 function fill(C,i){C.i=i;const z0=i*CL,dz=CL/RS,g=C.m.geometry,P=g.attributes.position.array,Nn=g.attributes.normal.array,Co=g.attributes.color.array,Uv=g.attributes.uv.array,R=g.attributes.aR.array;
  for(let j=-1;j<=RS+1;j++)for(let k=0;k<W;k++)HB[(j+1)*W+k]=HT(D[k],z0+j*dz);
  for(let j=0;j<=RS;j++){const z=z0+j*dz,rx=RD(z),rs=RDD(z);for(let k=0;k<W;k++){const v=j*W+k,q=(j+1)*W+k,h=HB[q],d=D[k],a=Math.abs(d);P[v*3]=rx+d;P[v*3+1]=h;P[v*3+2]=z;Uv[v*2]=(rx+d)*.30;Uv[v*2+1]=z*.30;
    const k0=Math.max(0,k-1),k1=Math.min(W-1,k+1);const hx=(HB[(j+1)*W+k1]-HB[(j+1)*W+k0])/(D[k1]-D[k0]),hz=(HB[(j+2)*W+k]-HB[j*W+k])/(2*dz)-hx*rs;const l=1/Math.hypot(hx,hz,1);Nn[v*3]=-hx*l;Nn[v*3+1]=l;Nn[v*3+2]=-hz*l;
    // 앰비언트 오클루전(오목한 곳) + 재질 섞기
    const cc=(HB[(j+1)*W+k0]+HB[(j+1)*W+k1]+HB[(j+2)*W+k]+HB[j*W+k])/4-h;let ao=Math.max(.45,Math.min(1.06,1-cc*(a<9?1.5:.25)));if(d<-7&&d>-70)ao*=.80;
    let r=.80,gg=.84,b=.93,ro=1;if(a<3.5){const rut=Math.exp(-Math.pow((a-1.05)/.42,2)),e=ST(3.5,2.7,a),nz=vn((rx+d)*.9,z*.35);const w=e*(.35+.65*rut)*(.62+.5*nz);r=mix(r,.085,w);gg=mix(gg,.092,w);b=mix(b,.125,w);ro=mix(1,.34,w);}
    const st=ST(.80,.60,l)*(a>12?1:.3);r=mix(r,.12,st);gg=mix(gg,.12,st);b=mix(b,.16,st);if(h<WY+.35&&d>4){const w=ST(WY+.35,WY-.3,h);r=mix(r,.10,w);gg=mix(gg,.13,w);b=mix(b,.17,w);ro=mix(ro,.45,w);}
    Co[v*3]=r*ao;Co[v*3+1]=gg*ao;Co[v*3+2]=b*ao;R[v]=ro;}}
  for(const k in g.attributes)g.attributes[k].needsUpdate=true;
  const cnt=[0,0];const put=(d,z,s)=>{const w=h2(Math.round(d*13),Math.round(z*7))<.5?0:1;if(cnt[w]>=TMAX)return;const y=HT(d,z);if(y<WY+.25&&d>4)return;Qt.setFromAxisAngle(UP,h2(Math.round(z*31),Math.round(d*5))*6.3);C.tr[w].setMatrixAt(cnt[w]++,M.compose(V(RD(z)+d,y-.12,z),Qt,V(s,s*(1+.25*h2(Math.round(d*3),Math.round(z))),s)));};
  for(let n=0;n<96;n++){const a=h2(i*97+n,11),b=h2(n,i*53+7);const d=-7.4-Math.pow(a,1.7)*66;put(d,z0+b*CL,.85+h2(n*3,i+90)*.75+Math.max(0,-d-20)*.012);}
  for(let n=0;n<11;n++){const z=z0+(n+h2(i,n*5)*.8)/11*CL;if(vn(z*.04,40)<.66)continue;put(6.1+h2(n,i*3)*1.9,z,.55+h2(i*7,n)*.5);}
  for(let n=0;n<64;n++){const z=z0+h2(n*7,i+3)*CL;put(112+Math.pow(h2(i*3+n,77),1.4)*70,z,1.3+h2(n,i)*.9);}
  C.tr.forEach((t,k)=>{t.count=cnt[k];t.instanceMatrix.needsUpdate=true;});
  for(let n=0;n<10;n++){const z=z0+h2(n*9,i+31)*CL,d=n<6?shoreAt(z)-.6+h2(n,i)*2.4:-6-h2(n,i)*9,s=.3+h2(i,n*9)*.75;Qt.setFromAxisAngle(UP,n*1.7+i);C.rk.setMatrixAt(n,M.compose(V(RD(z)+d,Math.max(HT(d,z),WY-.2),z),Qt,V(s,s,s)));}C.rk.instanceMatrix.needsUpdate=true;
  for(let n=0;n<=12;n++){const z=z0+n*4,x=RD(z)+4.75;C.post.setMatrixAt(n,M.compose(V(x+.08,.45,z),Qt.identity(),V(.14,1.3,.14)));if(n<12){const z1=z+4,x1=RD(z1)+4.75;Qt.setFromAxisAngle(UP,Math.atan2(x1-x,4));const l=Math.hypot(x1-x,4)+.05;for(let q=0;q<2;q++)C.rail.setMatrixAt(n*2+q,M.compose(V((x+x1)/2,.86-q*.2,z+2),Qt,V(.07,.13,l)));C.rf.setMatrixAt(n,M.compose(V(x-.02,1.0,z),Qt,V(.03,.09,.09)));}}
  for(const q of [C.rail,C.post,C.rf])q.instanceMatrix.needsUpdate=true;
  {const z=z0+24,x=RD(z)-4.9;C.lamp.position.set(x,HT(-4.9,z)-.2,z);C.lp.set(x+1.5,C.lamp.position.y+5.8,z);C.lamp.rotation.y=Math.atan(RDD(z));}
  C.sign.visible=((i%4)+4)%4===1;{const z=z0+6;C.sign.position.set(RD(z)-6.4,HT(-6.4,z)+.2,z);C.sign.rotation.y=Math.atan(RDD(z))-.06;}}

 // ---------- 캠핑카 ----------
 const van=new T.Group(),wheels=[];{const paint=(c,r=.32,m=.12)=>patch(new T.MeshPhysicalMaterial({color:c,roughness:r,metalness:m,clearcoat:.8,clearcoatRoughness:.25}));const cream=paint(0xf0e2c2),orange=paint(0xe05a1c),glass=patch(new T.MeshStandardMaterial({color:0x10151f,roughness:.08,metalness:.6}));
  const ex=(pts,w,mat,b=.10)=>{const s=new T.Shape();pts.forEach(([z,y],i)=>i?s.lineTo(z,y):s.moveTo(z,y));const g=own(new T.ExtrudeGeometry(s,{depth:w-b*2,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelSegments:4,steps:1}));g.translate(0,0,-(w-b*2)/2);g.rotateY(-Math.PI/2);const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;van.add(m);return m;};
  ex([[-2.2,.48],[2.15,.48],[2.3,.72],[2.22,1.05],[-2.2,1.05]],1.98,orange);ex([[-2.18,1.12],[2.16,1.12],[1.62,1.98],[1.38,2.08],[-2.1,2.08]],1.92,cream);ex([[-1.95,2.18],[1.0,2.18],[.85,2.34],[-1.9,2.34]],1.5,patch(new T.MeshStandardMaterial({color:0xf2f6ff,roughness:.85})),.09);
  const B=(sx,sy,sz,x,y,z,mat,p)=>{const m=new T.Mesh(box,mat);m.scale.set(sx,sy,sz);m.position.set(x,y,z);m.castShadow=true;(p||van).add(m);return m;};
  B(2.06,.16,.16,0,.46,2.36,metal);B(2.06,.18,.16,0,.46,-2.36,metal);
  const wt=o.windows?own(new T.CanvasTexture(o.windows)):null;if(wt){wt.colorSpace=T.SRGBColorSpace;wt.magFilter=T.NearestFilter;}
  const wm=wt?own(new T.MeshBasicMaterial({map:wt,color:new T.Color(1.5,1.35,1.15)})):own(new T.MeshBasicMaterial({color:new T.Color(1.7,1.0,.42)}));const sg=own(new T.PlaneGeometry(2.55,.58));for(const s of [1,-1]){const w=new T.Mesh(sg,wm);w.position.set(s*.975,1.60,-.62);w.rotation.y=s*Math.PI/2;van.add(w);for(const z of [-1.93,-.62,.69])B(.05,.68,.07,s*.965,1.6,z,cream);const f=new T.Mesh(own(new T.PlaneGeometry(.62,.52)),glass);f.position.set(s*.975,1.60,1.12);f.rotation.y=s*Math.PI/2;van.add(f);B(.16,.26,.10,s*1.12,1.42,1.62,dark);}
  {const w=new T.Mesh(own(new T.PlaneGeometry(1.5,.86)),glass);w.position.set(0,1.58,1.98);w.rotation.x=-.55;w.rotation.order='YXZ';van.add(w);const r=new T.Mesh(own(new T.PlaneGeometry(1.35,.50)),wm.map?own(new T.MeshBasicMaterial({color:new T.Color(1.5,.84,.34)})):wm);r.position.set(0,1.66,-2.225);r.rotation.y=Math.PI;van.add(r);}
  const rl=own(new T.MeshBasicMaterial({color:new T.Color(3.4,.10,.06)})),hl=own(new T.MeshBasicMaterial({color:new T.Color(26,20,12)})),am=own(new T.MeshBasicMaterial({color:new T.Color(4,1.5,.15)}));for(const s of [1,-1]){B(.15,.34,.06,s*.86,.80,-2.32,rl);B(.15,.10,.06,s*.86,1.02,-2.32,am);const h=new T.Mesh(own(new T.CircleGeometry(.17,20)),hl);h.position.set(s*.70,.80,2.42);van.add(h);const ring=new T.Mesh(own(new T.TorusGeometry(.19,.035,8,20)),metal);ring.position.copy(h.position);van.add(ring);}
  const tyre=patch(new T.MeshStandardMaterial({color:0x15161a,roughness:.9}));const wg=own(new T.CylinderGeometry(.40,.40,.26,20));wg.rotateZ(Math.PI/2);const cg=own(new T.CylinderGeometry(.20,.20,.28,12));cg.rotateZ(Math.PI/2);for(const x of [-.90,.90])for(const z of [-1.38,1.42]){const w=new T.Group();const a=new T.Mesh(wg,tyre);a.castShadow=true;w.add(a,new T.Mesh(cg,metal));B(.29,.07,.30,0,0,0,dark,w);w.position.set(x,.40,z);van.add(w);wheels.push(w);}
  {const sp=new T.Mesh(own(new T.CylinderGeometry(.38,.38,.2,24)),tyre);sp.rotation.x=Math.PI/2;sp.position.set(0,1.02,-2.44);van.add(sp);const cp=new T.Mesh(own(new T.CylinderGeometry(.27,.27,.22,20)),cream);cp.rotation.x=Math.PI/2;cp.position.set(0,1.02,-2.45);van.add(cp);}
  B(1.62,.05,.05,0,2.52,-1.85,dark);B(1.62,.05,.05,0,2.52,.7,dark);for(const s of [1,-1]){B(.05,.05,2.6,s*.8,2.52,-.57,dark);for(const z of [-1.8,-.57,.65])B(.04,.22,.04,s*.8,2.40,z,dark);}
  B(1.2,.30,.62,0,2.56,.22,orange);B(.55,.34,.5,-.42,2.58,-1.5,patch(new T.MeshStandardMaterial({color:0x2f7f78,roughness:.8})));
  if(o.bear){const t=own(new T.CanvasTexture(o.bear));t.colorSpace=T.SRGBColorSpace;t.magFilter=T.NearestFilter;const w=1.55,h=w*o.bear.height/o.bear.width;const m=new T.Mesh(own(new T.PlaneGeometry(w,h)),patch(new T.MeshStandardMaterial({map:t,alphaTest:.5,roughness:.9,side:T.DoubleSide,emissive:0xffffff,emissiveMap:t,emissiveIntensity:.10})));m.position.set(.1,2.40+h/2,-.72);m.castShadow=true;van.add(m);van.userData.bear=m;}
 }S.add(van);
 const spots=[-1,1].map(s=>{const l=new T.SpotLight(new T.Color(1,.78,.46),150,75,.42,.8,1.55);van.add(l,l.target);l.position.set(s*.7,.86,2.5);l.target.position.set(s*1.0,-.35,16);return l;});
 const pl=[0,1].map(()=>{const l=new T.PointLight(new T.Color(1,.62,.28),70,24,1.7);S.add(l);return l;});

 // ---------- 호수: 평면 반사 ----------
 const HF=T.HalfFloatType,mkRT=(w,h,op={})=>own(new T.WebGLRenderTarget(w,h,Object.assign({type:HF,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter},op)));
 const rtR=mkRT(8,8,{depthBuffer:true}),rtA=mkRT(8,8,{depthBuffer:true}),rtV=mkRT(8,8),rtB=mkRT(8,8),rtC=mkRT(8,8);rtA.depthTexture=own(new T.DepthTexture(8,8,T.UnsignedIntType));
 const tm=new T.Matrix4();const watM=own(new T.ShaderMaterial({uniforms:Object.assign({tR:{value:rtR.texture},tN:{value:nTex},uM:{value:tm},uSn:{value:snowAmt}},U),vertexShader:`varying vec3 vW;varying vec4 vR;uniform mat4 uM;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vR=uM*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:SKY+`varying vec3 vW;varying vec4 vR;uniform sampler2D tR,tN;uniform vec3 uSun;uniform float uT,uLit,uTex,uFogC,uSn;void main(){vec3 v=cameraPosition-vW;float ds=length(v);v/=ds;
   vec3 a=texture2D(tN,vW.xz*.045+uT*vec2(.010,.016)).xyz*2.-1.,b=texture2D(tN,vW.xz*.13-uT*vec2(.022,.011)).xyz*2.-1.;vec2 n=(a.xy*.7+b.xy*.45)*uTex;float att=1./(1.+ds*.035);
   vec3 nn=normalize(vec3(n.x*.10*att+.0,1.,n.y*.10*att));vec2 uv=vR.xy/vR.w+vec2(n.x*.020,n.y*.055)*(.35+att);vec3 r=mix(skyBase(reflect(-v,nn),uSun),texture2D(tR,uv).rgb,uLit);
   float F=.05+.95*pow(1.-max(0.,dot(v,nn)),3.6);vec3 deep=vec3(.012,.030,.055);vec3 c=mix(deep,r,clamp(F*1.02+.10,0.,1.));
   c+=vec3(9.,4.2,1.7)*pow(max(0.,dot(reflect(-v,normalize(vec3(n.x*.22,1.,n.y*.22))),uSun)),420.)*uLit;
   float ic=sf(vW.xz*.055+4.)+.25*sf(vW.xz*.4);float m=smoothstep(.62,.70,ic)*uSn;float fr=sf(vW.xz*1.6);vec3 ice=mix(vec3(.20,.27,.42),vec3(.46,.42,.50),fr)*(.75+.35*fr);ice+=vec3(1.,.5,.24)*.20*max(0.,.4+a.x*uTex);c=mix(c,mix(ice,r,.22),m*.86);
   vec3 vd=-v;float f=1.-exp(-pow(ds*uFogC,1.35));c=mix(c,skyBase(vec3(vd.x,.03,vd.z),uSun)*.44+vec3(.02,.03,.065),clamp(f,0.,1.));gl_FragColor=vec4(c,1.);}`}));
 const water=new T.Mesh(own(new T.PlaneGeometry(330,900)),watM);water.rotation.x=-Math.PI/2;water.layers.set(1);water.frustumCulled=false;S.add(water);

 // ---------- 3. 공기: 눈보라 ----------
 const PN=Math.round((o.flakes||4200)*(.25+.75*snowAmt));const fg=own(new T.InstancedBufferGeometry());fg.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));fg.setIndex([0,1,2,0,2,3]);{const a=new Float32Array(PN*4);for(let i=0;i<a.length;i++)a[i]=Math.random();fg.setAttribute('aP',new T.InstancedBufferAttribute(a,4));}fg.instanceCount=PN;
 const flU=Object.assign({uCam:{value:V(0,0,0)},uVel:{value:V(0,0,0)},uH0:{value:V(0,0,0)},uH1:{value:V(0,0,0)},uHD:{value:V(0,0,1)},uL0:{value:V(0,0,0)},uL1:{value:V(0,0,0)},uAsp:{value:1},uPx:{value:.002}},U);
 const flM=own(new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:flU,vertexShader:`attribute vec4 aP;uniform vec3 uCam,uVel,uH0,uH1,uHD,uL0,uL1;uniform float uT,uAsp,uPx,uAir;varying vec2 q;varying vec3 vC;varying float vA;
   float cone(vec3 p,vec3 o){vec3 v=p-o;float a=dot(v,uHD);if(a<0.)return 0.;float r=length(v-uHD*a);float w=.15+a*.30;return exp(-r*r/(w*w)*2.)/(1.+a*a*.010);}
   void main(){vec3 B=vec3(24.,12.,28.);vec3 wind=vec3(-5.2,-2.6-aP.w*1.6,-6.5);vec3 p=aP.xyz*B+wind*uT+vec3(sin(uT*1.7+aP.w*40.),cos(uT*1.3+aP.w*70.)*.5,sin(uT*1.1+aP.x*50.))*(.35+aP.w*.6);
   p=mod(p-uCam+B*.5,B)-B*.5+uCam;vec3 rv=wind-uVel;vec4 a=projectionMatrix*viewMatrix*vec4(p,1.),b=projectionMatrix*viewMatrix*vec4(p-rv*.0085,1.);float ds=a.w;q=position.xy;
   vec2 sa=a.xy/a.w,sb=b.w>.1?b.xy/b.w:sa;vec2 dir=(sb-sa)*vec2(uAsp,1.);float L=length(dir);dir=L>1e-5?dir/L:vec2(0.,1.);L=min(L,.26);vec2 nr=vec2(-dir.y,dir.x);float s=max(uPx*1.15,(.010+.017*aP.w)*projectionMatrix[1][1]/max(ds,.4));
   vec2 off=nr*position.x*s+dir*(position.y*(s+L*.5)+L*.5);a.xy+=off/vec2(uAsp,1.)*a.w;gl_Position=a;
   float h=cone(p,uH0)+cone(p,uH1);float l=1./(1.+dot(p-uL0,p-uL0)*.22)+1./(1.+dot(p-uL1,p-uL1)*.22);vC=vec3(.80,.86,1.15)+vec3(7.,5.,2.8)*h+vec3(4.,2.3,1.)*l;vA=uAir*smoothstep(.7,2.2,ds)*(1.-smoothstep(10.,14.,ds))*(.62+.38*aP.w)*mix(1.,s/(s+L*.12),.6);}`,
  fragmentShader:`varying vec2 q;varying vec3 vC;varying float vA;void main(){float e=(1.-smoothstep(.25,1.,abs(q.x)))*(1.-smoothstep(.55,1.,abs(q.y)));gl_FragColor=vec4(vC,vA*e);}`}));
 const fl=new T.Mesh(fg,flM);fl.frustumCulled=false;fl.layers.set(1);fl.renderOrder=5;S.add(fl);
 // 바퀴가 튀기는 눈
 const KN=150,kp=new Float32Array(KN*3),kv=[],kl=new Float32Array(KN);for(let i=0;i<KN;i++){kv.push(V(0,0,0));kl[i]=-1;kp[i*3+1]=-99;}const kg=own(new T.BufferGeometry());kg.setAttribute('position',new T.BufferAttribute(kp,3));kg.setAttribute('aL',new T.BufferAttribute(kl,1));
 const km=own(new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uS:{value:600},uAir:U.uAir},vertexShader:`attribute float aL;varying float a;uniform float uS,uAir;void main(){vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;a=clamp(aL,0.,1.)*uAir;gl_PointSize=min(90.,uS*(.13+.5*(1.-clamp(aL,0.,1.)))/max(.6,-m.z));}`,fragmentShader:`varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.62,.52,.60,a*.24*(1.-smoothstep(.1,1.,r)));}`}));const kk=new T.Points(kg,km);kk.frustumCulled=false;kk.layers.set(1);kk.renderOrder=4;S.add(kk);let kn=0;

 // ---------- 후처리 ----------
 const qs=new T.Scene(),qc=new T.OrthographicCamera(-1,1,1,-1,0,1),qm=new T.Mesh(own(new T.PlaneGeometry(2,2)));qm.frustumCulled=false;qs.add(qm);const pass=(m,rt)=>{qm.material=m;rd.setRenderTarget(rt);rd.render(qs,qc);};const SM=(u,f)=>own(new T.ShaderMaterial({uniforms:u,vertexShader:FSQ,fragmentShader:f,depthTest:false,depthWrite:false}));
 const PU=Object.assign({tC:{value:rtA.texture},tD:{value:rtA.depthTexture},tV:{value:rtV.texture},tB:{value:rtB.texture},iVP:{value:new T.Matrix4()},pVP:{value:new T.Matrix4()},iVan:{value:new T.Matrix4()},uCP:{value:V(0,0,0)},uSS:{value:new T.Vector4()},uR:{value:new T.Vector2()},uFr:{value:0},uMB:{value:1},uFade:{value:0}},flU);
 const WPOS=`uniform sampler2D tC,tD,tV,tB;uniform mat4 iVP,pVP,iVan;uniform vec3 uCP,uH0,uH1,uHD,uL0,uL1,uSun;uniform vec4 uSS;uniform vec2 uR;uniform float uFr,uT,uAir,uFilm,uTex,uMB,uFade,uAsp;varying vec2 vUv;
  vec3 wp(vec2 uv,float d){vec4 p=iVP*vec4(vec3(uv,d)*2.-1.,1.);return p.xyz/p.w;}float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;
 // 볼류메트릭 광선(레이마칭) + 저녁 햇살
 const volM=SM(PU,WPOS+`float cn(vec3 p,vec3 o){vec3 v=p-o;float a=dot(v,uHD);if(a<=0.)return 0.;float r2=dot(v,v)-a*a;float w=.10+a*.235;return exp(-r2/(w*w)*2.1)*exp(-a*.045)/(1.+a*.16);}
  float nz(vec3 p){return .62+.38*sin(p.x*1.3+uT*2.1+sin(p.z*.9+uT))*sin(p.y*2.+p.z*.7-uT*1.6);}
  void main(){float d=texture2D(tD,vUv).r;vec3 P=wp(vUv,d),r=P-uCP;float L=min(length(r),46.);r=normalize(r);float n=ign(gl_FragCoord.xy+uFr*5.588);vec3 s=vec3(0.);const int K=22;float dt=L/float(K);
   for(int i=0;i<K;i++){vec3 p=uCP+r*(float(i)+n)*dt;float g=nz(p);s+=(vec3(1.,.80,.50)*(cn(p,uH0)+cn(p,uH1))*1.25*g+vec3(1.,.60,.26)*(exp(-length(p-uL0)*.62)*step(p.y,uL0.y+.4)+exp(-length(p-uL1)*.62)*step(p.y,uL1.y+.4))*.85*g)*dt;}
   vec3 gr=vec3(0.);if(uSS.w>0.){vec2 dl=(uSS.xy-vUv)/18.;vec2 u=vUv+dl*n;float w=1.;for(int i=0;i<18;i++){float b=step(.99999,texture2D(tD,u).r);gr+=min(texture2D(tC,u).rgb,vec3(3.))*b*w;w*=.93;u+=dl;}gr*=uSS.w*.0095*exp(-length((uSS.xy-vUv)*vec2(uAsp,1.))*2.2);}
   gl_FragColor=vec4((s*.17+gr*vec3(1.,.62,.36))*uAir,1.);}`);
 const brM=SM({t:{value:rtA.texture},v:{value:rtV.texture},uD:{value:new T.Vector2()}},`uniform sampler2D t,v;uniform vec2 uD;varying vec2 vUv;void main(){vec3 s=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 c=min(texture2D(t,vUv+vec2(x,y)*uD).rgb,vec3(14.));float l=max(c.r,max(c.g,c.b));s+=c*smoothstep(1.4,4.,l);}gl_FragColor=vec4(s/9.+texture2D(v,vUv).rgb*.25,1.);}`);
 const blM=SM({t:{value:null},uD:{value:new T.Vector2()}},`uniform sampler2D t;uniform vec2 uD;varying vec2 vUv;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-7;i<=7;i++){float k=exp(-float(i*i)/22.);s+=texture2D(t,vUv+uD*float(i)*1.6).rgb*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`);
 // 4. 카메라: AO + 모션 블러 + 색보정
 const fnM=SM(PU,WPOS+`vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  float lin(vec2 u){return length(wp(u,texture2D(tD,u).r)-uCP);}
  void main(){float d=texture2D(tD,vUv).r;vec3 P=wp(vUv,d);float n=ign(gl_FragCoord.xy+uFr*5.588);
   float ao=1.;if(d<.99999&&uTex>.5){float z0=length(P-uCP),rs=clamp(.55/z0,.004,.09),oc=0.;for(int i=0;i<10;i++){float a=(float(i)+n)*2.39996,q=sqrt((float(i)+.5)/10.);vec2 u=vUv+vec2(cos(a)/uAsp,sin(a))*q*rs;float dz=z0-lin(u);oc+=smoothstep(.03,.28,dz)*(1.-smoothstep(.6,1.6,dz));}ao=1.-oc/10.*.95*(1.-smoothstep(30.,70.,z0));}
   vec2 vel=vec2(0.);vec4 lp=iVan*vec4(P,1.);bool onVan=abs(lp.x)<1.35&&lp.y>.06&&lp.y<4.3&&abs(lp.z)<2.8;if(!onVan){vec4 q=pVP*vec4(P,1.);vel=(vUv-(q.xy/q.w*.5+.5))*uMB*uFilm;float l=length(vel);if(l>.09)vel*=.09/l;}
   vec3 c=vec3(0.);float w=0.;for(int i=0;i<11;i++){float an=float(i)*2.4;vec2 u=vUv+vel*((float(i)+n)/11.-.5)+vec2(cos(an),sin(an))*sqrt(float(i)/11.)*.75/uR;if(i>0&&!onVan&&length(vel)>.002){vec4 l2=iVan*vec4(wp(u,texture2D(tD,u).r),1.);if(abs(l2.x)<1.2&&l2.y>.12&&l2.y<4.2&&abs(l2.z)<2.7)continue;}c+=min(texture2D(tC,u).rgb,vec3(24.));w+=1.;}c/=max(w,1.);
   if(uFilm>.5){vec2 e=(vUv-.5)*.0032*dot(vUv-.5,vUv-.5)*4.;c.r=mix(c.r,texture2D(tC,vUv+e).r,.5*step(length(vel),.004));c.b=mix(c.b,texture2D(tC,vUv-e).b,.5*step(length(vel),.004));}
   c*=ao;vec2 vp=1.6/uR;vec3 vl=(texture2D(tV,vUv+vp*vec2(-1.,-1.)).rgb+texture2D(tV,vUv+vp*vec2(1.,-1.)).rgb+texture2D(tV,vUv+vp*vec2(-1.,1.)).rgb+texture2D(tV,vUv+vp).rgb+texture2D(tV,vUv+vp*vec2(0.,2.4)).rgb+texture2D(tV,vUv-vp*vec2(0.,2.4)).rgb+texture2D(tV,vUv+vp*vec2(2.4,0.)).rgb+texture2D(tV,vUv-vp*vec2(2.4,0.)).rgb)/8.;c+=vl+texture2D(tB,vUv).rgb*.30;
   c*=.80;vec3 g=aces(c);if(uFilm>.5){float l=dot(g,vec3(.2126,.7152,.0722));g=mix(g,g*vec3(.86,.99,1.14)+vec3(.0,.004,.016),(1.-smoothstep(.0,.42,l))*.75);g=mix(g,g*vec3(1.09,1.0,.87),smoothstep(.35,.9,l)*.7);g=mix(vec3(l),g,1.12);vec2 q=vUv-.5;g*=1.-dot(q,q)*vec2(1.).x*.95;}else{g=clamp(c/(c+.6)*1.05,0.,1.);}
   g=pow(max(g,0.),vec3(1./2.2));if(uFilm>.5)g+=(fract(sin(dot(gl_FragCoord.xy+uFr,vec2(12.9898,78.233)))*43758.5453)-.5)*.022;gl_FragColor=vec4(g*uFade,1.);}`);

 // ---------- 카메라 샷 ----------
 const SH={rear:t=>[[mix(3.4,2.2,t),mix(1.5,2.3,t),mix(-7.4,-9.0,t)],[-.35,1.55,3],54],front:t=>[[mix(4.6,3.0,t),mix(1.0,1.3,t),mix(10.0,7.2,t)],[0,1.35,.2],46],lake:t=>[[mix(27,30,t),mix(.6,1.3,t),mix(-5,4,t)],[0,2.0,1.2],30],sky:t=>[[mix(-5.4,-4.2,t),mix(1.5,2.0,t),mix(-6.6,-7.4,t)],[.9,2.1,1.2],54],wheel:t=>[[mix(2.3,2.7,t),mix(.55,.75,t),mix(-3.6,-2.9,t)],[.75,.95,3.4],58]};
 let z=o.z0??60,sp=23,shot='rear',sT=0,sL=3,cut=true,fr=0,wQ=0,hQ=0,qual=o.quality||1,slow=0;const cP=V(0,0,0),cL=V(0,0,0),pv=V(0,0,0),VP=new T.Matrix4();let fade=0;
 function resize(){const w=cv.clientWidth||innerWidth,h=cv.clientHeight||innerHeight;const k=Math.min(o.maxDpr||1.5,devicePixelRatio||1,Math.sqrt(1.05e6/(w*h)))*qual;const a=Math.max(2,Math.round(w*k)),b=Math.max(2,Math.round(h*k));if(a===wQ&&b===hQ)return;wQ=a;hQ=b;rd.setSize(a,b,false);rtA.setSize(a,b);rtR.setSize(a>>1,b>>1);rtV.setSize(a>>1,b>>1);rtB.setSize(a>>2,b>>2);rtC.setSize(a>>2,b>>2);cam.aspect=vcam.aspect=a/b;PU.uR.value.set(a,b);flU.uAsp.value=a/b;flU.uPx.value=1/b;km.uniforms.uS.value=b*1.1;brM.uniforms.uD.value.set(1.4/a,1.4/b);}
 const toW=(q,yaw,bp)=>{const c=Math.cos(yaw),s=Math.sin(yaw);return V(bp.x+q[0]*c+q[2]*s,bp.y+q[1],bp.z-q[0]*s+q[2]*c);};
 const api={setShot(n,len){shot=n;sT=0;sL=len||3;cut=true;},set(k,v){U[{tex:'uTex',lit:'uLit',air:'uAir',film:'uFilm'}[k]].value=v?1:0;if(k==='lit'){rd.shadowMap.enabled=true;sun.castShadow=!!v;S.environmentIntensity=v?.50:.45;}if(k==='tex')terM.normalScale.setScalar(v?.9:0);},
  get quality(){return qual;},
  step(dt,time,raw){resize();fr++;if(raw>0&&!o.keep){if(raw>.030){if(++slow>25&&qual>.5){qual*=.82;slow=0;}}else slow=Math.max(0,slow-1);}
   fade=Math.min(1,fade+dt*2.2);PU.uFade.value=fade;U.uT.value=time;z+=sp*dt;const yaw=Math.atan(RDD(z)),bp=V(RD(z)-.0,0,z);const i0=Math.floor((z-34)/CL);for(let k=0;k<NC;k++){const i=i0+k,C=chunks[((i%NC)+NC)%NC];if(C.i!==i)fill(C,i);}
   van.position.set(bp.x,.03+Math.sin(time*13)*.012+Math.sin(time*7.3)*.012,z);van.rotation.set(Math.sin(time*6.1)*.006,yaw,(RDD(z+1)-RDD(z-1))*-3.2+Math.sin(time*5)*.006);for(const w of wheels)w.rotation.x+=sp*dt/.4;
   sT+=dt;const q=SH[shot](Math.min(1,sT/sL)),port=cam.aspect<.8;let off=q[0].slice();if(port){off=[off[0]*(shot==='lake'?1.25:1.1),off[1]*1.12,off[2]*(shot==='wheel'?1.12:1.28)];}cP.copy(toW(off,yaw,bp));cL.copy(toW(q[1],yaw,bp));const near=toW([0,0,0],yaw,bp);const dd=cP.x-RD(cP.z);cP.y=Math.max(cP.y,HT(dd,cP.z)+.55,WY+.6);cP.x+=Math.sin(time*2.3)*.03;cP.y+=Math.sin(time*3.1)*.025+Math.sin(time*17)*.004;
   cam.fov=q[2]*(port?1.16:1);cam.position.copy(cP);cam.up.set(0,1,0);cam.lookAt(cL);cam.updateProjectionMatrix();cam.updateMatrixWorld();
   if(cut)flU.uVel.value.set(yaw*sp,0,sp);else flU.uVel.value.copy(cP).sub(pv).divideScalar(Math.max(dt,.001));pv.copy(cP);flU.uCam.value.copy(cP);
   if(van.userData.bear){const b=van.userData.bear;b.rotation.y=Math.atan2(cP.x-bp.x,cP.z-z)-yaw;b.position.y=2.40+b.geometry.parameters.height/2+Math.abs(Math.sin(time*6.5))*.03;b.scale.x=off[2]<0?1:-1;}
   van.updateMatrixWorld();for(const [u,s] of [[flU.uH0,-.7],[flU.uH1,.7]])u.value.set(s,.84,2.45).applyMatrix4(van.matrixWorld);flU.uHD.value.set(0,-.045,1).transformDirection(van.matrixWorld);PU.iVan.value.copy(van.matrixWorld).invert();
   const near2=[...chunks].sort((a,b)=>Math.abs(a.lp.z-z-8)-Math.abs(b.lp.z-z-8));flU.uL0.value.copy(near2[0].lp);flU.uL1.value.copy(near2[1].lp);pl.forEach((l,i)=>l.position.copy(near2[i].lp).y-=.3);
   sky.position.copy(cP);const f=toW([0,0,10],yaw,bp);const sn=2*46/2048;f.x=Math.round(f.x/sn)*sn;f.z=Math.round(f.z/sn)*sn;sun.target.position.copy(f);sun.position.copy(f).addScaledVector(sunD,95);sun.target.updateMatrixWorld();
   water.position.set(RD(z)+135,WY,z+200);
   // 반사 카메라
   vcam.position.set(cP.x,2*WY-cP.y,cP.z);vcam.up.set(0,-1,0).applyQuaternion(cam.quaternion.clone().identity());{const u=V(0,1,0).applyQuaternion(cam.quaternion);vcam.up.set(u.x,-u.y,u.z);}vcam.lookAt(cL.x,2*WY-cL.y,cL.z);vcam.fov=cam.fov;vcam.updateProjectionMatrix();vcam.updateMatrixWorld();tm.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1).multiply(vcam.projectionMatrix).multiply(vcam.matrixWorldInverse);
   rd.shadowMap.needsUpdate=true;sky.position.y=2*WY-cP.y;if(U.uLit.value>.5){rd.clippingPlanes=[clip];rd.setRenderTarget(rtR);rd.render(S,vcam);rd.clippingPlanes=[];}sky.position.copy(cP);
   if(dt>0&&!cut||1){const h=V(0,0,0);for(let k=0;k<2;k++){const s=k?.9:-.9;const j=kn++%KN;h.set(s,.12,-1.6).applyMatrix4(van.matrixWorld);kp.set([h.x,h.y,h.z],j*3);kv[j].set((Math.random()-.5)*1.6+yaw*sp*.55,.8+Math.random()*1.5,sp*.55);kl[j]=1;}for(let j=0;j<KN;j++)if(kl[j]>0){kl[j]-=dt*1.25;kv[j].y-=1.4*dt;kp[j*3]+=kv[j].x*dt;kp[j*3+1]=Math.max(.05,kp[j*3+1]+kv[j].y*dt);kp[j*3+2]+=kv[j].z*dt;kv[j].multiplyScalar(1-1.2*dt);}kg.attributes.position.needsUpdate=kg.attributes.aL.needsUpdate=true;}
   rd.setRenderTarget(rtA);rd.render(S,cam);
   VP.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);PU.iVP.value.copy(VP).invert();if(cut)PU.pVP.value.copy(VP);PU.uCP.value.copy(cP);PU.uFr.value=fr%64;PU.uMB.value=Math.min(2,.0125/Math.max(.004,dt||.016))*.95;
   const ss=cP.clone().addScaledVector(sunD,400).project(cam);const vis=ss.z<1&&V(0,0,-1).applyQuaternion(cam.quaternion).dot(sunD)>0;PU.uSS.value.set(ss.x*.5+.5,ss.y*.5+.5,0,vis?ST(1.9,.9,Math.max(Math.abs(ss.x),Math.abs(ss.y))):0);
   pass(volM,rtV);pass(brM,rtB);blM.uniforms.t.value=rtB.texture;blM.uniforms.uD.value.set(1/rtB.width,0);pass(blM,rtC);blM.uniforms.t.value=rtC.texture;blM.uniforms.uD.value.set(0,1/rtB.height);pass(blM,rtB);pass(fnM,null);PU.pVP.value.copy(VP);cut=false;},
  dispose(){for(const j of junk)j.dispose&&j.dispose();for(const C of chunks)for(const q of [...C.tr,C.rk,C.rail,C.post,C.rf])q.dispose();if(sun.shadow.map)sun.shadow.map.dispose();rd.dispose();rd.forceContextLoss();}};
 const clip=new T.Plane(V(0,1,0),-WY+.02);return api;
}
