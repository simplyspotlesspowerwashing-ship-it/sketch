// Tileable surface library, generated on the GPU. A = tone, tone2, height, ao   B = normal.xy, roughness, sparkle
import { THREE, U, NOISE, pass, blit, renderer } from './core.js';
export const LAYERS = ['asphalt', 'sand', 'dirt', 'rock', 'strata', 'turf', 'snow', 'salt', 'lava', 'gravel', 'ice', 'mud', 'litter', 'bark'];
const N = 1024;
const SRC = `uniform int uL;uniform float uOut;
uint ph(ivec2 p,int P){p=ivec2((p.x%P+P)%P,(p.y%P+P)%P);uint x=uint(p.x)*0x9E3779B9u^(uint(p.y)*0x85EBCA6Bu+uint(P*31+uL*977));x^=x>>15;x*=0x2C1B3C6Du;x^=x>>12;x*=0x297A2D39u;x^=x>>15;return x;}
vec2 p22(ivec2 p,int P){uint x=ph(p,P);return vec2(x&0xffffu,x>>16)/65536.;}
float pg(vec2 p,int P){vec2 i=floor(p),f=p-i;ivec2 q=ivec2(i);vec2 u=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(dot(p22(q,P)*2.-1.,f),dot(p22(q+ivec2(1,0),P)*2.-1.,f-vec2(1,0)),u.x),mix(dot(p22(q+ivec2(0,1),P)*2.-1.,f-vec2(0,1)),dot(p22(q+ivec2(1,1),P)*2.-1.,f-vec2(1,1)),u.x),u.y)*1.1;}
float pf(vec2 p,int P,int o){float s=0.,a=.5;for(int i=0;i<o;i++){s+=a*pg(p*float(P),P);P*=2;a*=.5;p+=.137;}return s;}
float pr(vec2 p,int P,int o){float s=0.,a=.5;for(int i=0;i<o;i++){float n=1.-abs(pg(p*float(P),P))*1.7;s+=a*n*n;P*=2;a*=.5;p+=.137;}return s;}
vec2 pvd;vec4 pv(vec2 p,int P){p*=float(P);ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i);float a=9.,b=9.;vec2 id=vec2(0),ra=vec2(0),rb=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 g=ivec2(x,y);vec2 h=p22(i+g,P);vec2 r=vec2(g)+h-f;float d=dot(r,r);if(d<a){b=a;rb=ra;a=d;ra=r;id=h;}else if(d<b){b=d;rb=r;}}pvd=ra;float e=dot(.5*(ra+rb),normalize(rb-ra+1e-5));return vec4(sqrt(a),e,fract(id.x*7.3+id.y*3.1),id.x);}
float stones(vec2 u,int P,float sz,out float id){vec2 q=u+vec2(pf(u,P/3,3),pf(u+.5,P/3,3))*.7/float(P);vec4 v=pv(q,P);id=v.z;float w=fract(v.w*11.3+v.z*3.7);float r=sz*(.12+.88*w*w*w)*step(.3,w)*(1.+.5*pg(q*float(P)*2.,P*2));if(r<.05){id=.5;return 0.;}float d=max(v.x,max(abs(v.x)*.6,0.))/r;return min(sqrt(max(0.,1.-d*d))*1.5,.8+.2*(1.-d))*r*step(d,1.);}
float sq_(float x){return x*x;}float gh;vec2 gt;float gr;float gs;
float H(vec2 u){float h=0.,id=.5,a=.5,b_=.5;gt=vec2(.5);gr=.9;gs=0.;
 if(uL==0){float s1=stones(u,110,.62,id);float s2=stones(u+.37,190,.6,a);h=max(s1*.9,s2*.6)+.12*pf(u,8,4);gt=vec2(.35+.5*id*step(.05,s1)+.2*pf(u,4,5),.5+pf(u,3,4));gr=.82-.2*step(.3,s1);h*=.55;}
 else if(uL==1){vec2 w=u+.045*vec2(pf(u,3,3),pf(u+.3,3,3));float ph=w.y*26.+2.2*pg(w*4.,4);float r=fract(ph);r=r<.68?smoothstep(0.,1.,r/.68):smoothstep(0.,1.,(1.-r)/.32);float m=smoothstep(-.25,.3,pf(u,3,3)+.12);h=r*.5*m+.05*pf(u,64,3)+.25*pf(u,3,3);gt=vec2(.5+.7*pf(u,5,5)+.12*pg(u*300.,300),.45+.3*r*m);gr=.92;gs=step(.985,p22(ivec2(u*512.),512).x);}
 else if(uL==2){float s=stones(u,34,.5,id);float s2=stones(u+.21,80,.55,a);float g=pf(u,4,7);float k=step(.62,id);h=.55*g+s*k*.9+s2*step(.45,a)*.35;gt=vec2(.5+g*.8+(k*step(.02,s)*(id-.75)),.4+.5*id*k+pf(u,9,4)*.4);gr=.95;}
 else if(uL==3){float r=pr(u,3,7);vec4 v=pv(u*vec2(1.,2.)+.16*vec2(pf(u,3,5),pf(u+.4,3,5)),4);vec4 w=pv(u*vec2(2.,1.)+.09*vec2(pf(u,6,5),pf(u+.4,6,5)),9);float cr=mix(1.,smoothstep(0.,.05,v.y),smoothstep(-.05,.3,pf(u+.2,3,3))),c2=mix(1.,smoothstep(0.,.07,w.y),smoothstep(0.,.3,pf(u+.6,4,3)));h=.75*r+.35*v.z*cr+.18*w.z*c2+.22*cr+.1*pf(u,24,5);gt=vec2(.5+.45*pf(u,4,7)+.18*(v.z-.5)+.12*(w.z-.5),.25+.6*r);gr=.86;}
 else if(uL==4){float y=u.y+.035*pf(u,3,4);float b=0.,f=1.;float q=pg(vec2(0.,y*14.),14)+.6*pg(vec2(3.,y*32.),32)+.4*pg(vec2(1.,y*77.),77);vec4 v=pv(vec2(u.x,u.y)+.02*vec2(pf(u,8,4)),9);h=.55*smoothstep(-.5,.5,q)+.25*pr(u,5,6)+.12*smoothstep(0.,.05,v.y);gt=vec2(.5+.55*q,.5+.7*pf(u,6,6));gr=.9;}
 else if(uL==5){float g=pf(u,7,6);float f=0.;vec2 wq=vec2(pf(u,8,3),pf(u+.4,8,3))*.022;for(int i=0;i<5;i++){float I=float(i)-2.;vec2 q=(u+wq*(1.+float(i)*.3))*mat2(1.,I,-I,1.)+float(i)*.27;float bl=1.-abs(pg(q*vec2(128.,32.),32))*2.2;float cl=pg(q*vec2(24.,24.),24);f=max(f,max(bl,0.)*(.45+.55*smoothstep(-.3,.4,cl))*(.6+.1*float(i)));}h=.3*g+.4*f;gt=vec2(.3+.42*g+.5*f*f,.5+pf(u,3,5)*.9);gr=.94;}
 else if(uL==6){float g=pf(u,3,5);float r=pr(u*mat2(1,1,-1,1),6,4);h=.5*g+.14*r+.05*pf(u,70,3);gt=vec2(.6+.35*g,.5);gr=.7+.1*g;gs=step(.96,p22(ivec2(u*700.),700).x);}
 else if(uL==7){vec4 v=pv(u+.018*vec2(pf(u,6,4),pf(u+.4,6,4)),6);vec4 w=pv(u+.014*vec2(pf(u,12,4)),21);float rg=exp(-v.y*v.y*700.)*(0.7+.6*pf(u,18,4)+.35);float r2=exp(-w.y*w.y*900.)*.22;h=rg*.85+r2+.09*pf(u,30,5);gt=vec2(.62+.35*rg+.35*pf(u,5,6),.4+rg);gr=.62+.2*rg;gs=step(.97,p22(ivec2(u*600.),600).x);}
 else if(uL==8){float r=pr(u,4,7);vec4 v=pv(u+.05*vec2(pf(u,5,5),pf(u+.4,5,5)),9);h=.8*r+.45*v.z*smoothstep(0.,.12,v.y)+.25*abs(pf(u,22,5));gt=vec2(.4+.6*pf(u,5,6)+.2*(v.z-.5),v.z);gr=.82-.3*step(.7,v.z);}
 else if(uL==9){float s=stones(u,22,.8,id);float s2=stones(u+.31,44,.8,a);float s3=stones(u+.7,88,.85,b_);float s4=stones(u+.13,150,.9,b_);h=max(max(s*.9,s2*.6),max(s3*.36,s4*.2))+.09*pf(u,40,4)+.2*pf(u,5,3);float w=s>s2*.62?id:a;gt=vec2(.25+.6*w+.3*pf(u,40,3),w);gr=.88;h*=1.1;}
 else if(uL==10){vec4 v=pv(u+.08*vec2(pf(u,4,5),pf(u+.4,4,5)),4);float c=exp(-v.y*110.);vec4 w=pv(u+.03*vec2(pf(u,9,4)),12);float c2=exp(-w.y*160.)*.5;h=.25*pf(u,3,5)-.12*c+.06*pf(u,40,3);gt=vec2(.35+.6*max(c,c2)+.35*pf(u,3,6),.5+.8*pf(u,2,4));gr=.16+.35*smoothstep(.0,.3,pf(u,4,5));}
 else if(uL==11){vec4 v=pv(u+.03*vec2(pf(u,7,4),pf(u+.4,7,4)),9);float c=smoothstep(.0,.055,v.y);h=.6*c+.15*v.z*c+.12*pf(u,12,5);gt=vec2(.35+.35*c+.4*pf(u,5,6)+.1*v.z,v.z);gr=.86;}
 else if(uL==12){float hh=0.;vec2 tt=vec2(.35,.3);for(int k=0;k<7;k++){int P=15+k*4;vec4 v=pv(u+float(k)*.237,P);if(fract(v.z*17.3+v.w*5.)<.3)continue;float an=v.z*40.;mat2 R=mat2(cos(an),sin(an),-sin(an),cos(an));vec2 d=R*pvd;float th=atan(d.y,d.x),l=length(d);float sz=.34+.2*fract(v.w*7.7);float rr=v.w>.45?sz*(.42+.58*pow(abs(cos(th*2.5)),.75))*(1.-.35*step(2.6,abs(th))):sz*1.1/sqrt(sq_(cos(th))+5.*sq_(sin(th)));if(l<rr){vec2 tl=vec2(fract(v.z*31.),fract(v.w*23.))-.5;hh=.2+.09*float(k)+.55*dot(tl,d)+.05*cos(th*5.)*l/rr-.05*smoothstep(.02,.0,abs(d.y));tt=vec2(fract(v.z*13.7+.3*l),fract(v.z*5.1));}}h=hh+.1*pf(u,20,4);gt=tt*.8+.1+.15*pf(u,30,3);gr=.85;}
 else {vec2 q=vec2(u.x+.02*pf(u,4,4),u.y*.25);float r=pr(vec2(u.x*2.+.03*pf(u,6,3),u.y),6,2);float cr=pr(u*vec2(3.,1.),4,5);h=.9*cr+.2*pf(u,20,4);gt=vec2(.2+.7*cr+.3*pf(u,9,4),.5);gr=.95;}
 return h;}
void main(){vec2 e=vec2(1./${N}.,0.);float h=H(vUv);vec2 t=gt;float r=gr,s=gs;
 if(uOut<.5){float o=0.;for(int i=0;i<10;i++){float a=float(i)*2.4,q=(float(i)+1.)*.0016;o+=max(H(vUv+vec2(cos(a),sin(a))*q)-h,0.);}gl_FragColor=vec4(clamp(t,0.,1.),clamp(h*.6+.25,0.,1.),clamp(1.-o*.22,0.,1.));}
 else{float dx=H(vUv+e.xy)-H(vUv-e.xy),dy=H(vUv+e.yx)-H(vUv-e.yx);vec3 n=normalize(vec3(-dx*22.,-dy*22.,1.));gl_FragColor=vec4(n.xy*.5+.5,r,s);}}`;
