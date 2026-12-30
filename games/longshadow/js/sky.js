// Physically based sky: Rayleigh/Mie/ozone scattering, volumetric cloud panorama, image based light.
import { THREE, U, NOISE, SKYUV, pass, blit, rt, material, scene, renderer, clamp, lerp } from './core.js';

const ATM = /* glsl */`
uniform float uMie,uOz;uniform vec3 uMieCol;
const float Rg=6360.,Rt=6460.;const float PI=3.14159265;
float rs(vec3 o,vec3 d,float R){float b=dot(o,d),c=dot(o,o)-R*R,h=b*b-c;if(h<0.)return -1.;h=sqrt(h);float t=-b-h;return t>0.?t:(-b+h>0.?-b+h:-1.);}
float rout(vec3 o,vec3 d,float R){float b=dot(o,d),c=dot(o,o)-R*R;return -b+sqrt(max(b*b-c,0.));}
void med(float h,out vec3 sR,out vec3 sM,out vec3 ext){float r=exp(-h/8.),m=exp(-h/1.2);sR=vec3(5.802,13.558,33.1)*1e-3*r;sM=uMieCol*3.996e-3*uMie*m;
 ext=sR+sM+vec3(4.4e-3*uMie*m)*.6+vec3(.65,1.881,.085)*1e-3*uOz*max(0.,1.-abs(h-25.)/15.);}
vec2 tUv(float r,float mu){float H=sqrt(Rt*Rt-Rg*Rg),p=sqrt(max(r*r-Rg*Rg,0.));float d=max(-r*mu+sqrt(max(r*r*(mu*mu-1.)+Rt*Rt,0.)),0.);float a=Rt-r,b=p+H;return vec2((d-a)/(b-a),p/H);}
`;
const TR = `uniform sampler2D uTr;vec3 trans(vec3 p,vec3 s){float r=length(p),mu=dot(p,s)/r;float hz=-sqrt(max(1.-Rg*Rg/(r*r),0.));return texture(uTr,tUv(r,mu)).rgb*smoothstep(-.0055,.0055,mu-hz);}`;

export const skyU = { uCity: { value: 0 },  uMie: { value: 1 }, uOz: { value: 1 }, uMieCol: { value: new THREE.Vector3(1, 1, 1) }, uTr: { value: null }, uMs: { value: null },
  uSunDir: U.uSunDir, uE: { value: 20 }, uClouds: { value: null }, uCloudAmt: { value: 1 }, uLow: { value: 0 }, uGround: { value: new THREE.Vector3(.3, .2, .15) },
  uSunCol: U.uSunCol, uSkyLut: U.uSkyLut, uNight: { value: 0 }, uTime: U.uTime, uAurora: { value: 0 } };

const trT = rt(256, 64, { type: THREE.FloatType }), msT = rt(32, 32);
const lut = rt(256, 192), env = rt(512, 256, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), irT = rt(32, 24);
for (const t of [lut, env, irT]) t.texture.wrapS = THREE.RepeatWrapping;
const CW = Math.min(innerWidth, innerHeight) < 600 ? 2560 : 5120, CH = CW === 5120 ? 1280 : 720, cloudT = rt(CW, CH); cloudT.texture.wrapS = THREE.RepeatWrapping;
skyU.uTr.value = trT.texture; skyU.uMs.value = msT.texture; skyU.uClouds.value = cloudT.texture;
U.uSkyLut.value = lut.texture; U.uSkyEnv.value = env.texture; U.uIrr.value = irT.texture;

const pTr = pass(ATM + `void main(){float H=sqrt(Rt*Rt-Rg*Rg),p=H*vUv.y,r=sqrt(p*p+Rg*Rg);float a=Rt-r,b=p+H,d=a+vUv.x*(b-a);float mu=d==0.?1.:(H*H-p*p-d*d)/(2.*r*d);mu=clamp(mu,-1.,1.);
 vec3 o=vec3(0,r,0),v=vec3(sqrt(1.-mu*mu),mu,0),s=vec3(0),x,y,e;float dt=d/60.;for(int i=0;i<60;i++){med(max(length(o+v*(float(i)+.5)*dt)-Rg,0.),x,y,e);s+=e*dt;}gl_FragColor=vec4(exp(-s),1.);}`, skyU);
