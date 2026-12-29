'use strict';
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler3D; precision highp sampler2DShadow;
`;
/* Storm geometry shared by CPU (game.js: axisAt, funnelR) and GPU. Keep both in step. */
const COMMON = `
uniform vec3 uCam, uSun; uniform float uT;
uniform vec4 uFlash;      // xyz + intensity of the current lightning stroke
const float PI2=6.2831853;
float sat(float x){return clamp(x,0.,1.);}
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm2(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn2(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
vec2 axisAt(float y){float k=sat(y/200.);k*=1.-.75*sat((y-190.)/70.);return vec2(sin(y*.017+uT*.21)*13.+sin(y*.041-uT*.33)*3.,cos(y*.013+uT*.17)*9.-9.)*k;}
float funnelR(float y){float f=mix(4.6,15.,sat(y/230.));f+=34.*pow(sat((y-172.)/80.),2.4);return mix(f,9.,smoothstep(248.,275.,y));}
float above(){return smoothstep(246.,276.,uCam.y);}
vec3 skyBelow(vec3 rd){
  float el=max(rd.y,0.); vec2 a=normalize(rd.xz+1e-5); float s=dot(a,normalize(uSun.xz))*.5+.5, s2=s*s;
  vec3 hor=mix(vec3(.30,.37,.39),vec3(1.75,1.50,1.02),s2*s2*.85+s2*.15);
  vec3 up=mix(vec3(.20,.27,.31),vec3(.62,.70,.66),s2);
  vec3 c=mix(hor,up,smoothstep(.0,.26,el));
  float az=atan(a.x,a.y);
  float st=fbm2(vec2(az*3.+3.,el*34.))*.6+fbm2(vec2(az*9.,el*70.+4.))*.4;
  c*=mix(1.,.55+.9*st,smoothstep(.02,.12,el)*.8);
  float rain=smoothstep(.35,.0,s)*(.6+.4*vn2(vec2(az*26.+el*5.,1.)));   // rain curtain, far side
  c=mix(c,vec3(.17,.215,.235),rain*.75*smoothstep(-.02,.05,el));
  return c;
}
vec3 skyAbove(vec3 rd){
  float s=max(dot(rd,uSun),0.), el=rd.y;
  vec3 c=mix(vec3(1.25,.82,.47),vec3(.12,.27,.52),smoothstep(-.02,.42,el));
  c=mix(c,vec3(.05,.12,.30),smoothstep(.35,1.,el));
  c+=vec3(1.5,.85,.35)*pow(s,7.)*.55+vec3(4.,3.1,2.)*pow(s,900.)*4.;
  vec2 q=rd.xz/(abs(el)+.16); float ci=fbm2(q*vec2(.7,2.2)+vec2(uT*.004,3.)); c+=vec3(.75,.58,.45)*smoothstep(.5,.82,ci)*smoothstep(.03,.3,el)*.7;
  if(el<0.)c=mix(c,vec3(.80,.60,.47),smoothstep(0.,-.12,el));
  return c;
}
vec3 skyCol(vec3 rd){float a=above();vec3 c=vec3(0);if(a<1.)c+=skyBelow(rd)*(1.-a);if(a>0.)c+=skyAbove(rd)*a;return c;}
vec3 fogCol(vec3 rd){vec3 r=normalize(vec3(rd.x,.035,rd.z));vec3 b=skyBelow(r)*.8;float a=above();return a>0.?mix(b,skyAbove(normalize(vec3(rd.x,.05,rd.z)))*.75,a):b;}
float fogAmt(float d){return 1.-exp(-d*mix(.00042,.0006,above()));}
`;

/* fullscreen triangle */
const VS_FS = HEAD + `out vec2 vUV; void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vUV=p*.5+.5;gl_Position=vec4(p,.9999999,1.);}`;

/* 3D tiling noise volume: R perlin-ish fbm, G worley, B hi-freq worley, A hi-freq value */
const FS_NOISE = HEAD + `in vec2 vUV; out vec4 o; uniform float uZ;
vec3 h33(vec3 p){uvec3 q=uvec3(ivec3(p))*uvec3(1597334673U,3812015801U,2798796415U);q=(q.x^q.y^q.z)*uvec3(1597334673U,3812015801U,2798796415U);return vec3(q)/float(0xffffffffU);}
float gn(vec3 x,float f){x*=f;vec3 p=floor(x),w=fract(x),u=w*w*w*(w*(w*6.-15.)+10.);float r=0.;
 for(int i=0;i<8;i++){vec3 o=vec3(i&1,i>>1&1,i>>2);vec3 g=h33(mod(p+o,f))*2.-1.;vec3 k=mix(1.-u,u,o);r+=dot(g,w-o)*k.x*k.y*k.z;}return r;}
float wl(vec3 x,float f){x*=f;vec3 p=floor(x),w=fract(x);float m=9.;for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 o=vec3(i,j,k);vec3 d=o+h33(mod(p+o,f))-w;m=min(m,dot(d,d));}return 1.-min(sqrt(m),1.);}
void main(){vec3 p=vec3(vUV,uZ);
 float per=gn(p,4.)*.55+gn(p,8.)*.28+gn(p,16.)*.14+gn(p,32.)*.07; per=clamp(per*1.15+.5,0.,1.);
 float w1=wl(p,4.)*.6+wl(p,8.)*.28+wl(p,16.)*.12, w2=wl(p,10.)*.6+wl(p,20.)*.4;
 float hv=clamp(gn(p,12.)*.6+gn(p,24.)*.35+.5,0.,1.);
 o=vec4(per,w1,w2,hv);}`;

/* ---- the storm: one adaptive march through funnel, debris skirt, wall cloud and deck ---- */
const FS_VOL = HEAD + COMMON + `in vec2 vUV; out vec4 o;
uniform mat4 uIVP; uniform sampler3D uN; uniform sampler2D uDepth; uniform vec3 uFocus; uniform float uSteps, uClear; uniform vec2 uRes;
const float DB=236., DT=326.;
float gDust,gN,gT,gFd,gG=.5;
float density(vec3 p,bool fine){
  gDust=0.; gN=.5; float y=p.y; vec2 q=p.xz-axisAt(y); float r=length(q), th=atan(q.x,q.y)/PI2, d=0.;
  float fr=funnelR(y);
  // funnel: spiral striations, two layers turning at different rates
  if(r<fr*1.5+3. && y>-1.){
    vec4 n=textureLod(uN,vec3((th-uT*.115)*2.,y*.0085-(th-uT*.115)*1.,r*.012+.3),0.);
    vec4 m=fine?textureLod(uN,vec3((th-uT*.17)*2.,y*.042-(th-uT*.17)*3.,r*.02),0.):vec4(.5);
    float ro=fr*(.70+.62*n.x+.16*(m.y-.5)); float e=(ro-r)/(fr*.10+.7);
    float hf=.5; if(fine&&gT<150.){vec4 k=textureLod(uN,vec3((th-uT*.21)*5.,y*.13-(th-uT*.21)*7.,r*.05+.5),0.);hf=mix(k.y*.6+k.x*.5,.5,smoothstep(60.,150.,gT));}
    e-=(1.-sat(e*.3))*((fine?m.z:.4)*.7+hf*.7-.5);
    float low=smoothstep(-3.,16.,y); d=sat(e)*mix(.55,1.,low);
    gN=sat((n.x*.42+m.w*.42+m.y*.3+hf*.5-.62)*2.1); d*=.45+.95*gN; d*=smoothstep(386.,335.,y);
  }
  // debris skirt at the ground
  if(y<46.&&r<66.){
    float a1=th-uT*.10, a2=th-uT*.15;
    vec4 n=textureLod(uN,vec3(a1*2.,y*.013-uT*.045-a1,r*.013),0.); vec4 m=textureLod(uN,vec3(a2*5.,y*.034-uT*.10-a2*2.,r*.03),0.);
    float R=20.+50.*n.y*n.y, plume=8.+21.*smoothstep(.42,.75,n.x)*exp(-pow((r-19.)/17.,2.));
    float k=(1.-smoothstep(R*.55,R,r))*exp(-max(y,0.)/plume)*1.9; k-=(1.-sat(k*.5))*(1.-m.y*1.08)*1.15; if(fine){vec4 q=textureLod(uN,vec3(a2*9.,y*.09-uT*.2,r*.08),0.);k-=(1.-sat(k*.8))*(1.-q.y)*.5;}
    k=max(k,0.)*smoothstep(-7.,1.,y)*smoothstep(65.,24.,r)*.5; gDust=k/(k+d+1e-4); d+=k;
  }
  // cloud deck: ragged base, hollow eye
  if(y>DB-34.&&y<DT+34.){
    vec2 w=p.xz; float cr=length(w), sw=uT*.022; float ca=cos(sw),sa=sin(sw); vec2 wr=mat2(ca,sa,-sa,ca)*w;
    float spi=exp(-cr/240.);
    vec4 n=textureLod(uN,vec3(wr*.0021,y*.0034).xzy+vec3(0,spi*.2,0),0.);
    vec4 m=textureLod(uN,vec3(wr*.0082,y*.011).xzy+vec3(.3,-uT*.006,.1),0.);
    float la=atan(w.x,w.y); float band=sin(la*2.+4.6*log(cr+14.)-uT*.05+3.*n.x)*exp(-pow((cr-150.)/150.,2.)); if(fine)gG=textureLod(uN,vec3(wr*.00075,.37).xzy,0.).x;
    float base=DB+44.*(gG-.5)+22.*(n.x-.5)*1.7+15.*(m.y-.55)+20.*smoothstep(190.,560.,cr)-19.*exp(-pow((cr-46.)/52.,2.))+11.*band; float gF=gN; gN=sat((base-DB+26.)/64.);
    float top=DT-22.+44.*n.y+16.*(m.x-.5)-40.*smoothstep(500.,1500.,cr);
    float k=sat((y-base)/13.)*sat((top-y)/15.);
    k*=sat((n.x*.6+n.y*.65-.42)*3.4+sat((top-22.-y)/20.)*.6);
    float ero=(1.-sat((y-base)/30.))*.55+.2; k-=ero*(fine?.55*m.z+.45*m.y:.42)*.95; 
    // the eye: open above, thin floor below
    float hole=58.+max(y-248.,0.)*.42+22.*(m.x-.5)+26.*(n.x-.5); float inner=smoothstep(hole-9.,hole+7.,cr);
    float floorT=smoothstep(236.,225.,y); k*=mix(inner,1.,floorT*.88);
    if(fine){vec4 q=textureLod(uN,vec3(wr*.024,y*.03).xzy+vec3(0,-uT*.012,.4),0.); k-=(1.-sat(k*.9))*(1.-q.y*1.1)*1.05*smoothstep(420.,160.,gT);}
    gN=mix(gN,sat((m.y*.8+m.z*.5+n.x*.35-.62)*1.9),smoothstep(222.,250.,y)); gN=mix(gF,gN,smoothstep(fr*1.05,fr*1.3+2.,r));
    k*=smoothstep(1650.,900.,cr+500.*(n.x-.5));
    k=mix(k,smoothstep(.02,.5,k),smoothstep(236.,262.,y)); d+=max(k,0.)*.62;
  }
  // clear air around the rider so play never disappears in cloud
  if(uClear>0.&&gT<gFd+24.){float front=smoothstep(gFd+2.,gFd+5.,gT),cl=smoothstep(gFd+4.,gFd+24.,gT); d*=mix(1.,mix(mix(front,1.,.0),cl,max(smoothstep(186.,206.,y),smoothstep(44.,30.,y)*.7)),uClear);}
  return d;
}
void main(){
  vec4 pp=uIVP*vec4(vUV*2.-1.,1.,1.); vec3 rd=normalize(pp.xyz/pp.w-uCam);
  vec2 fs=vec2(textureSize(uDepth,0)); float dz=texelFetch(uDepth,ivec2((gl_FragCoord.xy)/uRes*fs+.25),0).r; vec4 wp=uIVP*vec4(vUV*2.-1.,dz*2.-1.,1.); float tm=dz>=1.?2600.:min(length(wp.xyz/wp.w-uCam),2600.);
  if(rd.y<-.0001)tm=min(tm,(uCam.y+.5)/-rd.y);
  float jit=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  gFd=length(uFocus-uCam); float t=1.+jit*2.4, T=1.; vec3 S=vec3(0); float ab=above(); vec2 sh=normalize(uSun.xz);
  float side=dot(normalize(rd.xz+1e-5),sh)*.5+.5; float fwd=pow(sat(dot(rd,uSun)),6.);
  float wt=0.,wd=0.,lit=1.; bool ent=true;
  for(float i=0.;i<uSteps;i++){
    if(t>tm||T<.012)break;
    vec3 p=uCam+rd*t; vec2 q=p.xz-axisAt(p.y); float r=length(q);
    // distance to anything that can hold cloud
    float rbf=funnelR(p.y)*1.45+3., rb=rbf; if(p.y<48.)rb=max(rb,62.*smoothstep(48.,20.,p.y)+8.);
    float df=p.y>DB+34.?(r-15.)*.8:(r-rb)*.72, ds;
    if(p.y<DB-34.)ds=rd.y>.0002?(DB-34.-p.y)/rd.y+.1:1e5; else if(p.y>DT+34.)ds=rd.y<-.0002?(DT+34.-p.y)/rd.y+.1:1e5;
    else {float cr=length(p.xz); ds=p.y>270.&&cr<34.?34.-cr:0.; if(cr>1950.)break;}
    float sk=min(df,ds);
    if(sk>1.5){ent=true;t+=min(sk,140.)*mix(.92,1.,jit);if(rd.y>0.&&p.y>DT+34.&&r>40.)break;continue;}
    float st=1.35+t*.011; if(p.y>DB-34.)st=2.2+t*.0125; else if(r>rbf)st=2.5+t*.012; 
    if(ent){ent=false;t+=jit*st;if(t>tm)break;p=uCam+rd*t;q=p.xz-axisAt(p.y);r=length(q);}
    gT=t; float d=density(p,true);
    if(d>.004){
      float du=gDust, gn=gN; 
      vec3 ld=mix(normalize(vec3(sh.x,-.18,sh.y)),normalize(uSun+vec3(0,.35,0)),smoothstep(250.,300.,p.y));
      float hs=mix(3.2,9.,sat((p.y-205.)/40.));
      {float o1=density(p+ld*hs,false), o2=T>.55&&du<.6?density(p+ld*hs*2.8,false):o1; lit=exp(-(o1*hs*.75+o2*hs*1.3)*.62);}
      vec3 L;
      // light by zone
      float hw=smoothstep(252.,322.,p.y), wall=smoothstep(196.,238.,p.y);
      vec3 n2=vec3(q.x,0,q.y)/max(r,1.); float face=dot(n2.xz,sh)*.5+.5;
      vec3 cool=mix(vec3(.12,.142,.15),vec3(.32,.34,.325),face*.7+.3*side), warm=vec3(1.45,1.22,.82);
      vec3 fun=cool*(.42+.95*gn)+warm*lit*(.10+.30*face+.8*fwd);
      float farD=smoothstep(120.,900.,length(p.xz)); 
      vec3 dk=mix(vec3(.034,.052,.062),vec3(.165,.215,.232),sat(lit*.62+.02)*(.35+.95*gn))+warm*(lit*.55+.1)*farD*pow(side,3.)*.55*smoothstep(262.,226.,p.y)+vec3(.03,.045,.046)*side;
      float onF=1.-smoothstep(rbf*.8,rbf*1.15,r);
      vec3 up=mix(vec3(.075,.10,.165),vec3(.30,.27,.33),hw)*(.55+.8*gn)+vec3(1.75,1.08,.56)*lit*lit*(.10+.80*hw)*(1.+1.3*fwd);
      float gc=smoothstep(.12,.78,gn); up=mix(up,mix(vec3(.17,.16,.25),vec3(1.32,.95,.62),sat(gc*.72+face*.42-.16+lit*.25)),onF*smoothstep(250.,285.,p.y));
      up*=mix(.35+1.35*gc,1.,max(onF,smoothstep(262.,290.,p.y)));
      dk*=mix(1.,.38+1.75*gc,smoothstep(222.,240.,p.y)*uClear); L=mix(fun,dk,wall); L=mix(L,up,smoothstep(248.,276.,p.y)*max(ab,.0)+smoothstep(268.,290.,p.y)*(1.-ab)*.35);
      vec3 dust=mix(vec3(.060,.044,.030),vec3(.215,.155,.098),face*.45+lit*.5)+warm*vec3(.8,.60,.40)*lit*lit*(.10+.55*fwd)*side; L=mix(L,dust,du);
      vec3 fl=p-uFlash.xyz; L+=vec3(.75,.88,1.25)*uFlash.w*(1.6*exp(-length(fl)/34.)+.35*exp(-length(fl)/170.));
      float a=1.-exp(-d*st*.55); a=min(a,1.);
      L=mix(L,fogCol(rd),fogAmt(t)*(p.y>150.?.5:1.));
      S+=T*a*L; wt+=T*a*t; wd+=T*a; T*=1.-a;
    }
    t+=st;
  }
  T=T<.02?0.:T; o=vec4(S,T);
}`;

const LIGHT = `
uniform vec3 uAmbU,uAmbH,uAmbD,uKey; uniform vec4 uFeet; uniform mat4 uSVP; uniform sampler2DShadow uShadow; uniform float uShOn,uHaze,uEnv;
vec3 ambient(vec3 n){vec2 s=normalize(uSun.xz);float f=n.x*s.x+n.z*s.y;vec3 h=uAmbH*(.42+.58*sat(f*.6+.4));vec3 c=mix(h,n.y>0.?uAmbU:uAmbD,n.y*n.y);return c;}
float shadow(vec3 p,vec3 n){if(uShOn<.5)return 1.;vec4 q=uSVP*vec4(p+n*.09,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c,vec3(0.)))||any(greaterThan(c,vec3(1.))))return 1.;
 float s=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=texture(uShadow,vec3(c.xy+vec2(i,j)*1.6/4096.,c.z-.0012));return s/9.;}
