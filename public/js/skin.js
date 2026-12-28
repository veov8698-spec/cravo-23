// Materiais: pele (SSS + poros + imperfeições + umidade + pastas), pelos, touca, tecidos e material extraído.
import * as T from '../three.module.min.js';
import { cachedSkin, surfaceCache } from './surface.js';
import { BOOT } from './device.js';

const LITE = BOOT.lite;
// troca um trecho do shader e acusa se ele não existir mais (evita uma otimização sumir em silêncio)
const sw = (src, a, b) => { if (!src.includes(a)) throw new Error('shader: trecho não encontrado: ' + a.slice(0, 60)); return src.replace(a, () => b); };

export const NOISE = /*glsl*/`
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.55+vn(p*2.1+3.)*.28+vn(p*4.3+7.)*.17;}
`;
// perfis leves: o mesmo ruído de valor lido de uma textura 256² (1 leitura no lugar de 8 hashes); no baixa, fbm com 2 oitavas
export const uNz = { value: null };
if (LITE) {
  const N = 256, d = new Uint8Array(N * N * 2); let a = 7;
  for (let i = 0; i < N * N; i++) { a = (Math.imul(a, 1664525) + 1013904223) | 0; d[2 * i] = a >>> 24; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) d[2 * (y * N + x) + 1] = d[2 * (((y + 17) % N) * N + ((x + 37) % N))];
  const t = new T.DataTexture(d, N, N, T.RGFormat, T.UnsignedByteType); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; uNz.value = t;
}
export const NOISE_LOD = !LITE ? NOISE : /*glsl*/`
uniform sampler2D uNz;
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);vec2 c=textureLod(uNz,(i.xy+vec2(37.,17.)*i.z+f.xy+.5)/256.,0.).rg;return mix(c.r,c.g,f.z);}
float fbm(vec3 p){return ${LITE > 1 ? 'vn(p)*.64+vn(p*2.1+3.)*.36' : 'vn(p)*.55+vn(p*2.1+3.)*.28+vn(p*4.3+7.)*.17'};}
`;
let MORPH = /*glsl*/`
uniform highp sampler2D uMorph; uniform float uW[19]; uniform int uNVF; uniform vec4 uPin; uniform float uPinA; uniform vec2 uEyeO;
vec3 morphD(int vid){ vec3 s=vec3(0.); for(int i=0;i<19;i++){ if(uW[i]!=0.){int k=i*uNVF+vid; s+=texelFetch(uMorph,ivec2(k%4096,k/4096),0).xyz*uW[i];}} return s; }
float pinK(vec3 r){ vec3 d=r-uPin.xyz; return 1.-uPinA*exp(-dot(d,d)/(uPin.w*uPin.w)); }
`;
// só as expressões ativas (índice + peso, preenchidos pela CPU a cada quadro) são lidas da textura
if (BOOT.packW) MORPH = sw(sw(MORPH, 'uniform float uW[19];', 'uniform int uNA; uniform int uWI[19]; uniform float uWV[19];'),
  'for(int i=0;i<19;i++){ if(uW[i]!=0.){int k=i*uNVF+vid; s+=texelFetch(uMorph,ivec2(k%4096,k/4096),0).xyz*uW[i];}}', 'for(int i=0;i<uNA;i++){ int k=uWI[i]*uNVF+vid; s+=texelFetch(uMorph,ivec2(k%4096,k/4096),0).xyz*uWV[i]; }');