const pMs = pass(ATM + TR + `void main(){float mu=vUv.x*2.-1.;vec3 S=vec3(sqrt(1.-mu*mu),mu,0),o=vec3(0,Rg+.01+vUv.y*(Rt-Rg-.02),0);vec3 L=vec3(0),F=vec3(0);
 for(int i=0;i<64;i++){float z=1.-(float(i)+.5)/32.,a=float(i)*2.3999632,q=sqrt(1.-z*z);vec3 v=vec3(cos(a)*q,z,sin(a)*q);float g=rs(o,v,Rg);float d=g>0.?g:rout(o,v,Rt);float dt=d/20.;vec3 T=vec3(1),l=vec3(0),f=vec3(0);
  for(int j=0;j<20;j++){vec3 p=o+v*(float(j)+.5)*dt,r,m,e;med(max(length(p)-Rg,0.),r,m,e);vec3 st=exp(-e*dt),sc=r+m;vec3 k=(1.-st)/max(e,1e-6)*T;l+=k*sc*trans(p,S)/(4.*PI);f+=k*sc;T*=st;}
  if(g>0.){vec3 p=o+v*g;l+=T*trans(p,S)*max(dot(normalize(p),S),0.)*.3/PI;}L+=l/64.;F+=f/64.;}
 gl_FragColor=vec4(L/(1.-F),1.);}`, skyU);
const MARCH = ATM + TR + SKYUV + `uniform sampler2D uMs;uniform float uE;uniform vec3 uSunDir;
vec3 march(vec3 v){vec3 o=vec3(0,Rg+.25,0);float g=rs(o,v,Rg);float D=g>0.?g:rout(o,v,Rt);float c=dot(v,uSunDir);float pr=3./(16.*PI)*(1.+c*c);float G=.8;float pm=3./(8.*PI)*(1.-G*G)*(1.+c*c)/((2.+G*G)*pow(1.+G*G-2.*G*c,1.5));
 vec3 T=vec3(1),L=vec3(0);float t0=0.;for(int i=0;i<36;i++){float q=(float(i)+1.)/36.;float t1=D*q*q;float dt=t1-t0;vec3 p=o+v*(t0+dt*.5);t0=t1;vec3 r,m,e;float R=length(p);med(max(R-Rg,0.),r,m,e);vec3 st=exp(-e*dt);vec3 tr=trans(p,uSunDir);
  vec3 ms=texture(uMs,vec2(dot(p,uSunDir)/R*.5+.5,(R-Rg)/(Rt-Rg))).rgb;vec3 S=(r*pr+m*pm)*tr+(r+m)*ms;L+=T*S*(1.-st)/max(e,1e-6);T*=st;}
 return L*uE;}`;
const pLut = pass(MARCH + `void main(){vec3 d=skyDir(vUv);if(d.y<0.)d=normalize(vec3(d.x,max(-d.y*.02,.001),d.z));vec3 c=march(d);c+=vec3(.0009,.0016,.0034)*(1.-.6*max(d.y,0.));gl_FragColor=vec4(c,1.);}`, skyU);