vec3 finish(vec3 c,vec3 p){vec3 v=p-uCam;float d=length(v);vec3 rd=v/d;float far=smoothstep(30.,95.,d); c=mix(c,fogCol(rd),fogAmt(d));
 float hz=uHaze*(1.-exp(-max(d-24.,0.)*.0135)); vec3 hc=mix(vec3(.115,.135,.14),fogCol(rd)*.42,.55); hc=mix(hc,vec3(.21,.16,.11)*(.5+.9*sat(dot(normalize(rd.xz+1e-5),normalize(uSun.xz))*.5+.5)),exp(-max(p.y,0.)*.03)*.7); c=mix(c,hc,hz); return min(c,vec3(7.));}
`;

const VS_MESH = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec3 aU;
uniform mat4 uM,uVP; out vec3 vP,vN,vC,vL,vLN; out vec2 vUV; flat out float vM;
void main(){vec4 w=uM*vec4(aP,1.);vP=w.xyz;vN=mat3(uM)*aN;vC=aC;vL=aP;vLN=aN;vUV=aU.xy;vM=aU.z;gl_Position=uVP*w;}`;

const MATERIAL = `
uniform sampler2D uAtlas; uniform vec4 uHi; uniform float uWet;
float tri(vec3 p,vec3 n){vec3 a=abs(n);return a.x>a.y&&a.x>a.z?vn2(p.yz):a.y>a.z?vn2(p.xz):vn2(p.xy);}
/* relief from a height field, using screen derivatives so it stays crisp at any size */
vec3 relief(vec3 P,vec3 N,float h){vec3 dx=dFdx(P),dy=dFdy(P),a=cross(dy,N),b=cross(N,dx);float d=dot(dx,a);vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b);return normalize(max(abs(d),1e-9)*N-g);}
vec3 shade(vec3 P,vec3 N,vec3 C,vec3 L,vec3 LN,vec2 uv,int m,float seed){
  vec3 Vv=normalize(uCam-P); if(dot(N,Vv)<0.&&(m==10||m==9||m==12))N=-N;
  float ro=.65,sp=.04,em=0.,thin=0.; vec3 c=C;
  float g=tri(L*2.1+seed,LN)*.6+tri(L*7.+seed,LN)*.4, gf=tri(L*26.+seed,LN);
  float px=length(fwidth(L))*9.; float fine=sat(1.4-px*2.);
  vec3 bump=vec3(0); float H=0., near=sat(1.5-px*1.1);
  if(m==0){c*=.82+.3*g;c*=.93+.14*gf;ro=.5;H=gf*.004+g*.01;}
  else if(m==1){float dirt=smoothstep(.5,.95,g*.75+gf*.2-L.y*.17);c=mix(c,vec3(.13,.10,.075),dirt*.55);c*=.92+.12*gf*fine;float sc=smoothstep(.93,.97,vn2(vec2(L.x*3.+L.z*2.,L.y*70.+g*9.)))*near;c=mix(c,c*1.6+.05,sc*.35);float ch=smoothstep(.80,.84,gf*.6+g*.42);c=mix(c,vec3(.20,.09,.045),ch*.8);ro=mix(mix(.13,.75,dirt),.9,ch);sp=.06;H=-ch*.006+dirt*gf*.006;}
  else if(m==2){float w=vn2(vec2(L.y*1.4+L.x*.4+seed,(L.x+L.z)*17.))*.6+vn2(vec2(L.y*4.,(L.x+L.z)*48.))*.4*fine;c*=.62+.62*w;c=mix(c,vec3(.17,.165,.15),smoothstep(.55,.95,g)*.4);float k2=vn2(vec2(L.y*2.+seed,(L.x+L.z)*90.));c*=1.-.35*smoothstep(.62,.9,k2)*near;ro=.85;H=(w*.022-smoothstep(.62,.9,k2)*.012)*near;}
  else if(m==3){vec2 q=vec2(L.z*2.2,L.x*4.2);float rw=floor(q.y);q.x+=mod(rw,2.)*.5;vec2 f=fract(q);float id=h21(vec2(floor(q.x),rw));float ed=smoothstep(.0,.16,f.y)*mix(1.,smoothstep(0.,.07,min(f.x,1.-f.x)),.7);c*=(.62+.62*id)*mix(1.,.45+.55*ed,fine);c*=.85+.3*gf;ro=.95;H=(ed*.03+id*.02+gf*.008)*near;}
  else if(m==4){float e=max(fwidth(uv.x)*.8,.006); vec2 fq=vec2(L.x*9.+L.y*5.,L.y*64.-L.x*22.+L.z*52.); float fu=vn2(fq)*.6+vn2(fq*2.3+4.)*.4; c=mix(c,vec3(.014,.012,.015),smoothstep(-e,e,uv.x+.10*(fu-.5)*near+.03*(g-.5)));c*=.80+.22*g+.20*(fu-.5)*near;c=mix(c,vec3(.30,.22,.14),smoothstep(-.35,-1.6,L.y)*.45*g);ro=.78;thin=.25;H=fu*.0035*near;}
  else if(m==5){float w=vn2(vec2(atan(L.x,L.y)*30.,L.z*5.))*.5+vn2(L.xy*22.)*.5;float st=vn2(vec2(atan(L.x,L.y)*70.+L.z*6.,L.z*14.+L.x*5.));c*=(.42+.95*w)*(.72+.56*st*near+.28*(1.-near));ro=1.;thin=.2;H=(st*.035+w*.03)*near;}
  else if(m==18){float w1=vn2(L.xy*5.+L.z*3.);c*=.86+.2*w1;c=mix(c,vec3(.10,.08,.06),smoothstep(.62,.95,g)*.35);ro=.2+.22*w1;sp=.055;H=w1*.01*near;}
  else if(m==19){vec2 a=vec2(L.x+L.z*.7,L.y+L.z*.45);float w1=vn2(a*7.),w2=vn2(a*26.+w1*4.),w3=vn2(vec2(a.x*60.,a.y*46.));float cr=smoothstep(.0,.35,abs(w2-.5)*2.);c*=(.62+.38*cr)*(.82+.34*w1)*(.88+.2*w3*near+.1*(1.-near));ro=.68+.2*w1;sp=.035;H=(cr*.0045+w3*.0012+w1*.012)*near;}
  else if(m==20){float ang=atan(L.x,L.z),r0=length(L.xz);float br=vn2(vec2(ang*4.,r0*70.)),st=vn2(vec2(ang*26.,r0*1.3)),bl=vn2(L.xz*2.3+L.y*4.);c*=.5+.22*br*near+.25*bl;c=mix(c,vec3(.13,.07,.035),smoothstep(.62,.9,st*.6+bl*.45)*.6);ro=.26+.3*bl;sp=.42;H=(br*.004+bl*.02)*near;}
  else if(m==21){float w1=vn2(L.xy*6.+L.z*5.),w2=vn2(L.xy*24.+L.z*17.),w3=vn2(L.xy*70.+L.z*50.);c*=.72+.3*w1+.2*w2;ro=.75;thin=.1;H=(w2*.009+w3*.002+w1*.014)*near;}
  else if(m==16){c*=.95+.10*g;ro=.68;thin=.12;}
  else if(m==17){float fr=1.-sat(dot(N,Vv));c=mix(c,vec3(.55,.06,.10),fr*.8);ro=.07;sp=.10;em=.12;}
  else if(m==6){ro=.06;sp=.09;c*=.35;}
  else if(m==7){c*=.75+.5*gf;c=mix(c,vec3(.12,.095,.07),g*.35);ro=.8;H=gf*.012*near;}
  else if(m==8){em=1.;ro=.3;}
  else if(m==9){vec4 t=texture(uAtlas,uv);if(t.a<.32)discard;c=t.rgb*C;ro=.7;c*=.85+.25*g;}
  else if(m==10){ro=.8;thin=.55;c*=.8+.4*h11(seed+floor(L.x*3.)+floor(L.z*3.)*7.);}
  else if(m==11){ro=.22;sp=.55;c*=.55+.3*g;}
  else if(m==12){vec2 q=vec2(L.x+L.z*.62+L.y*.15,L.y-L.z*.2); vec2 wv=sin(q*330.); float wf=sat(1.3-px*6.); float fo=vn2(vec2(q.x*7.+q.y*3.+seed,q.y*11.))*.6+vn2(q*24.)*.4; c*=.88+.18*fo+.05*wv.x*wv.y*wf;c*=1.-.18*smoothstep(.55,.9,g);ro=.92;thin=.15;H=(fo*.012+wv.x*wv.y*.0004*wf)*near;}
  else if(m==13){float f=fract(L.y*4.6);c*=mix(1.,smoothstep(0.,.14,f)*.5+.5,fine);bump.y=(f-.5)*-.16*fine;float gr=vn2(vec2((L.x+L.z)*4.,L.y*60.));c*=.90+.16*gr*near;c=mix(c,vec3(.30,.27,.22),smoothstep(.78,.86,gf*.55+g*.5)*.6*near);H=gr*.006*near;c*=.86+.2*g;c=mix(c,vec3(.24,.2,.16),smoothstep(-1.4,-2.7,L.y)*.5*g);ro=.8;}
  else if(m==14){c*=.55+.8*vn2(vec2(atan(L.x,L.z)*9.+L.z*6.,L.y*2.+L.x*2.));float bk=vn2(vec2(atan(L.y,L.z)*16.,L.x*5.));c*=mix(.95,.6+.7*bk,near);ro=1.;H=bk*.018*near;}
  else if(m==15){float f=sin((L.x+L.z*.0)*46.)*.5+.5;c*=mix(1.,.72+.36*f,fine);c=mix(c,vec3(.28,.13,.06),smoothstep(.52,.82,g)*.75);ro=.42;sp=.3;H=f*.02*near+gf*.004;}
  N=normalize(N+bump); N=relief(P,N,H); 
  if(uWet>0.){ro=mix(ro,ro*.5,uWet);c*=1.-.25*uWet;}
  vec3 K=normalize(vec3(uSun.x,max(uSun.y,.16),uSun.z)); float nl=dot(N,K), sh=shadow(P,N);
  vec3 kd=uKey*(sat(nl)*sh+thin*sat(-nl*.7+.3)*.55);
  float ao=1.; if(uFeet.w>0.){vec3 q=P-uFeet.xyz;ao=1.-uFeet.w*.62*exp(-dot(q,q)*vec3(1.6,.9,1.6).x);}
  vec3 HV=normalize(K+Vv); float a2=ro*ro;a2*=a2; float nh=sat(dot(N,HV)), D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.)+1e-5);
  float fr=sp+(max(1.-ro,sp)-sp)*pow(1.-sat(dot(N,Vv)),5.);
  vec3 R=reflect(-Vv,N); vec3 env=mix(ambient(R)*1.15,R.y>-.05?skyCol(normalize(vec3(R.x,max(R.y,.02),R.z)))*.75*uEnv:uAmbD,sat(1.-ro*1.15));
  float und=.62+.38*smoothstep(-.9,.35,N.y); vec3 col=c*(ambient(N)*ao*und+kd*1.12)*(1.-sp)+ (ro<.95?env*fr*(1.-ro*.75)*ao:vec3(0))+uKey*D*fr*sat(nl)*sh*.6;
  // sky-lit rim keeps silhouettes readable against the funnel
  float rim=pow(1.-sat(dot(N,Vv)),3.); col+=rim*uAmbH*.22*(.4+.6*sat(dot(N,normalize(vec3(uSun.x,.3,uSun.z)))));
  col+=C*em*2.6;
  vec3 fl=uFlash.xyz-P;float fd=length(fl);col+=c*vec3(.8,.92,1.25)*uFlash.w*sat(dot(N,fl/fd)*.6+.4)*2.2*exp(-fd/55.);
  col+=uHi.rgb*uHi.a*(rim*1.1+.05+.05*sat(N.y));
  return col;
}`;