const LES = /*glsl*/`
uniform highp sampler2D uLes; uniform highp usampler2D uGrid;
ivec2 cellOf(vec3 r){ float th=atan(r.x,r.z+2.0); return ivec2(int(clamp((th/1.9*.5+.5)*256.,0.,255.)),int(clamp((r.y+12.)/25.*224.,0.,223.))); }
// a: centro, raio | b: tipo, progresso, vermelhidão, semente | c: altura, ponta, abertura, sangue
// Estilo visual dos cravos (b.w = semente): 1 = bolinha escura saliente com aro afundado, 2 = preto brilhante com anel âmbar e halo claro, 3 = cratera com tampão marrom granuloso
int bhKind(vec4 b){
 bool blk=(b.x>3.5&&b.x<4.5)||(b.x>6.5&&b.x<7.5);
 bool por=(b.x>5.5&&b.x<6.5)||(b.x>8.5&&b.x<9.5);
 if(!blk&&!por) return 0;
 if(blk) return b.w<.42?1:(b.w<.72?2:3);
 return b.w<.36?1:(b.w<.56?2:(b.w<.74?3:0));
}
float lesH(float x,vec4 a,vec4 b,vec4 c){
 float d=x/a.w,k=1.-b.y;
 int bk=bhKind(b);
 float h=c.x*(.30*exp(-d*d*.42)+.70*exp(-pow(d,2.7)))*mix(.22,1.,k);
 float hr=a.w*max(c.y,.04); float q=clamp(1.-x*x/(hr*hr),0.,1.); float sq=sqrt(q);
 if(bk==1){
  float mw=max(hr*.22,.0035),tm=(x-hr*1.06)/mw,tr=(x-hr*1.52)/max(hr*.36,.005);
  h=c.x*.22*exp(-d*d*.7)*mix(.2,1.,k)+max(c.x*1.55,a.w*.22)*k*sq*step(.02,c.y)-max(c.x*.75,a.w*.095)*k*exp(-tm*tm)+max(c.x*.30,a.w*.035)*k*exp(-tr*tr);
 }else if(bk==2){
  float mw=max(hr*.20,.0035),tm=(x-hr*1.08)/mw,tr=(x-hr*1.62)/max(hr*.42,.005);
  h=c.x*.18*exp(-d*d*.8)*mix(.2,1.,k)+max(c.x*1.25,a.w*.16)*k*sq*step(.02,c.y)-max(c.x*.85,a.w*.10)*k*exp(-tm*tm)+max(c.x*.58,a.w*.072)*k*exp(-tr*tr);
 }else if(bk==3){
  float pit=max(abs(c.x)*1.25,a.w*.15)*k,tr=(x-hr*1.48)/max(hr*.38,.005);
  h=-pit*(1.-smoothstep(hr*.55,hr*1.32,x))+pit*.34*exp(-tr*tr)+pit*.46*(q*.3+sq*.7)*step(.02,c.y);
 }else{
  h+=c.x*.42*k*sq*step(.02,c.y);
 }
 if(c.z>.0005){ h-=min(c.z*1.7,.11)*exp(-pow(x/c.z,3.)); h+=c.z*.28*exp(-pow((x-c.z*1.55)/(c.z*.55),2.)); }
 return h; }
float lesX(vec3 v,vec4 a,float s){ float x=length(v); vec3 d=v/max(x,1e-4); return x*(1.+.065*sin(dot(d,vec3(3.1,2.3,1.7))*2.+s*40.)+.035*sin(dot(d,vec3(-4.3,5.1,2.))+s*91.)); }
`;
const PRESS = /*glsl*/`
uniform vec4 uPress; uniform vec4 uPressV; uniform float uPressK; // pos,raio | arrasto xyz, profundidade (negativa = sucção)
float pressH(float x){ float r=uPress.w; float d=x/r; if(uPressK>.5) return -uPressV.w*(exp(-pow((d-1.)/.42,2.))-.62*exp(-d*d*3.2)-.16*exp(-pow((d-2.1)/.6,2.))); return -uPressV.w*(exp(-d*d*1.4)-.42*exp(-pow((d-1.75)/.62,2.))); }
`;
let VDEF = MORPH + LES + PRESS + /*glsl*/`
uniform sampler2D uPaste; uniform vec3 uHead; uniform vec3 uPiv; // yaw,pitch,roll
attribute vec3 aEye; attribute vec3 aFA; varying vec3 vRest; varying vec3 vRN; varying vec2 vSU; varying vec3 vFA;
mat3 rX(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);} mat3 rY(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);} mat3 rZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
mat3 headR(float f){return rY(uHead.x*f)*rX(uHead.y*f)*rZ(uHead.z*f);}
void deform(inout vec3 p,inout vec3 n){
 vRest=p; vRN=n; vSU=uv; float f=aFA.x; vFA=aFA;
 vec3 r=p; p+=morphD(gl_VertexID)*pinK(r)+aEye*(r.x>0.?uEyeO.x:uEyeO.y);
 if(f>.5){ ivec2 c=cellOf(r); float h=0.;
  for(int l=0;l<2;l++){ uvec4 g=texelFetch(uGrid,ivec2(c.x+l*256,c.y),0); for(int k=0;k<4;k++){ int id=int(g[k])-1; if(id<0) break; vec4 a=texelFetch(uLes,ivec2(0,id),0); vec3 v=r-a.xyz; float x=length(v); if(x>a.w*3.4) continue; vec4 b=texelFetch(uLes,ivec2(1,id),0),cc=texelFetch(uLes,ivec2(2,id),0); h+=lesH(lesX(v,a,b.w),a,b,cc);} }
  vec3 pv=r-uPress.xyz; float x=length(pv); if(x<uPress.w*4.){ h+=pressH(x); p+=uPressV.xyz*exp(-x*x/(uPress.w*uPress.w*1.6)); }
  vec4 ps=textureLod(uPaste,uv,0.); h+=ps.a*.085; p+=n*h*aFA.z; }
 float k=smoothstep(-16.,-8.8,r.y); if(k<.999){ mat3 M=transpose(headR(1.))*headR(k); p=M*(p-uPiv)+uPiv; n=M*n; }
}
`;
let FCOM = NOISE_LOD + LES + PRESS + /*glsl*/`
varying vec3 vRest; varying vec3 vRN; varying vec2 vSU; varying vec3 vFA; uniform mat3 normalMatrix;
uniform sampler2D uSkin,uDetail,uMicro,uRelief,uPaste,uWet; uniform sampler2D uPusT,uBloodT; uniform vec3 uTone,uHairC; uniform float uAge,uMoist,uTime,uInspect,uFlush,uLid,uDark; uniform float uBand[12]; uniform vec4 uT0,uT1,uTR; uniform vec3 uTPc; uniform sampler2D uNo; uniform vec4 uNoK; uniform vec4 uAr[5]; uniform float uAK[5]; uniform float uArOn;
float gFilm,gFilmR,gSSS,gAO; vec3 gCCN,gSoftN;
vec3 sssShadow(float s){ return pow(vec3(s),mix(vec3(1.),vec3(.62,.93,1.08),gSSS)); }
vec3 sssIrr(vec3 n,vec3 l,vec3 c){ float a=dot(gSoftN,l),b=dot(n,l); vec3 nl=mix(vec3(b),vec3(a),vec3(.72,.42,.26)*gSSS); vec3 w=vec3(.34,.13,.07)*gSSS; vec3 e=clamp((nl+w)/(1.+w),0.,1.); return e*e*(3.-2.*e)*.25*c+e*.75*c; }
vec3 bump(vec3 n,vec2 dH,float f){ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition); vec3 r1=cross(sy,n),r2=cross(n,sx); float det=dot(sx,r1)*f; vec3 g=sign(det)*(dH.x*r1+dH.y*r2); vec3 q=abs(det)*n-g; float l=dot(q,q); return l>1e-20?q/sqrt(l):n; }
vec3 bub(vec3 x){vec3 i=floor(x),f=fract(x);float m=9.;vec3 g=vec3(0.);for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 o=vec3(float(a),float(b),float(c));float h=h31(i+o);vec3 d=o+.5+.42*(vec3(h,fract(h*57.3),fract(h*113.7))*2.-1.)-f;float l=length(d);if(l<m){m=l;g=-d;}}return vec3(g.xy/max(m,.05),m);}
float bandY(float th){ float a=abs(th)/3.14159*11.; int i=int(clamp(floor(a),0.,10.)); return mix(uBand[i],uBand[i+1],smoothstep(0.,1.,a-float(i))); }
`;
let FCOLOR = /*glsl*/`
 float face=clamp(vFA.x,0.,1.); vec4 rel=texture2D(uRelief,vSU); float pz=rel.g*face, lipm=rel.b*face;
 vec3 base=mix(uTone,texture2D(uSkin,vSU).rgb,smoothstep(.35,.95,face));
 float det=(texture2D(uDetail,vSU).r-.498)*.7*face; base*=exp(det*1.25);
 vec3 aw=pow(abs(normalize(vRN)),vec3(5.)); aw.z+=aw.y; aw/=aw.x+aw.z;
 vec3 m0=texture2D(uMicro,vRest.xy*.82).rgb, m1=texture2D(uMicro,vRest.zy*.82+.37).rgb, m2=texture2D(uMicro,vRest.yx*.43+.13).rgb;
 float cav=mix(m1.b,m0.b,aw.z); cav=mix(cav,.8,lipm*.6); float big=smoothstep(.35,.95,pz);
 base*=mix(.90,1.08,cav)*mix(1.,mix(.74,1.06,m2.b),big*.5);
 base*=1.+(fbm(vRest*1.7)-.5)*vec3(.05,.16,.17)*face; 
 vec3 gg=vec3(0.); // gradiente de altura no espaço de repouso
 float ms=.30*mix(1.,.16,lipm);
 gg+=(vec3((m0.rg-.5)*2.,0.)*aw.z+vec3(0.,(m1.g-.5)*2.,(m1.r-.5)*2.)*aw.x)*ms;
 gg+=vec3((m2.g-.5)*2.,(m2.r-.5)*2.,0.)*aw.z*big*.34;

 if(lipm>.02){ float le=.012; vec3 q=vec3(vRest.x*8.5+sin(vRest.y*2.3)*.7,vRest.y*1.1,2.),q2=vec3(vRest.x*21.,vRest.y*2.6,7.); float c0=vn(q),c1=vn(q2); float s0=(vn(q+vec3(le*8.5,0.,0.))-c0)/le,s1=(vn(q2+vec3(le*21.,0.,0.))-c1)/le; gg.x+=(s0*.030+s1*.0085)*lipm; base*=mix(1.,.86+.20*c0+.07*c1,lipm*.85); }
 vec3 lg=vec3(0.); float red=0.,headM=0.,plug=0.,hole=0.,wetL=0.,bl=0.; vec3 headC=vec3(.9,.85,.7); float bhR=0.,bhF=0.,bhW=0.;
 float pw0=length(fwidth(vRest))*.42; if(face>.5){ ivec2 cc=cellOf(vRest);
 for(int l=0;l<2;l++){ uvec4 g=texelFetch(uGrid,ivec2(cc.x+l*256,cc.y),0); for(int k=0;k<4;k++){ int id=int(g[k])-1; if(id<0) break;
  vec4 a=texelFetch(uLes,ivec2(0,id),0); vec3 v=vRest-a.xyz; float x0=length(v); if(x0>a.w*3.4) continue;
  vec4 b=texelFetch(uLes,ivec2(1,id),0),c=texelFetch(uLes,ivec2(2,id),0),e=texelFetch(uLes,ivec2(3,id),0);
  float x=lesX(v,a,b.w); float s=(lesH(x+.0018,a,b,c)-lesH(max(x-.0018,0.),a,b,c))/.0036; lg+=v/max(x0,1e-3)*s;
  float d=x/a.w; red+=b.z*(.62*exp(-d*d*.36)+.5*exp(-d*d*1.8)); 
  float hr=a.w*c.y, k1=1.-b.y; if(hr>.0&&b.x>3.5&&b.x<10.5) hr=max(hr,min(pw0*3.0,a.w*1.25)); float fw=.002+hr*mix(.52,.34,e.a); float xh=mix(x0,x,.35); fw=min(max(fw,pw0),max(hr*.8,.002)); if(b.x>9.5){ red+=.12*exp(-d*d*.4); base*=mix(vec3(1.),vec3(.66,.44,.31),(.75*exp(-pow((x0-hr*1.7)/(hr*.75+pw0),2.))+.0)*mix(.35,1.,k1)); }
  int bk=bhKind(b); float kCol=smoothstep(0.,0.25,k1);
  if(hr>.0&&bk>0){
   float fwB=min(max(pw0*1.1,hr*.13),max(hr*.46,.002));
   float invH=1./max(hr,.015);
   if(bk==1){
    // Img 1: bolinha escura saliente com sulco apertado ao redor do poro (valores lineares)
    float tm=(x0-hr*1.06)/max(hr*.24,pw0*.8);
    base*=mix(1.,.26,exp(-tm*tm)*kCol*.90);
    red+=.05*exp(-d*d*.7)*kCol;
    if(xh<hr*1.25){
     float hm=(1.-smoothstep(hr-fwB,hr+fwB*.75,xh))*kCol;
     if(hm>.01){ float gn=fbm(v*(invH*1.9)+b.w*9.); vec3 hc=mix(vec3(.018,.009,.006),vec3(.062,.033,.020),gn)*(.78+.32*(1.-smoothstep(0.,hr*.88,xh))); hc*=mix(1.,.42,smoothstep(hr*.58,hr*1.04,xh)); headC=mix(headC,hc,hm/(headM+hm)); headM=max(headM,hm); plug=max(plug,hm); bhR+=(.22+.09*(1.-gn))*hm; bhF+=.80*hm; bhW+=hm; }
    }
   }else if(bk==2){
    // Img 2: núcleo preto brilhante + anel âmbar oxidado + halo claro de pele tensa (valores lineares)
    float tc=(x0-hr*1.58)/max(hr*.44,pw0), colM=exp(-tc*tc)*kCol;
    base=mix(base,base*vec3(1.12,1.09,1.07)+vec3(.055,.046,.040),colM*.78);
    float to=(x0-hr*2.18)/max(hr*.55,pw0); red+=.09*exp(-to*to)*kCol;
    float ta=(x0-hr*.94)/max(hr*.24,pw0*.7), ambM=exp(-ta*ta)*kCol;
    base=mix(base,vec3(.28,.12,.038)*(.82+.36*vn(v*(invH*2.6)+b.w*13.)),ambM*.92);
    float tl=(x0-hr*1.16)/max(hr*.12,pw0*.7); base*=mix(1.,.34,exp(-tl*tl)*kCol*.85);
    wetL=max(wetL,colM*.36);
    float hr2=hr*.76;
    if(xh<hr2+fwB*1.2){
     float hm=(1.-smoothstep(hr2-fwB,hr2+fwB*.65,xh))*kCol;
     if(hm>.01){ float gv=vn(v*(invH*2.2)+b.w*7.); vec3 hc=mix(vec3(.0035,.0028,.0025),vec3(.018,.011,.007),smoothstep(0.,hr2*.95,xh))*(.85+.30*gv); headC=mix(headC,hc,hm/(headM+hm)); headM=max(headM,hm); plug=max(plug,hm); bhR+=.12*hm; bhF+=.96*hm; bhW+=hm; }
    }
   }else{
    // Img 3: cratera rebaixada com tampão marrom granuloso e linhas radiais brilhantes na borda (valores lineares)
    vec3 rnb=normalize(vRN); vec3 t1=normalize(abs(rnb.y)<.9?cross(vec3(0.,1.,0.),rnb):cross(vec3(1.,0.,0.),rnb)); vec3 t2=cross(rnb,t1);
    float ang=atan(dot(v,t2),dot(v,t1));
    float radL=.55+.45*sin(ang*11.+b.w*40.+vn(v*(invH*1.4))*3.5);
    float tl3=(x0-hr*1.48)/max(hr*.40,pw0), lipM=exp(-tl3*tl3)*kCol;
    base=mix(base,base*vec3(1.08,1.06,1.04)+vec3(.052,.046,.042),lipM*(.42+.42*radL));
    float tw=(x0-hr*1.03)/max(hr*.18,pw0*.7); base*=mix(1.,.24,exp(-tw*tw)*kCol*.90);
    wetL=max(wetL,lipM*radL*.46);
    if(xh<hr*1.32){
     float fq=invH*3.6;
     float gA=vn(v*fq+b.w*19.), gB=vn(v*(fq*2.1)+b.w*7.), crumb=gA*.58+gB*.42;
     float x3=xh+(gA-.5)*hr*.18;
     float hm=(1.-smoothstep(hr-fwB,hr+fwB*.65,x3))*kCol;
     if(hm>.01){ float speck=smoothstep(.60,.85,crumb); vec3 hc=mix(vec3(.085,.042,.022),vec3(.24,.135,.078),gA); hc=mix(hc,vec3(.48,.36,.26),speck*.84); hc*=mix(1.,.42,smoothstep(hr*.56,hr*1.05,x0)); headC=mix(headC,hc,hm/(headM+hm)); headM=max(headM,hm); plug=max(plug,hm); bhR+=mix(.66,.22,speck)*hm; bhF+=mix(.14,.62,speck)*hm; bhW+=hm; float ee=.08; vec3 qg=v*fq+b.w*19.; vec3 g3=vec3(vn(qg+vec3(ee,0.,0.))-gA,vn(qg+vec3(0.,ee,0.))-gA,vn(qg+vec3(0.,0.,ee))-gA); lg+=g3*(2.4*hm); }
    }
   }
  }else if(hr>.0){ float hm=(1.-smoothstep(hr-fw,hr+fw*.8,xh))*kCol*mix(.86,1.,e.a); vec3 hc=e.rgb*(1.+.25*(fbm(v*28.+b.w*9.)-.5)); hc=mix(hc,mix(base*vec3(1.1,.95,.7),e.rgb*vec3(1.,.72,.48),.6),smoothstep(hr*.25,hr,xh)*.75*(1.-e.a)); if(hm>.01){ headC=mix(headC,hc,hm/(headM+hm)); headM=max(headM,hm);} plug=max(plug,hm*e.a); }
  if(c.z>.0005){ hole=max(hole,1.-smoothstep(c.z*.45,c.z*1.25,x)); red+=.55*exp(-pow(x/(c.z*2.6),2.)); wetL=max(wetL,1.-smoothstep(c.z,c.z*3.5,x)); }
  bl=max(bl,c.w*(1.-smoothstep(a.w*.35,a.w*1.1,x)));
 } } }
 // pressão da ferramenta: pele estica, empalidece e avermelha ao redor
 vec3 pv=vRest-uPress.xyz; float px=length(pv),pd=px/uPress.w; if(pd<4.&&face>.5){ float s=(pressH(px+.004)-pressH(max(px-.004,0.)))/.008; lg+=pv/max(px,1e-3)*s; float dp=abs(uPressV.w)*7.; float bz=exp(-pd*pd*.9)*clamp(dp,0.,1.); base=mix(base,base*vec3(1.05,1.16,1.12)+vec3(.02,.018,.014),bz*.75); red+=clamp(dp,0.,1.)*.5*exp(-pow((pd-1.9)/.7,2.)); }
 red=red*(1.-lipm*.8)+uFlush*(.25+.75*pz)*face;
 red=1.-exp(-red*1.15); float dk=clamp(uDark,0.,1.);
 vec3 rc=mix(vec3(1.04,.50,.46),vec3(.92,.50,.47),dk); base*=mix(vec3(1.),rc,clamp(red,0.,1.)); base+=vec3(.035,.0,.002)*red*(1.-dk*.6);
 base=mix(base,headC,headM*mix(.93,.97,plug)); 
 base=mix(base,vec3(.09,.012,.010),hole*.88);
 // pastas e líquidos
 vec4 ps=texture2D(uPaste,vSU)*step(.5,face); vec4 wt=texture2D(uWet,vSU)*step(.5,face);
 vec2 dUx=dFdx(vSU),dUy=dFdy(vSU);
 float kind=wt.a; float n1=fbm(vRest*9.); float th=ps.a; float cov=smoothstep(.02,.16,th*(.90+.2*n1)); float gel=smoothstep(.55,.62,kind)*(1.-smoothstep(.72,.78,kind)), clay=smoothstep(.2,.3,kind)*(1.-smoothstep(.4,.5,kind)), foam=smoothstep(.85,.95,kind);
 vec3 pc=ps.rgb*(.90+.16*n1); float op=cov*mix(1.,.30,gel);
 float cell=0.; vec3 fG=vec3(0.); float fSp=0.; if(foam>.1&&th>.004){ // espuma: filme com bolhas nas bordas finas, creme denso e microbolhas nas camadas altas
  float thin=1.-smoothstep(.10,.75,th); vec3 w1=bub(vRest*mix(17.,11.,thin)),w2=bub(vRest*41.+3.); float r1=w1.z,r2=w2.z; float e1=smoothstep(.10,.0,abs(r1-.46)),e2=smoothstep(.14,.0,abs(r2-.44));
  vec3 w0=bub(vRest*7.5+11.); float r0=w0.z, big0=smoothstep(.62,.7,vn(vRest*4.1+3.)); fG=vec3(w0.xy,0.)*big0*.85*smoothstep(.46,.30,r0)*(1.-thin*.5)+vec3(w1.xy,0.)*mix(.34,.95,thin)*smoothstep(.5,.2,r1)+vec3(w2.xy,0.)*mix(.26,.45,thin)*smoothstep(.5,.2,r2); e1=max(e1,big0*smoothstep(.05,.0,abs(r0-.43))); fSp=thin; float dn=smoothstep(.02,.62,th+(.5-r1)*.10); op=foam*clamp(dn*.97+(e1*.42+e2*.34)*thin*smoothstep(.004,.05,th)+.12*thin*smoothstep(.006,.05,th),0.,.985); pc=mix(vec3(.97,.985,.995),vec3(1.06,1.07,1.08),smoothstep(.2,1.4,th))*(.95+.06*smoothstep(.5,.1,r2))*(1.-.10*e2*(1.-thin)-.13*e1*(1.-thin)); }
 if(clay>.3) pc*=.93+.12*texture2D(uMicro,vRest.xy*.31).b;
 vec2 pH=vec2(texture2D(uPaste,vSU+dUx).a-th,texture2D(uPaste,vSU+dUy).a-th)*.085; 
 float smear=wt.b; if(smear>.004){ vec3 ptS=texture2D(uPusT,vSU*14.).rgb; ptS*=ptS; float pm=smoothstep(.18,.72,dot(ptS,vec3(.3,.59,.11))*.82+smear*.55); base=mix(base,ptS*vec3(1.10,1.04,.90),clamp(smear*pm*1.05,0.,.86)); }
 float blood=clamp(wt.g+bl*.9,0.,1.5); if(blood>.015){ vec3 btS=texture2D(uBloodT,vSU*11.).rgb; float bVar=.84+.30*dot(btS,vec3(.45,.40,.15)); float bc=smoothstep(.06,.72,blood); vec3 bThin=base*vec3(.84,.14,.11); vec3 bMid=vec3(.32,.011,.011)*bVar; vec3 bDeep=vec3(.10,.002,.003)*(.90+.20*btS.r); vec3 bCol=mix(mix(bThin,bMid,smoothstep(.03,.32,blood)),bDeep,bc); base=mix(base,bCol,smoothstep(.018,.30,blood)); }
 base=mix(base,pc,op); 
 // couro cabeludo sob a touca
 float thb=atan(vRest.x,vRest.z+1.); float hb=smoothstep(.35,1.1,vRest.y-bandY(thb)+(vn(vRest*vec3(3.,1.,3.))-.5)*.5)*step(vRest.y,30.); float earz=smoothstep(7.6,8.1,abs(vRest.x)); hb*=1.-earz*(1.-smoothstep(3.5,4.5,vRest.y)); base=mix(base,uHairC*(.55+.7*vn(vec3(thb*90.,vRest.y*.6,1.))),hb*.96);
 // rosto sob inspeção: realça o que falta
 if(uInspect>.01){ float gl=max(headM,plug); base=mix(base,mix(base*vec3(.45,.5,1.),vec3(1.,.42,.12)*1.6,clamp(gl*1.2,0.,1.)),uInspect*.6); }
 if(uT0.w>.002){ vec3 ab=uT1.xyz-uT0.xyz; float tt=clamp(dot(vRest-uT0.xyz,ab)/max(dot(ab,ab),1e-4),0.,1.); float rr=mix(uTR.w,uT1.w,sqrt(tt)); float dd=length(vRest-(uT0.xyz+ab*tt)); float oc=clamp(1.25*rr/(dd+rr*.30)-.34,0.,1.); oc=oc*oc*(3.-2.*oc)*uT0.w; base*=mix(vec3(1.),vec3(.40,.27,.24),oc); }
 if(uTR.y>.002){ float q=length(vRest-uTPc); float w=max(fwidth(q)*1.3,.010+uTR.x*.022); float rg=smoothstep(w,0.,abs(q-uTR.x)); float gl=smoothstep(uTR.x,uTR.x*.2,q)*.10; base=mix(base,base*1.3+vec3(.26,.31,.34),clamp(rg*.62+gl*.8,0.,1.)*uTR.y); }
 if(uNoK.x+uNoK.y+uNoK.z>.004&&face>.5){ vec3 nz=texture2D(uNo,vSU).rgb*uNoK.xyz; float z0=max(nz.r,max(nz.g,nz.b)), k0=max(uNoK.x*step(.001,nz.r),max(uNoK.y*step(.001,nz.g),uNoK.z*step(.001,nz.b))); float zv=k0>.001?z0/k0:0.; float in0=smoothstep(.28,.48,zv), ed0=in0*(1.-smoothstep(.55,.85,zv)); float hs0=smoothstep(.32,.44,abs(fract((vRest.x+vRest.y)*1.5)-.5)*1.0+.06); base=mix(base,vec3(.60,.018,.018)*(.55+.9*dot(base,vec3(.33))),in0*k0*(.40+.20*hs0)); base+=vec3(.55,.03,.03)*ed0*k0*(.38+.22*uNoK.w); }
 if(uArOn>.01&&face>.5){ vec3 nq=texture2D(uNo,vSU).rgb; float fr=1.-smoothstep(.2,.45,max(nq.r,max(nq.g,nq.b))); for(int i=0;i<5;i++){ vec2 q=(vSU-uAr[i].xy)/uAr[i].zw; float d=pow(pow(abs(q.x),2.6)+pow(abs(q.y),2.6),.3846); if(d>1.08) continue; float st=uAK[i]; float inn=smoothstep(1.0,.975,d); float ed=smoothstep(.90,.93,d)*inn; float ds=smoothstep(.30,.42,abs(fract(atan(q.y,q.x)*2.865+uTime*(st>.5&&st<1.5?.35:0.))-.5)*1.4); vec3 c=st>1.5?vec3(.05,.50,.20):vec3(.04,.42,.62); float act=st>.5&&st<1.5?1.:.45; float pu=.75+.25*sin(uTime*4.); base=mix(base,c*1.15,ed*fr*uArOn*(st>1.5?.8:mix(1.,ds,.8))*act); base=mix(base,base*.55+c*.55,inn*fr*uArOn*(st>1.5?.16:st>.5?.30*pu:.0)); } }
 diffuseColor.rgb=base;
 float water=clamp(wt.r,0.,1.);
`;
let FROUGH = /*glsl*/`
 float oil=uMoist*(.45+.75*pz)*(1.-hb); 
 float roughnessFactor=mix(.56,.44,pz)+(1.-cav)*.22-water*.16-red*.05; roughnessFactor=mix(roughnessFactor,.46,lipm); roughnessFactor=mix(roughnessFactor,.30,max(headM*(1.-plug*.4),smear*.7)); float bhK=clamp(bhW,0.,1.), bhRm=bhW>.01?bhR/bhW:.3; if(bhW>.01) roughnessFactor=mix(roughnessFactor,bhRm,bhK); roughnessFactor=mix(roughnessFactor,mix(mix(.38,.80,clay),.55,foam),op); roughnessFactor=mix(roughnessFactor,.55,hb); roughnessFactor=clamp(roughnessFactor,.11,1.);
 gFilm=clamp(oil*(.55+.6*fbm(vRest*3.1))+water*.95+smoothstep(.04,.35,blood)*.95+smoothstep(.05,.45,smear)*.72+wetL*.6+headM*.45+lipm*.30*uMoist*2.5+gel*cov*1.1,0.,1.); if(bhW>.01) gFilm=mix(gFilm,bhF/bhW,bhK); gFilm*=1.-op*(1.-gel)*mix(.72,.97,clay)*(1.-fSp*.6*foam); gFilm=max(gFilm,foam*fSp*.75*smoothstep(.004,.04,th));
 gFilmR=mix(.36,.10,clamp(water*1.2+smoothstep(.05,.4,blood)+gel*cov+wetL*.5+headM*.4,0.,1.)); if(bhW>.01) gFilmR=mix(gFilmR,clamp(bhRm*.65,.06,.45),bhK); gSSS=(1.-op*.45)*(1.-hb);
 gAO=mix(1.,vFA.y,.9); gAO*=mix(1.,.45+.55*cav,.35)*(1.-hole*.75);
`;
let FNORMAL = /*glsl*/`
 vec3 nG=normalize(normalMatrix*normalize(vRN)); if(face>.98) nG=normalize(mix(nG,normal,.35));
 #ifdef DOUBLE_SIDED
 #endif
 vec3 rn=normalize(vRN);
 vec3 lgT=lg-rn*dot(lg,rn), ggT=gg-rn*dot(gg,rn); float pw=1.-op*.88;
 vec3 nBase=normalize(nG-normalize(normalMatrix*vec3(1.,0.,0.))*lgT.x*pw-normalize(normalMatrix*vec3(0.,1.,0.))*lgT.y*pw-normalize(normalMatrix*vec3(0.,0.,1.))*lgT.z*pw);
 vec3 ga=ggT*pw*(1.-hb)*(1.-headM*.85)*(1.-smoothstep(.1,.6,length(lgT))*.4);
 vec3 nFine=normalize(nBase-normalize(normalMatrix*vec3(1.,0.,0.))*ga.x-normalize(normalMatrix*vec3(0.,1.,0.))*ga.y-normalize(normalMatrix*vec3(0.,0.,1.))*ga.z);
 float r0=rel.r,d0=texture2D(uDetail,vSU).r; vec2 dR=vec2(texture2D(uRelief,vSU+dUx).r-r0,texture2D(uRelief,vSU+dUy).r-r0)*uAge*.16+vec2(texture2D(uDetail,vSU+dUx).r-d0,texture2D(uDetail,vSU+dUy).r-d0)*.021; dR*=pw*face;
 float ff=gl_FrontFacing?1.:-1.;
 nFine=bump(nFine,dR+pH*ff,1.); nBase=bump(nBase,dR*.8+pH,1.);
 if(foam>.1&&th>.004) nFine=normalize(nFine+normalMatrix*fG*foam*smoothstep(.004,.06,th));
 normal=nFine; gSoftN=normalize(mix(nG,nBase,.55));
 float wm=clamp(water*1.4+smoothstep(.05,.3,blood),0.,1.);
 gCCN=normalize(mix(mix(nBase,nFine,.62),nBase,wm)); if(water>.02){ float dq=smoothstep(.55,.75,vn(vRest*13.))*water*(1.-op); gCCN=normalize(gCCN+(normalMatrix*(vec3(vn(vRest*13.+vec3(.3,0.,0.)),vn(vRest*13.+vec3(0.,.3,0.)),0.)-vn(vRest*13.)))*dq*.30); } { vec3 Vv=normalize(vViewPosition); float nv=dot(gCCN,Vv); if(nv<.3) gCCN=normalize(gCCN+Vv*(.3-nv)); }
`;