// Clouds: ray-marched once into a panorama. r = coverage, g/b = sunlight reaching the eye for a high/low sun, a = sky-lit term
const cu = { uSunA: { value: new THREE.Vector3() }, uSunB: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector4() }, uC2: { value: new THREE.Vector4() }, uSd: { value: 0 } };
const pCloud = pass(NOISE + SKYUV + `uniform vec3 uSunA,uSunB;uniform vec4 uC,uC2;uniform float uSd;
float h13(ivec3 p){return h1(p.xy+ivec2(p.z*7919,p.z*104729));}
float n3(vec3 p){vec3 i=floor(p),f=p-i;ivec3 q=ivec3(i);f=f*f*(3.-2.*f);
 #define Z(a,b,c) h13(q+ivec3(a,b,c))
 return mix(mix(mix(Z(0,0,0),Z(1,0,0),f.x),mix(Z(0,1,0),Z(1,1,0),f.x),f.y),mix(mix(Z(0,0,1),Z(1,0,1),f.x),mix(Z(0,1,1),Z(1,1,1),f.x),f.y),f.z);}
float f3(vec3 p,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*n3(p);p=p*2.03+vec3(3.1,7.7,1.3);a*=.5;}return s;}
// uC: cover, base km, thickness km, scale ; uC2: cirrus, stretch, density, detail
float den(vec3 p,int o){float h=(p.y-uC.y)/uC.z;if(h<0.||h>1.)return 0.;vec3 q=p*vec3(1.,1.6,uC2.y)*uC.w+uSd;float cov=f3(vec3(q.x*.33,1.,q.z*.33),3);float n=f3(q,o);
 float th=1.02-uC.x*.62-.55*(cov-.45);float prof=smoothstep(0.,.12,h)*(1.-h*h*.75);return clamp((n*prof-th*.62)*uC2.z*3.,0.,1.);}
vec3 toP(vec3 d,float t){vec3 p=d*t;p.y+=t*t/(2.*6360.);return p;}
void main(){vec3 d=skyDir(vec2(vUv.x,.5+.5*vUv.y));float alpha=0.,A=0.,B=0.,K=0.;
 if(uC.x>0.&&d.y>.002){float R=6360.;float b=R*d.y;float t0=-b+sqrt(b*b+2.*R*uC.y),t1=-b+sqrt(b*b+2.*R*(uC.y+uC.z));t1=min(t1,t0+14.);
  float dt=(t1-t0)/72.;float T=1.;float ca=dot(d,uSunA),cb=dot(d,uSunB);t0+=dt*h1(ivec2(gl_FragCoord.xy));
  #define HG(c,g) ((1.-g*g)/pow(1.+g*g-2.*g*(c),1.5)*.0796)
  float pa=mix(HG(ca,-.2),HG(ca,.72),.62),pb=mix(HG(cb,-.2),HG(cb,.72),.62);
  for(int i=0;i<72;i++){float t=t0+dt*float(i);vec3 p=toP(d,t);float e=den(p,6);if(e>.002){float s=e*16.*dt;float la=0.,lb=0.;for(int j=1;j<6;j++){float q=.05*float(j*j);la+=den(p+uSunA*q,4)*q;lb+=den(p+uSunB*q,4)*q;}
    float ea=exp(-la*9.)*.75+.25*exp(-la*2.),eb=exp(-lb*9.)*.75+.25*exp(-lb*2.);float st=exp(-s),h=(p.y-uC.y)/uC.z;float k=T*(1.-st);
    A+=k*ea*pa;B+=k*eb*pb;K+=k*(.35+.65*h);T*=st;if(T<.02)break;}}
  float fade=smoothstep(.004,.05,d.y);alpha=(1.-T)*fade;A*=fade;B*=fade;K*=fade;}
 if(uC2.x>0.&&d.y>.004){float b=6360.*d.y;float t=-b+sqrt(b*b+2.*6360.*9.);vec2 p=d.xz*t*.09+uSd;p+=.5*vec2(fbm(p*.7,3),fbm(p*.7+9.,3));float n=fbm(vec2(p.x*.5+p.y*.3,p.y*2.6-p.x*.8),7)*.9+.5*fbm(p*.45+4.,4);
  float c=smoothstep(.02,.7,n+uC2.x*.45-.18)*uC2.x*smoothstep(.01,.12,d.y);float ca=max(dot(d,uSunA),0.),cb=max(dot(d,uSunB),0.);float k=c*.8*(1.-alpha);A+=k*(.09+.5*pow(ca,10.));B+=k*(.12+.5*pow(cb,10.));K+=k*.9;alpha+=k*.75;}
 gl_FragColor=vec4(alpha,A,B,K);}`, cu);

const CLOUDMIX = `uniform sampler2D uClouds,uTr;uniform float uCloudAmt,uLow;
vec3 addClouds(vec3 sky,vec3 d,vec3 amb,vec3 sunC){if(d.y<0.)return sky;vec2 u=skyUv(d);vec4 c=textureLod(uClouds,vec2(u.x,u.y*2.-1.),0.)*uCloudAmt;float l=mix(c.g,c.b,uLow);
 float hz=smoothstep(0.,.22,d.y);vec3 cc=sunC*l*1.25+amb*c.a*.9;return mix(sky*(1.-c.r*(.35+.65*hz))+cc*(.25+.75*hz)+sky*c.r*(1.-hz)*.65,sky,0.);}`;