const FS_MESH = HEAD + COMMON + LIGHT + MATERIAL + `
in vec3 vP,vN,vC,vL,vLN; in vec2 vUV; flat in float vM; out vec4 o; uniform float uSeed,uBurn,uDim;
void main(){vec3 c=shade(vP,normalize(vN),vC,vL,vLN,vUV,int(vM+.5),uSeed);c+=vec3(.55,.75,1.4)*uBurn*(.35+.65*step(.72,vn2(vL.xy*5.+vL.z*3.+floor(uT*24.)*7.)))*1.3;if(uDim>0.){vec3 f=fogCol(normalize(vP-uCam));float l=dot(c,vec3(.3,.55,.15));c=mix(c,mix(mix(vec3(l),c,.45)*vec3(.62,.72,.78),min(f,vec3(.42,.5,.54)),.35),uDim);}o=vec4(finish(c,vP),1.);}`;
const FS_DEPTH = HEAD + `void main(){}`;

/* instanced scenery (trees, poles, far buildings): aI0 = xyz + yaw, aI1 = scale, sway, seed */
const VS_INST = HEAD + COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec3 aU; layout(location=4) in vec4 aI0; layout(location=5) in vec4 aI1;
uniform mat4 uVP; out vec3 vP,vN,vC,vL,vLN; out vec2 vUV; flat out float vM; flat out float vS;
void main(){float c=cos(aI0.w),s=sin(aI0.w);mat3 R=mat3(c,0,-s,0,1,0,s,0,c);vec3 p=R*(aP*aI1.x);
 vec2 in2=-normalize(aI0.xz+.01); float k=aI1.y*p.y*p.y*.012; float g=.75+.35*sin(uT*2.3+aI1.z*9.)+.18*sin(uT*7.+aI1.z*31.+aP.x*2.); p.xz+=(in2*.8+vec2(-in2.y,in2.x)*.8)*k*g;
 if(aU.z>9.5&&aU.z<10.5)p+=.05*sin(uT*vec3(17.,21.,19.)+aP*13.)*aI1.y;
 vP=p+aI0.xyz;vN=R*aN;vC=aC*(.8+.4*aI1.w);vL=aP;vLN=aN;vUV=aU.xy;vM=aU.z;vS=aI1.z*17.;gl_Position=uVP*vec4(vP,1.);}`;
const FS_INST = HEAD + COMMON + LIGHT + MATERIAL + `in vec3 vP,vN,vC,vL,vLN; in vec2 vUV; flat in float vM; flat in float vS; out vec4 o;
void main(){vec3 c=shade(vP,normalize(vN),vC,vL,vLN,vUV,int(vM+.5),vS);o=vec4(finish(c,vP),1.);}`;

/* small debris caught in the wind; stateless, driven by hashes. aI0 = seeds */
const VS_BITS = HEAD + COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=4) in vec4 aI0;
uniform mat4 uVP; uniform float uMid,uAng; out vec3 vP,vN,vC,vL,vLN; out vec2 vUV; flat out float vM; flat out float vS;
mat3 rot(vec3 a,float t){float c=cos(t),s=sin(t);vec3 k=a*(1.-c);return mat3(k.x*a.x+c,k.x*a.y+s*a.z,k.x*a.z-s*a.y,k.y*a.x-s*a.z,k.y*a.y+c,k.y*a.z+s*a.x,k.z*a.x+s*a.y,k.z*a.y-s*a.x,k.z*a.z+c);}
void main(){float kind=aI0.w; float span=90.;
 float y=mod(aI0.y*span+uT*(2.+5.*aI0.x)-uMid,span)-span*.5+uMid; 
 float fr=funnelR(y), near=aI0.z*aI0.z; float ring=17.+max(y,0.)*.045; float r=mix(min(fr,ring)*.95+1.5,ring+30.,aI0.z); if(abs(r-ring-15.)<13.)r+=26.*step(.72,fract(aI0.x*17.));
 float w=(.85+.9*fract(aI0.x*7.))*15./max(r,9.); float th=aI0.x*PI2*9.+uT*w; vec2 a=axisAt(y);
 vec3 c=vec3(a.x+sin(th)*r,y,a.y+cos(th)*r); vec3 ax=normalize(vec3(fract(aI0.x*31.),fract(aI0.y*47.),fract(aI0.z*13.))-.5); mat3 R=rot(ax,uT*(2.+6.*aI0.y)+aI0.x*30.);
 vec3 s=kind<.45?vec3(.05,.035,.75)*(.7+aI0.z):kind<.7?vec3(.26,.018,.19)*(.7+.6*aI0.x):kind<.86?vec3(.2,.012,.27):vec3(.3,.025,.62)*(.6+aI0.x*.7);
 float vis=smoothstep(0.,3.,y)*smoothstep(span*.5,span*.42,abs(y-uMid)); s*=.55; vL=aP*s*5.;vLN=aN;vP=c+R*(aP*s*2.*vis);vN=R*aN; vUV=vec2(0);
 vC=kind<.45?mix(vec3(.30,.21,.13),vec3(.16,.13,.10),aI0.x):kind<.7?mix(vec3(.12,.11,.10),vec3(.22,.12,.08),aI0.x):kind<.86?vec3(.72,.69,.60):mix(vec3(.42,.44,.43),vec3(.32,.09,.06),step(.6,aI0.x)); vM=kind<.45?2.:kind<.7?0.:kind<.86?12.:0.; vS=aI0.x*40.; gl_Position=uVP*vec4(vP,1.);}`;