if (LITE) {
  // Voronoi das bolhas: 8 células vizinhas do lado mais próximo, em vez de 27
  FCOM = sw(FCOM, 'for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 o=vec3(float(a),float(b),float(c));', 'vec3 sd=step(.5,f)-1.;for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++){vec3 o=sd+vec3(float(a),float(b),float(c));');
  // detalhe fino: só a projeção dominante do triplanar (as duas apenas na transição); leituras de peso zero são puladas
  FCOLOR = sw(FCOLOR, 'float det=(texture2D(uDetail,vSU).r-.498)', 'float detR=texture2D(uDetail,vSU).r; float det=(detR-.498)');
  FCOLOR = sw(FCOLOR, 'vec3 m0=texture2D(uMicro,vRest.xy*.82).rgb, m1=texture2D(uMicro,vRest.zy*.82+.37).rgb, m2=texture2D(uMicro,vRest.yx*.43+.13).rgb;',
    'vec3 qx=dFdx(vRest),qy=dFdy(vRest); float awz=clamp((aw.z-.3)/.4,0.,1.); vec3 m0=vec3(.5),m1=vec3(.5),m2=vec3(.5); if(awz>0.) m0=textureGrad(uMicro,vRest.xy*.82,qx.xy*.82,qy.xy*.82).rgb; if(awz<1.) m1=textureGrad(uMicro,vRest.zy*.82+.37,qx.zy*.82,qy.zy*.82).rgb; if(pz>.35&&awz>0.) m2=textureGrad(uMicro,vRest.yx*.43+.13,qx.yx*.43,qy.yx*.43).rgb;');
  FCOLOR = sw(FCOLOR, 'float cav=mix(m1.b,m0.b,aw.z);', 'float cav=mix(m1.b,m0.b,awz);');
  FCOLOR = sw(FCOLOR, '*aw.z+vec3(0.,(m1.g-.5)*2.,(m1.r-.5)*2.)*aw.x)*ms;', '*awz+vec3(0.,(m1.g-.5)*2.,(m1.r-.5)*2.)*(1.-awz))*ms;');
  FCOLOR = sw(FCOLOR, '*aw.z*big*.34;', '*awz*big*.34;');
  // relevo das lesões: fora do alcance da elevação não há derivada a calcular
  FCOLOR = sw(FCOLOR, 'float s=(lesH(x+.0018,a,b,c)-lesH(max(x-.0018,0.),a,b,c))/.0036; lg+=v/max(x0,1e-3)*s;', 'if(x<max(a.w*2.6,c.z*3.)){ float s=(lesH(x+.0018,a,b,c)-lesH(max(x-.0018,0.),a,b,c))/.0036; lg+=v/max(x0,1e-3)*s; }');
  // pastas, espuma e resíduos: só onde existem
  FCOLOR = sw(FCOLOR, 'float n1=fbm(vRest*9.); float th=ps.a;', 'float th=ps.a; float n1=th>.001?fbm(vRest*9.):.5;');
  FCOLOR = sw(FCOLOR, 'if(foam>.1&&th>.004){', 'if(foam>.1&&th>.01){');
  FCOLOR = sw(FCOLOR, 'vec3 w0=bub(vRest*7.5+11.); float r0=w0.z, big0=smoothstep(.62,.7,vn(vRest*4.1+3.));', 'float big0=smoothstep(.62,.7,vn(vRest*4.1+3.)); vec3 w0=vec3(0.,0.,9.); if(big0>0.) w0=bub(vRest*7.5+11.); float r0=w0.z;');
  FCOLOR = sw(FCOLOR, 'vec2 pH=vec2(texture2D(uPaste,vSU+dUx).a-th,texture2D(uPaste,vSU+dUy).a-th)*.085;', 'vec2 pH=vec2(dFdx(th),dFdy(th))*.085;');
  FCOLOR = sw(FCOLOR, "float hb=smoothstep(.35,1.1,vRest.y-bandY(thb)+(vn(vRest*vec3(3.,1.,3.))-.5)*.5)*step(vRest.y,30.);", "float hy=vRest.y-bandY(thb), hb=0.; if(hy>.1) hb=smoothstep(.35,1.1,hy+(vn(vRest*vec3(3.,1.,3.))-.5)*.5)*step(vRest.y,30.);");
  FCOLOR = sw(FCOLOR, 'base=mix(base,uHairC*(.55+.7*vn(vec3(thb*90.,vRest.y*.6,1.))),hb*.96);', 'if(hb>0.) base=mix(base,uHairC*(.55+.7*vn(vec3(thb*90.,vRest.y*.6,1.))),hb*.96);');
  // relevo de textura pela derivada de tela (4 leituras a menos)
  FNORMAL = sw(FNORMAL, 'float r0=rel.r,d0=texture2D(uDetail,vSU).r; vec2 dR=vec2(texture2D(uRelief,vSU+dUx).r-r0,texture2D(uRelief,vSU+dUy).r-r0)*uAge*.16+vec2(texture2D(uDetail,vSU+dUx).r-d0,texture2D(uDetail,vSU+dUy).r-d0)*.021;',
    'vec2 dR=vec2(dFdx(rel.r),dFdy(rel.r))*uAge*.16+vec2(dFdx(detR),dFdy(detR))*.021;');
  FNORMAL = sw(FNORMAL, 'if(foam>.1&&th>.004) nFine', 'if(foam>.1&&th>.01) nFine');
}