export const cloudSun = { value: new THREE.Vector3() }; skyU.uCloudSun = cloudSun;
const pEnv = pass(SKYUV + CLOUDMIX + `uniform sampler2D uSkyLut;uniform vec3 uGround,uSunCol,uSunDir,uCloudSun;uniform float uCity;void main(){vec3 d=skyDir(vUv);vec3 s=textureLod(uSkyLut,skyUv(vec3(d.x,abs(d.y),d.z)),0.).rgb;
 vec3 up=textureLod(uSkyLut,vec2(.25,.9),0.).rgb*.6+textureLod(uSkyLut,vec2(.75,.8),0.).rgb*.4;
 vec3 c=addClouds(s,vec3(d.x,max(abs(d.y),1e-4),d.z),up*1.3,uCloudSun);if(uCity>0.){float q=smoothstep(.62,.2,d.y)*smoothstep(.1,.3,abs(d.x));c=mix(c,(up*.5+uSunCol*.035)*vec3(.62,.55,.47),q*uCity);}if(d.y<0.){vec3 g=uGround*(uSunCol*max(uSunDir.y,0.)*.3183*.8+up);c=mix(s,g,smoothstep(0.,.12,-d.y));}
 gl_FragColor=vec4(min(c,vec3(60.)),1.);}`, skyU);
const pIrr = pass(SKYUV + `uniform sampler2D uSkyEnv;void main(){vec3 n=skyDir(vUv);vec3 t=normalize(abs(n.y)<.99?cross(n,vec3(0,1,0)):vec3(1,0,0)),b=cross(n,t);vec3 s=vec3(0);for(int i=0;i<96;i++){float r=sqrt((float(i)+.5)/96.),a=float(i)*2.3999632;vec3 d=t*cos(a)*r+b*sin(a)*r+n*sqrt(1.-r*r);s+=textureLod(uSkyEnv,skyUv(d),3.).rgb;}gl_FragColor=vec4(s/96.,1.);}`, { uSkyEnv: U.uSkyEnv });