/* chunks from broken pieces: aI0 = pos+scale, aI1 = colour(rgb) + spin phase */
const VS_CHUNK = HEAD + COMMON + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=4) in vec4 aI0; layout(location=5) in vec4 aI1; uniform mat4 uVP; out vec3 vP,vN,vC,vL,vLN; out vec2 vUV; flat out float vM; flat out float vS;
void main(){float s=aI1.w; float k=fract(s*.917); vec3 ax=normalize(vec3(sin(floor(s)*3.1),cos(floor(s)*1.7),sin(floor(s)*5.3))+.01); float t=uT*(5.+4.*k)+s; float c=cos(t),n=sin(t);
 vec3 q=aP*vec3(1.,.22+.3*k,.45+.4*fract(s*.37))*aI0.w; vec3 r=q*c+cross(ax,q)*n+ax*dot(ax,q)*(1.-c); vec3 nn=aN*c+cross(ax,aN)*n+ax*dot(ax,aN)*(1.-c); vP=aI0.xyz+r;vN=nn;vC=aI1.rgb;vL=q*2.;vLN=aN;vUV=vec2(0);vM=2.;vS=s;gl_Position=uVP*vec4(vP,1.);}`;

const VS_GROUND = HEAD + `layout(location=0) in vec3 aP; uniform mat4 uVP; uniform vec3 uCam; out vec3 vP; void main(){vP=vec3(aP.x+uCam.x*0.,0.,aP.z);gl_Position=uVP*vec4(vP,1.);}`;
const FS_GROUND = HEAD + COMMON + LIGHT + `in vec3 vP; out vec4 o;
void main(){vec2 p=vP.xz; float d=length(vP-uCam); vec2 cell=vec2(170.,130.); vec2 q=p+vec2(63.,-20.)+3.*vec2(vn2(p*.01),vn2(p*.01+9.)); vec2 id=floor(q/cell), f=fract(q/cell); float h=h21(id+3.7);
 vec3 wheat=vec3(.36,.27,.115), green=vec3(.070,.115,.036), soil=vec3(.115,.074,.050), past=vec3(.135,.155,.055);
 vec3 c=h<.34?wheat:h<.58?green:h<.74?soil:past; bool home=length(p-vec2(0.,190.))<150.; if(home&&vP.z>70.)c=mix(wheat,past,.25);
 float dir=step(.5,fract(h*17.)); float row=dir>.5?p.x:p.y; float fw=fwidth(row)*.9; float rs=sin(row*2.4)*.5+.5; c*=mix(.86,.62+.5*rs,sat(1.-fw*1.4)); c*=.72+.55*fbm2(p*.035)+.25*(vn2(p*.7)-.5)*sat(1.-fwidth(p.x)*.8);
 vec2 e=min(f,1.-f)*cell; float edge=min(e.x,e.y); c=mix(vec3(.045,.058,.026),c,smoothstep(1.5,4.5,edge+vn2(p*.3)*2.));
 float road=min(abs(p.x+38.+2.*sin(p.y*.012)),1e3); float tr=smoothstep(3.6,2.9,road); vec3 dirt=vec3(.24,.19,.135)*(.8+.4*vn2(p*vec2(1.,.12)))*(1.-.35*smoothstep(.75,.35,abs(road-1.25))); c=mix(c,dirt,tr);
 float road2=abs(p.y-84.); c=mix(c,vec3(.085,.085,.088)*(.85+.3*vn2(p*.8)),smoothstep(4.2,3.7,road2)); c=mix(c,vec3(.42,.33,.09),smoothstep(.18,.1,road2)*step(.45,fract(p.x*.09))*.8);
 float scar=length(p-axisAt(0.)); c=mix(c,vec3(.075,.052,.036)*(.7+.6*vn2(p*.5)),smoothstep(26.,9.,scar+6.*vn2(p*.14))); c=mix(c,vec3(.08,.055,.038),.8*smoothstep(13.,6.,abs(p.x-p.y*-.25+8.*sin(p.y*.02))+5.*vn2(p*.1))*step(p.y,0.));
 vec3 L=mix(uAmbU,uAmbH,.42)*.92; float s=dot(normalize(vP.xz-uCam.xz),normalize(uSun.xz))*.5+.5; L*=.55+1.0*s*s; 
 float cs=smoothstep(.32,.7,fbm2(p*.0032+vec2(uT*.012,0.))); L*=.55+.75*cs; L*=1.-.5*exp(-scar*scar/2600.);
 vec3 fl=uFlash.xyz-vP; L+=vec3(.7,.85,1.2)*uFlash.w*exp(-length(fl)/160.)*.9;
 o=vec4(finish(c*L,vP),0.);}`;

/* wheat in the foreground of the title shot */
const VS_GRASS = HEAD + COMMON + `layout(location=0) in vec3 aP; layout(location=4) in vec4 aI0; uniform mat4 uVP; out vec3 vP,vC; out float vH;
void main(){vec3 b=vec3(aI0.x,0.,aI0.y); float yaw=aI0.z*6.28; float h=.62+.55*aI0.w; float t=aP.y; vec2 inw=-normalize(b.xz); float gust=vn2(b.xz*.09-inw*uT*1.9)*1.25+.25*sin(uT*9.+aI0.z*40.)*t; vec2 bend=(inw*.75+vec2(-inw.y,inw.x)*.35)*(.22+gust)*t*t*.75;
 vec3 p=vec3(cos(yaw)*aP.x,t*h*(1.-.2*gust*t),sin(yaw)*aP.x)+vec3(bend.x,0.,bend.y)*h; vP=b+p; vH=t; vC=mix(vec3(.15,.105,.045),vec3(.075,.085,.032),aI0.w*aI0.z); if(t>.74)vC=mix(vC,vec3(.36,.26,.11),.75); gl_Position=uVP*vec4(vP,1.);}`;
const FS_GRASS = HEAD + COMMON + LIGHT + `in vec3 vP,vC; in float vH; out vec4 o; void main(){vec3 rd=normalize(vP-uCam); float s=sat(dot(normalize(rd.xz),normalize(uSun.xz))); vec3 L=(uAmbU*.45+uAmbH*.35)*(.18+.9*vH)+vec3(1.0,.82,.5)*pow(s,3.)*vH*vH*.62; L+=vec3(.7,.85,1.2)*uFlash.w*exp(-length(uFlash.xyz-vP)/160.)*.9; o=vec4(finish(vC*L,vP),1.);}`;

/* ribbons: bolts, rope, scarf, streaks. aP pos, aN = side/uv, aC colour */
const VS_LINE = HEAD + `layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aC; layout(location=3) in vec3 aU; uniform mat4 uVP; out vec3 vP,vC; out vec2 vS; out vec4 vCl; void main(){vP=aP;vC=aC;vS=aU.xy;gl_Position=vCl=uVP*vec4(aP,1.);}`;
const FS_GLOW = HEAD + `in vec3 vP,vC; in vec2 vS; in vec4 vCl; out vec4 o; uniform sampler2D uDepth; uniform vec2 uNF; float lz(float d){return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(d*2.-1.)*(uNF.y-uNF.x));}
void main(){float a=1.-abs(vS.x);a=a*a; vec2 uv=vCl.xy/vCl.w*.5+.5; float z=lz(texture(uDepth,uv).r); a*=clamp((z-vCl.w)*.8,0.,1.); o=vec4(vC*a*vS.y,0.);}`;

/* rain/dust streaks: stateless billboards around the camera */
const VS_RAIN = HEAD + COMMON + `layout(location=0) in vec3 aP; layout(location=4) in vec4 aI0; uniform mat4 uVP; uniform vec4 uRain; uniform vec3 uFocus; uniform vec3 uCamVel; out vec3 vC; out vec2 vS;
void main(){vec3 bx=vec3(46.,34.,46.); vec2 q=uCam.xz-axisAt(uCam.y); vec3 tg=normalize(vec3(q.y,0.,-q.x)); vec3 v=mix(tg*26.+vec3(0,4.,0),tg*24.+vec3(0,-30.,0),uRain.y); v*=.75+.5*aI0.w;
 vec3 p=aI0.xyz*bx+v*uT; p=mod(p-uCam,bx)-bx*.5+uCam; vec3 rel=v-uCamVel; vec3 dir=normalize(rel); vec3 toC=normalize(uCam-p); vec3 sd=normalize(cross(dir,toC)); float L=mix(.38,1.05,uRain.y)*(.6+.8*aI0.w); float w=mix(.018,.012,uRain.y)*(.6+aI0.w); float dist=length(uCam-p); w=max(w,dist*.0011);
 p+=dir*aP.y*L+sd*aP.x*w; vS=aP.xy; float fade=smoothstep(2.5,7.,dist)*smoothstep(23.,14.,dist); vC=mix(mix(vec3(.34,.25,.16),vec3(.62,.60,.54),sat(uCam.y/90.)),vec3(.62,.72,.80),uRain.y)*fade*uRain.x; gl_Position=uVP*vec4(p,1.);}`;
const FS_RAIN = HEAD + `in vec3 vC; in vec2 vS; out vec4 o; void main(){float a=(1.-abs(vS.x))*(1.-vS.y*vS.y);o=vec4(vC*a,a*.0);}`;

/* depth-aware upsample of the storm over the crisp scene */
const FS_COMP = HEAD + COMMON + `in vec2 vUV; out vec4 o; uniform sampler2D uCol,uVol,uDepth; uniform mat4 uIVP; uniform highp sampler3D uN; uniform float uPA; uniform vec3 uAxis; uniform vec2 uVR,uNF; uniform vec3 uK; float lz(float d){return 2.*uNF.x*uNF.y/(uNF.y+uNF.x-(d*2.-1.)*(uNF.y-uNF.x));}
/* The march is soft, so carve fine structure at full resolution: find where the ray meets the
   funnel wall or the cloud deck and sample finer octaves turning with the same wind. */