// ---------- lite 2 (baixa): sem MeshPhysical nem PMREM. Luzes e sombra do three + iluminação própria ----------
const LEAN = LITE > 1;
if (BOOT.mobile) {
  // A grade é preenchida sem lacunas. Só pode haver uma segunda camada se a primeira encheu.
  VDEF = 'uniform float uPaintOn;\n' + sw(VDEF,
    'for(int l=0;l<2;l++){ uvec4 g=texelFetch(uGrid,ivec2(c.x+l*256,c.y),0);',
    'uvec4 g=texelFetch(uGrid,c,0); for(int l=0;l<2;l++){ if(l==1){ if(g.w==0u) break; g=texelFetch(uGrid,c+ivec2(256,0),0); } if(g.x==0u) break;');
  VDEF = sw(VDEF, 'vec4 ps=textureLod(uPaste,uv,0.); h+=ps.a*.085;', 'if(uPaintOn>.5) h+=textureLod(uPaste,uv,0.).a*.085;');
  if (!LEAN) {
    FCOM = 'uniform float uPaintOn;\n' + FCOM;
    FCOLOR = sw(FCOLOR, 'for(int l=0;l<2;l++){ uvec4 g=texelFetch(uGrid,ivec2(cc.x+l*256,cc.y),0);',
      'uvec4 g=texelFetch(uGrid,cc,0); for(int l=0;l<2;l++){ if(l==1){ if(g.w==0u) break; g=texelFetch(uGrid,cc+ivec2(256,0),0); } if(g.x==0u) break;');
    FCOLOR = sw(FCOLOR, 'vec4 ps=texture2D(uPaste,vSU)*step(.5,face); vec4 wt=texture2D(uWet,vSU)*step(.5,face);',
      'vec4 ps=vec4(0.),wt=vec4(0.); if(uPaintOn>.5){ ps=texture2D(uPaste,vSU)*step(.5,face); wt=texture2D(uWet,vSU)*step(.5,face); }');
  }
}
// ambiente como 9 coeficientes SH (preenchidos em scene.js a partir do mesmo estúdio do PMREM)
export const uSH = { value: Array.from({ length: 9 }, () => new T.Vector3()) };
export const uEnvI = { value: .56 }, uPaintOn = { value: 0 };
const ENV = /*glsl*/`
uniform vec3 uSH[9]; uniform float uEnvI;
vec3 envIrr(vec3 nView){ return max(shGetIrradianceAt(inverseTransformDirection(nView,viewMatrix),uSH),vec3(0.))*uEnvI; }
`;
if (LEAN) {
  // triplanar com texture2D simples (sem textureGrad nem derivadas da posição)
  FCOLOR = sw(FCOLOR, 'vec3 qx=dFdx(vRest),qy=dFdy(vRest); float awz=clamp((aw.z-.3)/.4,0.,1.); vec3 m0=vec3(.5),m1=vec3(.5),m2=vec3(.5); if(awz>0.) m0=textureGrad(uMicro,vRest.xy*.82,qx.xy*.82,qy.xy*.82).rgb; if(awz<1.) m1=textureGrad(uMicro,vRest.zy*.82+.37,qx.zy*.82,qy.zy*.82).rgb; if(pz>.35&&awz>0.) m2=textureGrad(uMicro,vRest.yx*.43+.13,qx.yx*.43,qy.yx*.43).rgb;',
    'float awz=clamp((aw.z-.3)/.4,0.,1.); mediump vec3 m0=texture2D(uMicro,vRest.xy*.82).rgb, m1=texture2D(uMicro,vRest.zy*.82+.37).rgb, m2=texture2D(uMicro,vRest.yx*.43+.13).rgb;');
  // cores e máscaras em mediump
  FCOLOR = sw(FCOLOR, 'vec3 base=mix(uTone,', 'mediump vec3 base=mix(uTone,');
  FCOLOR = sw(FCOLOR, 'float red=0.,headM=0.,plug=0.,hole=0.,wetL=0.,bl=0.; vec3 headC', 'mediump float red=0.,headM=0.,plug=0.,hole=0.,wetL=0.,bl=0.; mediump vec3 headC');
  // lesões: célula vazia sai na primeira leitura; a 2ª camada só existe se a 1ª encheu
  FCOLOR = sw(FCOLOR, 'for(int l=0;l<2;l++){ uvec4 g=texelFetch(uGrid,ivec2(cc.x+l*256,cc.y),0); for(int k=0;k<4;k++){', 'uvec4 g=texelFetch(uGrid,ivec2(cc.x,cc.y),0); for(int l=0;l<2;l++){ if(l==1){ if(g.w==0u) break; g=texelFetch(uGrid,ivec2(cc.x+256,cc.y),0); } if(g.x==0u) break; for(int k=0;k<4;k++){');
  FCOLOR = sw(FCOLOR, 'if(x0>a.w*3.4) continue;\n  vec4 b=texelFetch(uLes,ivec2(1,id),0),c=texelFetch(uLes,ivec2(2,id),0),e=texelFetch(uLes,ivec2(3,id),0);', 'if(x0>a.w*2.8) continue;\n  vec4 b=texelFetch(uLes,ivec2(1,id),0),c=texelFetch(uLes,ivec2(2,id),0);');
  // longe do centro só há vermelhidão: cabeça, furo, sangue e a cor (4ª leitura) são pulados
  FCOLOR = sw(FCOLOR, 'float d=x/a.w; red+=b.z*(.62*exp(-d*d*.36)+.5*exp(-d*d*1.8)); ', 'float d=x/a.w; red+=b.z*(.62*exp(-d*d*.36)+.5*exp(-d*d*1.8))*(1.-smoothstep(2.3,2.75,x0/a.w)); if(x0>max(a.w*2.6,c.z*5.)) continue; vec4 e=texelFetch(uLes,ivec2(3,id),0);');
  // sem nada pintado, nenhuma leitura dos mapas de pasta/água
  FCOLOR = sw(FCOLOR, 'vec4 ps=texture2D(uPaste,vSU)*step(.5,face); vec4 wt=texture2D(uWet,vSU)*step(.5,face);\n vec2 dUx=dFdx(vSU),dUy=dFdy(vSU);', 'mediump vec4 ps=vec4(0.),wt=vec4(0.); if(uPaintOn>.5&&face>.5){ ps=texture2D(uPaste,vSU); wt=texture2D(uWet,vSU); }');
  // espuma: as microbolhas (2º voronoi) viram ruído de 1 leitura
  FCOLOR = sw(FCOLOR, 'vec3 w1=bub(vRest*mix(17.,11.,thin)),w2=bub(vRest*41.+3.);', 'vec3 w1=bub(vRest*mix(17.,11.,thin)),w2=vec3(0.,0.,.2+.6*vn(vRest*34.+3.));');
  FCOLOR = sw(FCOLOR, 'float thb=atan(vRest.x,vRest.z+1.); float hy=vRest.y-bandY(thb), hb=0.; if(hy>.1)', 'float thb=0., hy=0., hb=0.; if(vRest.y>-5.){ thb=atan(vRest.x,vRest.z+1.); hy=vRest.y-bandY(thb); } if(hy>.1)');
  FCOLOR = sw(FCOLOR, 'fbm(vRest*1.7)', 'vn(vRest*1.7)');
  FROUGH = sw(FROUGH, 'fbm(vRest*3.1)', 'vn(vRest*3.1)');
  // um único bump (uma dupla de derivadas de posição); a normal larga recebe o mesmo desvio, atenuado
  FNORMAL = sw(FNORMAL, 'nFine=bump(nFine,dR+pH*ff,1.); nBase=bump(nBase,dR*.8+pH,1.);', 'vec3 n0=nFine; nFine=bump(nFine,dR+pH*ff,1.); nBase=normalize(nBase+(nFine-n0)*.8);');
}
// iluminação da pele: difusa com espalhamento, especular GGX aproximado, filme úmido e ambiente por SH
const LEAN_PARS = ENV + /*glsl*/`
uniform float uPaintOn;
float ggx(vec3 n,vec3 l,vec3 v,float r){ vec3 h=normalize(l+v); float a2=r*r; a2*=a2; float nh=clamp(dot(n,h),0.,1.), lh=clamp(dot(l,h),0.,1.); float d=nh*nh*(a2-1.)+1.00001; return min(a2/(d*d*max(.1,lh*lh)*(r*4.+2.))*.3183099,24.); }
vec2 envBRDF(float r,float nv){ vec4 k=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y; return vec2(-1.04,1.04)*a+k.zw; }
// brilho dos painéis do estúdio no filme molhado (direções no mundo, iguais às do envMap)
vec3 panels(vec3 r,float ro){ float s=.012+ro*ro*.9; vec3 c=vec3(7.,6.6,6.)*smoothstep(.966-s,.966+s*.4,dot(r,vec3(-.640,.426,.640)));
 c+=vec3(2.8,3.15,3.4)*smoothstep(.972-s,.972+s*.4,dot(r,vec3(.846,.169,.507))); c+=vec3(3.2)*smoothstep(.88-s,.88+s*.4,r.y); c+=vec3(2.8)*smoothstep(.978-s,.978+s*.4,dot(r,vec3(.733,.209,-.647))); return c; }
void skinLight(vec3 L,vec3 col,float sh,float spec,vec3 N,vec3 V,float ro,float fro,float film,mediump vec3 alb,inout vec3 dif,inout vec3 spc){
 vec3 ls=col*sssShadow(sh); dif+=sssIrr(N,L,ls)*alb*.3183099;
 if(spec>0.){ float nl=clamp(dot(N,L),0.,1.); if(nl>0.) spc+=ls*nl*.0256*ggx(N,L,V,ro)*mix(.2,1.,gAO);
  if(film>.02){ float cl=clamp(dot(gCCN,L),0.,1.); if(cl>0.) spc+=ls*cl*film*.04*ggx(gCCN,L,V,fro)*mix(.25,1.,gAO); } } }
`;
const LEAN_LIGHT = /*glsl*/`
{
 vec3 V=normalize(vViewPosition), N=normal; mediump vec3 alb=diffuseColor.rgb;
 float ro=roughnessFactor, fro=max(gFilmR,.08), film=gFilm;
 vec3 dif=vec3(0.), spc=vec3(0.);
 #if NUM_DIR_LIGHTS > 0
 float sh=1.;
 #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
 if(receiveShadow) sh=getShadow(directionalShadowMap[0],directionalLightShadows[0].shadowMapSize,directionalLightShadows[0].shadowIntensity,directionalLightShadows[0].shadowBias,directionalLightShadows[0].shadowRadius,vDirectionalShadowCoord[0]);
 #endif
 skinLight(directionalLights[0].direction,directionalLights[0].color,sh,1.,N,V,ro,fro,film,alb,dif,spc);
 #endif
 #if NUM_DIR_LIGHTS > 2
 skinLight(directionalLights[1].direction,directionalLights[1].color,1.,0.,N,V,ro,fro,film,alb,dif,spc);
 skinLight(directionalLights[2].direction,directionalLights[2].color,1.,1.,N,V,ro,fro,film,alb,dif,spc);
 #endif
 #if NUM_SPOT_LIGHTS > 0
 if(spotLights[0].color.g>0.){ vec3 d=spotLights[0].position+vViewPosition; float len=length(d); d/=len;
  float att=getSpotAttenuation(spotLights[0].coneCos,spotLights[0].penumbraCos,dot(d,spotLights[0].direction))*getDistanceAttenuation(len,spotLights[0].distance,spotLights[0].decay);
  if(att>0.) skinLight(d,spotLights[0].color*att,1.,1.,N,V,ro,fro,film,alb,dif,spc); }
 #endif
 float nv=clamp(dot(N,V),0.,1.), ao2=gAO*gAO;
 vec3 irr=envIrr(N); // irradiância difusa (normal fina: é o que dá relevo aos poros na sombra)
 dif+=irr*alb*.3056*mix(vec3(gAO),pow(vec3(gAO),vec3(.55,.9,1.)),gSSS);
 vec2 ab=envBRDF(ro,nv); vec3 er=envIrr(reflect(-V,N))*.3183099; spc+=er*(.0256*ab.x+.85*ab.y)*ao2;
 if(film>.02){ float cv=clamp(dot(gCCN,V),0.,1.); vec3 rr=reflect(-V,gCCN); vec2 cb=envBRDF(fro,cv); vec3 e2=envIrr(rr)*.3183099;
  vec3 pl=panels(inverseTransformDirection(rr,viewMatrix),fro)*uEnvI; e2=mix(e2,max(e2*.6,pl),clamp(1.-fro*2.,0.,1.));
  float k=film*(.04*cb.x+cb.y); dif*=1.-film*(.04+.96*pow(1.-cv,5.)); spc+=e2*k*ao2; }
 reflectedLight.directDiffuse=dif+spc;
}
`;
function leanSkin(U) {
  const m = new T.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uNz, uSH, uEnvI, uPaintOn });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VDEF)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; vec3 defP=position; deform(defP,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=defP;');
    let f = s.fragmentShader;
    const fc = sw(FCOM, 'uniform sampler2D uSkin,uDetail,uMicro,uRelief,uPaste,uWet;', 'uniform mediump sampler2D uSkin,uDetail,uMicro,uRelief,uWet; uniform sampler2D uPaste;');
    f = sw(f, '#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>\n' + fc + LEAN_PARS);
    f = sw(f, '#include <color_fragment>', FCOLOR); f = sw(f, '#include <normal_fragment_maps>', FROUGH + FNORMAL);
    f = sw(f, '#include <lights_fragment_begin>', LEAN_LIGHT); f = sw(f, '#include <lights_fragment_maps>', ''); f = sw(f, '#include <lights_fragment_end>', ''); f = sw(f, '#include <aomap_fragment>', '');
    f = sw(f, '#include <opaque_fragment>', 'outgoingLight=clamp(outgoingLight,vec3(0.),vec3(9.));\n#include <opaque_fragment>');
    s.fragmentShader = f; m.userData.s = s;
  };
  m.customProgramCacheKey = () => 'pele-leve';
  return m;
}