export async function makeTextures(tick) {
  const mk = () => { const t = new THREE.WebGLArrayRenderTarget(N, N, LAYERS.length, { type: THREE.UnsignedByteType, depthBuffer: false });
    Object.assign(t.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, anisotropy: 4 }); return t; };
  { const t = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false }); const q = pass(NOISE.split('uint uh')[0] + SRC.split('float gh;')[0].replace('float sq_(float x){return x*x;}', '') + 'void main(){gl_FragColor=vec4(pf(vUv,8,5),pf(vUv+.37,8,5),pr(vUv,8,5),pg(vUv*8.,8));}', { uL: { value: 3 }, uOut: { value: 0 } }); blit(q, t); U.uNz.value = t.texture; q.dispose(); }
  const A = mk(), B = mk(), u = { uL: { value: 0 }, uOut: { value: 0 } }, m = pass(NOISE.split('uint uh')[0] + SRC, u);
  for (let i = 0; i < LAYERS.length; i++) {
    u.uL.value = i; const last = i === LAYERS.length - 1;
    u.uOut.value = 0; A.texture.generateMipmaps = last; blit(m, A, i); u.uOut.value = 1; B.texture.generateMipmaps = last; blit(m, B, i); await tick(i / LAYERS.length);
  }
  U.uMatA.value = A.texture; U.uMatB.value = B.texture;
}
export const MATFN = `uniform highp sampler2DArray uMatA,uMatB;uniform highp sampler2D uNz;
float fbq(vec2 p,int o){return texture(uNz,p*.125).r;}float gq(vec2 p){return texture(uNz,p*.125).a;}float rdq(vec2 p){return texture(uNz,p*.125).b;}
struct Mt{vec2 t;float h,ao,r,sp;vec2 n;};
Mt mt(float l,vec2 uv){vec4 a=texture(uMatA,vec3(uv,l)),b=texture(uMatB,vec3(uv,l));return Mt(a.rg,a.b,a.a,b.b,b.a,b.rg*2.-1.);}
Mt mmix(Mt a,Mt b,float k){return Mt(mix(a.t,b.t,k),mix(a.h,b.h,k),mix(a.ao,b.ao,k),mix(a.r,b.r,k),mix(a.sp,b.sp,k),mix(a.n,b.n,k));}
// breaks up tiling: two rotated scales blended by noise
Mt mt2(float l,vec2 uv,float k){Mt a=mt(l,uv);Mt b=mt(l,mat2(.36,.93,-.93,.36)*uv*.43+.31);b.n=b.n*mat2(.36,.93,-.93,.36);return mmix(a,b,k);}
float hb(float a,float b,float k){return clamp((k*2.-1.)*1.6+(b-a)*1.4+.5,0.,1.);}
`;