float n3(vec3 p,float fr,float t){return textureLod(uN,p,log2(max(fr*80.*t*uPA,1.))).y-.5;}
vec2 carve(vec3 rd){
  vec2 r=vec2(0.,1e5); float fw=0.; float t=-1.,disc=0.,R=1.; float A=dot(rd.xz,rd.xz); float y=clamp(uCam.y-rd.y*dot(uCam.xz-axisAt(uCam.y),rd.xz)/A,0.,380.);
  for(int i=0;i<7;i++){vec2 o=uCam.xz-axisAt(y);R=funnelR(y)*.94;float B=dot(o,rd.xz),C=dot(o,o)-R*R;disc=B*B-A*C;t=(-B-sqrt(max(disc,0.)))/A;y=mix(y,clamp(uCam.y+rd.y*t,0.,380.),.7);}
  if(disc>0.&&t>0.&&y>1.&&y<372.){vec3 p=uCam+rd*t;vec2 q=p.xz-axisAt(p.y);float a=atan(q.x,q.y)/PI2,b=a-uT*.17,c=a-uT*.21;float k=R/12.; fw=smoothstep(0.,.45,disc/(A*R*R));
    float f=n3(vec3(b*5.,y*.075-b*9.,.3),.42/k,t)*1.0+n3(vec3(c*11.,y*.19-c*17.,.6),.92/k,t)*.85+n3(vec3(c*26.,y*.46-c*34.,.1),2.2/k,t)*.6;
    r=vec2(f*smoothstep(0.,.45,disc/(A*R*R))*smoothstep(1.,14.,y)*smoothstep(222.,190.,y)*step(uCam.y,226.)+(uCam.y>226.?f*smoothstep(0.,.45,disc/(A*R*R))*smoothstep(258.,276.,y):0.),t);}
  float yp=uCam.y<212.?239.:306.; float tp=(yp-uCam.y)/rd.y;
  if((uCam.y<212.||uCam.y>309.)&&tp>0.&&tp<1500.&&(tp<r.y||fw<1.)){vec3 p=uCam+rd*tp;float sw=uT*.022,ca=cos(sw),sa=sin(sw);vec2 w=mat2(ca,sa,-sa,ca)*p.xz; float g=max(abs(rd.y),.06);
    float f=n3(vec3(w*.021,.2+uT*.004).xzy,.021/g,tp)*1.; f+=(n3(vec3(w*.05,.5+uT*.006).xzy,.05/g,tp)*.8+n3(vec3(w*.12,.7).xzy,.12/g,tp)*.45)*smoothstep(-.12,.25,f); {float dw=tp<r.y?1.:1.-fw; r=vec2(r.x*(1.-dw)+dw*f*.8*exp(-tp/900.),dw>.5?tp:r.y);}}
  return r;}