export function makeSkin(U, lights) {
  if (BOOT.mobile) U.uPaintOn = uPaintOn;
  const cache = LEAN && BOOT.mobile && lights ? surfaceCache(U, FCOM, FCOLOR, uNz, uSH, lights) : null;
  const m = cache ? cachedSkin(U,cache,VDEF,FCOM,FCOLOR,uNz,false) : LEAN ? leanSkin(U) : fullSkin(U);
  const d = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); d.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VDEF).replace('#include <begin_vertex>', 'vec3 dn=normal; vec3 transformed=position; deform(transformed,dn);'); };
  if (cache) {
    const dry = cachedSkin(U,cache,VDEF,FCOM,FCOLOR,uNz,true);
    cache.prepare = (r, skin) => {
      cache.update(r);
      skin.material = !uPaintOn.value && U.uArOn.value <= .01 ? dry : m;
    };
  }
  return { m, d, cache };
}

function fullSkin(U) {
  const m = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .5, metalness: 0, clearcoat: 1, clearcoatRoughness: .3, ior: 1.42, specularIntensity: .85 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uNz });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VDEF)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normal; vec3 defP=position; deform(defP,objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed=defP;');
    let f = s.fragmentShader;
    f = f.replace('#include <common>', '#include <common>\n').replace('#include <lights_physical_pars_fragment>', FCOM + T.ShaderChunk.lights_physical_pars_fragment.replace(/vec3 irradiance = dotNL \* directLight\.color;/, 'vec3 irradiance = dotNL * directLight.color; vec3 irrS = sssIrr(geometryNormal, directLight.direction, directLight.color);').replace(/reflectedLight\.directDiffuse \+= irradiance \* BRDF_Lambert/, 'reflectedLight.directDiffuse += irrS * BRDF_Lambert'));
    f = f.replace('#include <color_fragment>', FCOLOR).replace('#include <roughnessmap_fragment>', FROUGH).replace('#include <normal_fragment_maps>', FNORMAL)
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal=gCCN;').replace('#include <clearcoat_normal_fragment_maps>', '')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat=gFilm; material.clearcoatRoughness=gFilmR;')
      .replace('#include <lights_fragment_begin>', T.ShaderChunk.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\([\s\S]*?\)) : 1\.0;/g, 'directLight.color *= ( directLight.visible && receiveShadow ) ? sssShadow($1) : vec3(1.0);'))
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=mix(vec3(gAO),pow(vec3(gAO),vec3(.55,.9,1.)),gSSS); reflectedLight.indirectSpecular*=gAO*gAO; clearcoatSpecularIndirect*=gAO*gAO; clearcoatSpecularDirect*=mix(.25,1.,gAO); reflectedLight.directSpecular*=mix(.2,1.,gAO);');
    f = f.replace('#include <opaque_fragment>', 'outgoingLight=vec3(outgoingLight.r==outgoingLight.r?outgoingLight.r:0.,outgoingLight.g==outgoingLight.g?outgoingLight.g:0.,outgoingLight.b==outgoingLight.b?outgoingLight.b:0.); outgoingLight=clamp(outgoingLight,vec3(0.),vec3(9.));\n#include <opaque_fragment>');
    s.fragmentShader = f; m.userData.s = s;
  };
  return m;
}