// Visible dome
const domeMat = new THREE.ShaderMaterial({ uniforms: { ...skyU, uSkyEnv: U.uSkyEnv, uClip: U.uClip }, side: THREE.BackSide, depthWrite: false, depthTest: true,
  vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*1000.,1.);gl_Position=p.xyww;gl_Position.z=p.w*.9999999;}`,
  fragmentShader: `varying vec3 vD;uniform sampler2D uSkyLut;uniform vec3 uSunDir,uSunCol,uCloudSun;uniform float uNight,uTime,uAurora;${NOISE}${SKYUV}${CLOUDMIX}
  void main(){vec3 d=normalize(vD);vec3 q=vec3(d.x,max(d.y,.0008),d.z);vec3 s=textureLod(uSkyLut,skyUv(q),0.).rgb;
   vec3 up=textureLod(uSkyLut,vec2(.25,.9),0.).rgb*.6+textureLod(uSkyLut,vec2(.75,.8),0.).rgb*.4;
   vec4 cl=d.y>0.?textureLod(uClouds,vec2(skyUv(q).x,skyUv(q).y*2.-1.),0.):vec4(0);
   if(uNight>.001&&d.y>0.){vec3 a=abs(d);vec2 p=a.y>a.x&&a.y>a.z?d.xz/d.y:(a.x>a.z?d.yz/d.x+7.:d.xy/d.z+13.);p*=150.;ivec2 i=ivec2(floor(p));float h=h1(i);if(h>.972){vec2 o=h22(i+31)*.7+.15;float r=length(p-floor(p)-o);float tw=.75+.25*sin(uTime*3.+h*900.);float m=pow((h-.972)/.028,5.);s+=uNight*(1.-cl.r)*tw*(.03+.5*m)*smoothstep(.13,.02,r)*mix(vec3(.7,.8,1.),vec3(1.,.85,.7),h1(i+9))*smoothstep(0.,.2,d.y);}
    if(uAurora>0.){vec2 c=d.xz/(d.y+.25);float b=0.;for(int k=0;k<3;k++){float fk=float(k);float x=c.x+.35*fk-1.+.35*fbm(vec2(c.y*1.3+fk*5.,uTime*.03),3)*2.;b+=exp(-abs(x)*9.)*(0.6+.5*gn(vec2(c.y*14.,uTime*.4+fk)));}s+=uNight*uAurora*max(b,0.)*mix(vec3(.05,.5,.22),vec3(.25,.12,.5),smoothstep(.25,.7,d.y))*.16*smoothstep(.04,.2,d.y);}}
   vec3 c=addClouds(s,d,up*1.3,uCloudSun);
   float mu=dot(d,uSunDir);float r=acos(clamp(mu,-1.,1.));float disc=smoothstep(.0068,.0058,r)*step(0.,d.y);float ld=1.-.55*(1.-sqrt(max(1.-sq2(r/.0068),0.)));
   c+=uSunCol*disc*ld*260.*(1.-cl.r*uCloudAmt)*smoothstep(-.001,.004,d.y);gl_FragColor=vec4(min(c,vec3(900.)),1.);}`.replace('void main(){vec3 d=normalize(vD)', 'float sq2(float x){return x*x;}void main(){vec3 d=normalize(vD)') });
export const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), domeMat); dome.frustumCulled = false; dome.renderOrder = 5; scene.add(dome);

// ---- CPU transmittance for the sun colour ----
function transCpu(mu, h0 = .25) {
  const Rg = 6360, Rt = 6460, r = Rg + h0, D = -r * mu + Math.sqrt(Math.max(r * r * (mu * mu - 1) + Rt * Rt, 0)), n = 80; const s = [0, 0, 0];
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, t0 = D * a * a, t1 = D * b * b, t = (t0 + t1) / 2, dt = t1 - t0;
    const h = Math.max(Math.sqrt(r * r + t * t + 2 * r * t * mu) - Rg, 0), R = Math.exp(-h / 8) * 1e-3, M = Math.exp(-h / 1.2) * 1e-3 * skyU.uMie.value, O = Math.max(0, 1 - Math.abs(h - 25) / 15) * 1e-3 * skyU.uOz.value, mc = skyU.uMieCol.value;
    s[0] += (5.802 * R + M * (3.996 * mc.x + 2.64) + .65 * O) * dt; s[1] += (13.558 * R + M * (3.996 * mc.y + 2.64) + 1.881 * O) * dt; s[2] += (33.1 * R + M * (3.996 * mc.z + 2.64) + .085 * O) * dt; }
  return s.map(x => Math.exp(-x));
}
const dirOf = (az, el, v = new THREE.Vector3()) => v.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
let cfg;
export function setupSky(b, seed) { skyU.uCity.value = b.city === "metro" ? .85 : b.city === "old" ? .7 : 0;
  cfg = b.sky; skyU.uMie.value = cfg.mie ?? 1; skyU.uOz.value = cfg.oz ?? 1; skyU.uMieCol.value.fromArray(cfg.mieCol ?? [1, 1, 1]); skyU.uE.value = 20;
  skyU.uGround.value.fromArray(b.ground.avg ?? [.3, .25, .2]); skyU.uAurora.value = cfg.aurora ?? 0;
  blit(pTr, trT); blit(pMs, msT);
  dirOf(cfg.az, cfg.el0 * Math.PI / 180, cu.uSunA.value); dirOf(cfg.az, 1.2 * Math.PI / 180, cu.uSunB.value);
  cu.uC.value.fromArray(cfg.cum ?? [0, 1.5, 1, .8]); cu.uC2.value.fromArray(cfg.cir ?? [.5, 1, 1, 0]); cu.uSd.value = (seed % 977) * 1.37;
}
// Bake the cloud panorama in slices so loading stays responsive
export async function bakeClouds(tick) {
  const n = 40; renderer.setRenderTarget(cloudT); 
  for (let i = 0; i < n; i++) {
    cloudT.scissorTest = true; cloudT.scissor.set(i * CW / n, 0, CW / n, CH); blit(pCloud, cloudT); await tick(i / n);
  }
  cloudT.scissorTest = false;
}
export let sunEl = 10;
export function setSun(elDeg, frame = 0) {
  sunEl = elDeg; const el = elDeg * Math.PI / 180; dirOf(cfg.az, el, U.uSunDir.value);
  const t = transCpu(Math.sin(Math.max(el, -.004))), vis = clamp((elDeg + .3) / .6), k = 20 * vis;
  { const l = .3 * t[0] + .5 * t[1] + .2 * t[2], m = .22 * clamp((9 - elDeg) / 8); U.uSunCol.value.set(lerp(t[0], l, m) * k, lerp(t[1], l, m) * k, lerp(t[2], l, m) * k); }
  // clouds sit high enough to keep catching light after the ground loses it
  const tc = transCpu(Math.sin(Math.max(el + .035, .002)), 2), kc = 20 * clamp((elDeg + 3.5) / 3.5);
  { const l = (tc[0] + tc[1] + tc[2]) / 3; cloudSun.value.set(lerp(tc[0], l, .18) * kc, lerp(tc[1], l, .18) * kc, lerp(tc[2], l, .18) * kc); }
  skyU.uLow.value = clamp((cfg.el0 - elDeg) / Math.max(cfg.el0 - 1.2, 1)); skyU.uNight.value = clamp((1 - elDeg) / 6);
  blit(pLut, lut); blit(pEnv, env); blit(pIrr, irT);
}