/* col.a is mesh coverage. Mesh and sky each get cloud filtered from samples at their own depth, so no light leaks round silhouettes. */
void main(){ivec2 ic=ivec2(gl_FragCoord.xy); vec4 c0=texelFetch(uCol,ic,0); float dm=texelFetch(uDepth,ic,0).r, dx=dm; vec3 G=c0.rgb; vec2 fs=vec2(textureSize(uDepth,0)); float ga=c0.a;
 if(c0.a>.001&&c0.a<.999){for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 k=ic+ivec2(i,j);float q=texelFetch(uDepth,k,0).r;dm=min(dm,q);vec4 t=texelFetch(uCol,k,0);if(t.a<ga||(t.a==ga&&q>dx)){ga=t.a;G=t.rgb;}dx=max(dx,q);}}
 bool sky=dx>=1.; float z=lz(dm), zx=lz(dx); vec2 px=vUV*uVR-.5; vec2 b=floor(px); vec4 s=vec4(0),f=vec4(0); float w=0.,wf=0.;
 for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){vec2 q=b+vec2(i,j); vec2 d=q-px; float g=exp(-dot(d,d)*.36); ivec2 tc=ivec2(clamp(q,vec2(0),uVR-1.)); float dd=texelFetch(uDepth,ivec2((vec2(tc)+.5)/uVR*fs+.25),0).r; float zz=lz(dd); vec4 v=texelFetch(uVol,tc,0);
  float a=g/(1e-3+min(abs(zz-z)/max(z,1.)*14.,1.)); s+=a*v; w+=a; float k=sky?g*(dd>=1.?1.:.0002):g/(1e-3+min(max(zx-zz,0.)/max(zx,1.)*5.,1.)); f+=k*v; wf+=k;}
 s/=w; f/=wf; float a=c0.a; vec3 c; if(min(s.a,f.a)<.97){vec4 p=uIVP*vec4(vUV*2.-1.,1.,1.);vec3 rd=normalize(p.xyz/p.w-uCam);vec2 k=carve(rd);float cs=dot(rd,normalize(uAxis)); float m=clamp(1.+k.x*.85,.5,1.7); if(k.y*cs<z)s.rgb*=m; if(sky||k.y*cs<zx){f.rgb*=m; f.a=sat(f.a-k.x*.5*f.a*(1.-f.a)*4.);}}
 if(sky){vec4 p=uIVP*vec4(vUV*2.-1.,1.,1.); c=max(c0.rgb-uK*(1.-a),vec3(0))*s.a+s.rgb*a; if(a<.999)c+=(1.-a)*(min(skyCol(normalize(p.xyz/p.w-uCam)),vec3(6.))*f.a+f.rgb);}
 else if(a<.001)c=c0.rgb*f.a+f.rgb;
 else c=max(c0.rgb-G*(1.-a),vec3(0))*s.a+s.rgb*a+(1.-a)*(G*f.a+f.rgb);
 o=vec4(c,1.);}`;

const FS_DOWN = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uTh; void main(){vec3 c=vec3(0);float w=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){float g=float((2-abs(i))*(2-abs(j)));vec3 t=texture(uTex,vUV+vec2(i,j)*uPx).rgb;if(uTh>0.){float l=max(t.r,max(t.g,t.b));t*=smoothstep(uTh,uTh*2.2,l);g/=1.+l*.5;}c+=t*g;w+=g;}o=vec4(c/w,1.);}`;
const FS_UP = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uK; void main(){vec3 c=vec3(0);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)c+=texture(uTex,vUV+vec2(i,j)*uPx).rgb*float((2-abs(i))*(2-abs(j)));o=vec4(c/16.*uK,1.);}`;
const FS_FINAL = HEAD + `in vec2 vUV; out vec4 o; uniform sampler2D uTex,uBloom; uniform vec2 uRes; uniform float uT,uExp,uSpeed,uWarm,uFade;
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 film(vec3 x){x=max(x,0.);return clamp((x*(2.35*x+.05))/(x*(2.2*x+.62)+.13),0.,1.);}
void main(){vec2 c=vUV-.5; float r2=dot(c,c); vec3 col;
 if(uSpeed>.01){vec3 s=vec3(0);float w=0.;float j=h(gl_FragCoord.xy);for(int i=0;i<12;i++){float k=1.-uSpeed*.013*r2*4.*(float(i)+j)/12.;s+=texture(uTex,.5+c*k).rgb;w+=1.;}col=s/w;}else col=texture(uTex,vUV).rgb;
 if(uSpeed<.4){vec2 e=1./uRes;vec3 a=texture(uTex,vUV+vec2(e.x,0)).rgb,b=texture(uTex,vUV-vec2(e.x,0)).rgb,d=texture(uTex,vUV+vec2(0,e.y)).rgb,g=texture(uTex,vUV-vec2(0,e.y)).rgb;vec3 lo=min(col,min(min(a,b),min(d,g))),hi=max(col,max(max(a,b),max(d,g)));col=clamp(col+(col*4.-a-b-d-g)*.22*(1.-uSpeed*2.5),lo*.86,hi*1.12);}
 col+=texture(uBloom,vUV).rgb*.07; col*=uExp*(1.-r2*.8);
 col=film(col); float l=dot(col,vec3(.3,.59,.11));
 vec3 cool=vec3(.94,1.01,1.03),warm=vec3(1.03,1.,.95); col*=mix(mix(cool,warm,smoothstep(.15,.75,l)),vec3(1.03,1.,.96),uWarm); col=mix(vec3(l),col,1.16); col=mix(col,col*col*(3.-2.*col),.22);
 col=pow(col,vec3(1./2.2)); col+=(h(gl_FragCoord.xy+fract(uT)*311.)-.5)*.012; col*=1.-uFade; o=vec4(col,1.);}`;