// ---- pelos (sobrancelha, cílios, barba): fitas instanciadas voltadas para a câmera
export function hairGeo(seg = 5) { const g = new T.InstancedBufferGeometry(), p = [], id = []; for (let i = 0; i <= seg; i++) { p.push(-1, i / seg, 0, 1, i / seg, 0); if (i < seg) id.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); } g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(id); return g; }
export function makeHair(U, L) {
  return new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...U, ...L, uPx: U.uPx }, vertexShader: MORPH + /*glsl*/`
 attribute vec3 iP,iD,iB,iE,iC; attribute vec4 iS; attribute float iV; uniform float uPx; varying vec3 vT,vC,vP,vB; varying float vA,vt,vs;
 void main(){ float t=position.y; vec3 off=morphD(int(iV+.5))*pinK(iP)+iE*(iP.x>0.?uEyeO.x:uEyeO.y); float L=iS.x; vec3 q=iP+off+(iD*t+iB*t*t)*L; vec3 tg=normalize(iD+iB*2.*t);
  vec4 mv=modelViewMatrix*vec4(q,1.); vec3 T=normalize((modelViewMatrix*vec4(tg,0.)).xyz); vec3 sd=normalize(cross(T,-normalize(mv.xyz))+vec3(1e-5)); float px=-mv.z*uPx; float w=iS.y*(1.-pow(t,2.2)*.85); float ww=max(w,px*.62); vA=clamp(w/ww,0.,1.); vA=pow(vA,.72); mv.xyz+=sd*position.x*ww; vT=T; vC=iC; vP=mv.xyz; vt=t; vs=position.x; vB=normalize((modelViewMatrix*vec4(iP-vec3(0.,0.,-2.),0.)).xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: /*glsl*/`
 uniform vec3 uKeyD,uFillD; uniform vec3 uKeyC,uFillC,uAmbC; varying vec3 vT,vC,vP,vB; varying float vA,vt,vs;
 void main(){ vec3 V=-normalize(vP),T=normalize(vT); vec3 Lk=normalize((viewMatrix*vec4(uKeyD,0.)).xyz),Lf=normalize((viewMatrix*vec4(uFillD,0.)).xyz); float a=dot(T,Lk),b=dot(T,Lf); float d1=sqrt(max(0.,1.-a*a))*(.35+.65*max(0.,dot(vB,Lk))),d2=sqrt(max(0.,1.-b*b))*(.4+.6*max(0.,dot(vB,Lf)));
  float s1=pow(max(0.,sqrt(1.-a*a)*sqrt(max(0.,1.-dot(T,V)*dot(T,V)))-a*dot(T,V)),60.); vec3 c=vC*(uKeyC*d1*.32+uFillC*d2*.32+uAmbC*.75)+uKeyC*s1*.035*(.4+.6*max(0.,dot(vB,Lk)))+vC*uKeyC*s1*.12; c*=mix(.62,1.,vt); gl_FragColor=vec4(c,vA*(1.-smoothstep(.7,1.,abs(vs))*.5)*smoothstep(1.,.86,vt));${BOOT.fx ? '' : '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'} }` });
}
// ---- tecido/gorro
// ambiente por SH num MeshLambert (tecidos e touca do lite 2); 'sheen' imita o brilho rasante do tecido
export function leanEnv(s, sheen) {
  s.uniforms.uSH = uSH; s.uniforms.uEnvI = uEnvI;
  s.fragmentShader = s.fragmentShader.replace('#include <lights_lambert_pars_fragment>', '#include <lights_lambert_pars_fragment>\n' + ENV)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n { vec3 ir=envIrr(normal); float nv=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.); reflectedLight.indirectDiffuse+=ir*BRDF_Lambert(diffuseColor.rgb); reflectedLight.indirectSpecular+=ir*(.012+${sheen.toFixed(3)}*nv*nv*nv); }`);
}
export function makeCap(U) { const m = LEAN ? new T.MeshLambertMaterial({ color: 0xf4f7f9, transparent: true, side: T.DoubleSide, depthWrite: true, forceSinglePass: true, vertexColors: true }) : new T.MeshPhysicalMaterial({ color: 0xf4f7f9, roughness: .72, transparent: true, side: T.DoubleSide, depthWrite: true, forceSinglePass: !!LITE, sheen: .4, sheenRoughness: .5, vertexColors: true });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRs;varying vec2 vCu;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRs=position;vCu=uv;');
    s.uniforms.uNz = uNz; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRs;varying vec2 vCu;' + NOISE_LOD).replace('#include <color_fragment>', `
   float fold=vColor.r; float fib=vn(vRs*vec3(26.,26.,26.))*.5+vn(vRs*61.)*.5; vec2 dt=fract(vCu*vec2(420.,120.))-.5; float dot_=smoothstep(.34,.2,length(dt*vec2(1.,.9)));
   float ndv=abs(dot(normalize(vViewPosition),normalize(vNormal))); float al=.15+.30*(1.-ndv)+.24*fold+.14*(fib-.5)+dot_*.07; al=mix(al,.97,vColor.g); diffuseColor.a=clamp(al,0.,1.); diffuseColor.rgb*=mix(.86,1.05,fold)*(.94+.1*fib);`)
      .replace('#include <normal_fragment_maps>', `{ float e=.02; vec3 q=vRs*26.; normal=normalize(normal+(viewMatrix*vec4(vn(q+vec3(.5,0.,0.))-vn(q),vn(q+vec3(0.,.5,0.))-vn(q),0.,0.)).xyz*.35); }`); if (LEAN) leanEnv(s, .06); }; m.customProgramCacheKey = () => 'touca' + BOOT.lite; return m; }
// ---- material extraído: cera úmida translúcida
export function makeSebum(extra = {}, off) { const m = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: .34, clearcoat: .75, clearcoatRoughness: .18, ior: 1.45, ...extra });
  m.onBeforeCompile = (s) => { if (off) s.uniforms.uOff = off; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRs;' + (off ? 'uniform vec3 uOff[100];' : '')).replace('#include <begin_vertex>', '#include <begin_vertex>\nvRs=position;' + (off ? `transformed+=uOff[gl_VertexID/${off.vps}];` : ''));
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRs;' + NOISE).replace('#include <color_fragment>', '#include <color_fragment>\n float sg=fbm(vRs*34.); diffuseColor.rgb*=.84+.32*sg;')
      .replace('#include <normal_fragment_maps>', '{ vec3 q=vRs*30.; float a=fbm(q); normal=normalize(normal-(viewMatrix*vec4(fbm(q+vec3(.35,0.,0.))-a,fbm(q+vec3(0.,.35,0.))-a,fbm(q+vec3(0.,0.,.35))-a,0.)).xyz*.9); }')
      .replace('#include <lights_physical_pars_fragment>', T.ShaderChunk.lights_physical_pars_fragment.replace(/reflectedLight\.directDiffuse \+= irradiance \* BRDF_Lambert/, 'vec3 wr=vec3(.55,.42,.28); vec3 wi=clamp((dot(geometryNormal,directLight.direction)+wr)/(1.+wr),0.,1.); reflectedLight.directDiffuse += wi * directLight.color * BRDF_Lambert')); }; m.customProgramCacheKey = () => 'seb' + (off ? 1 : 0); return m; }
