window.FRAG = `#version 300 es
precision highp float; precision highp sampler2DArray;
out vec4 O;
uniform vec2 uRes; uniform vec3 uCam, uF, uR, uU; uniform float uTan, uTime, uAlt, uNight, uFog, uReady, uFlash, uDim; uniform vec2 uDrag;
uniform sampler2DArray uL; uniform sampler2D uGlobe, uClouds, uNightTex;
const float PI=3.14159265, RE=6378137., W0=600., LAT=${41.8243 * Math.PI / 180}, LON=${12.5696 * Math.PI / 180};
const vec3 SUN=normalize(vec3(-.8,.12,.5));
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
float fb3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}

vec3 stars(vec3 d){
  vec3 c=vec3(0);vec3 a=abs(d);vec2 u;float f;
  if(a.x>a.y&&a.x>a.z){u=d.yz/a.x;f=d.x>0.?1.:2.;}else if(a.y>a.z){u=d.xz/a.y;f=d.y>0.?3.:4.;}else{u=d.xy/a.z;f=d.z>0.?5.:6.;}
  for(int i=0;i<2;i++){float s=i==0?46.:110.;vec2 g=u*s+f*31.7,id=floor(g);float r=h21(id+f);
    if(r>.86){vec2 o=.25+.5*vec2(h21(id+3.1),h21(id+8.7));float b=pow((r-.86)/.14,5.);
      float px=2.*uTan/uRes.y*s,q=length(fract(g)-o),w=max(px*.75,.022+.03*b);
      c+=mix(vec3(1,.82,.66),vec3(.7,.83,1),h21(id+5.5))*(.16+1.5*b)*exp(-q*q/(w*w))*(i==0?1.:.55);}}
  float m=exp(-pow(dot(d,normalize(vec3(.45,.7,-.35)))*3.4,2.));
  c+=m*pow(fb3(u*3.+f*9.),2.6)*vec3(.17,.14,.2);
  return c;}

vec4 lev(float k,vec2 m,vec2 gx,vec2 gy){float w=W0*exp2(k);vec2 s=vec2(1./w,-.5/w);
  return textureGrad(uL,vec3(m*s+.5,k),gx*s,gy*s);}

vec3 fogCol(vec2 p,float t){
  p+=uDrag*.12;
  vec2 q=vec2(fbm(p*1.1+vec2(0,t*.05)),fbm(p*1.1+vec2(5.2,-t*.04)));
  vec2 r=p+1.5*(q-.5);
  float f=fbm(r*1.25+vec2(t*.03,-t*.045)),g=fb3(r*2.2-vec2(t*.05,0)+9.);
  float body=exp(-dot((r-vec2(-.05,.12))*vec2(1.05,.72),(r-vec2(-.05,.12))*vec2(1.05,.72))*1.5);
  float st=dot(r-vec2(.42,-.5),normalize(vec2(.62,-.78)));
  float streak=exp(-st*st*9.)*smoothstep(.2,.7,f+.18)*smoothstep(-.9,.5,r.x+r.y*.3+.5);
  vec3 c=vec3(.012,.012,.035);
  c=mix(c,vec3(.27,.09,.5),smoothstep(.02,.5,body)*(.55+.6*g));
  c=mix(c,vec3(.93,.16,.42),smoothstep(.3,.95,body*(.65+f*.9)));
  c=mix(c,vec3(1.,.36,.26),smoothstep(.5,.74,f)*body*1.1);
  c+=vec3(.85,.8,.2)*pow(smoothstep(.52,.82,g*.6+f*.5),2.)*body*.7;
  c+=vec3(.0,.62,.74)*streak*.95+vec3(.05,.2,.75)*exp(-st*st*2.2)*.32*g;
  c*=.5+.75*smoothstep(.22,.7,f);
  return c;}

void main(){
  vec2 p=(2.*gl_FragCoord.xy-uRes)/uRes.y;
  vec3 d=normalize(uF+uTan*(p.x*uR+p.y*uU)),c=vec3(0);
  if(uFog<.995){
    float cc=dot(uCam,uCam)+2.*uCam.z,b=dot(uCam,d)+d.z,disc=b*b-cc;
    float tca=-b; vec3 mid=uCam+vec3(0,0,1)+d*max(tca,0.); float gap=length(mid)-1.;
    bool hit=disc>0.&&b<0.;
    vec2 m=vec2(0),ll=vec2(LON,LAT);vec3 pos=vec3(0),n=vec3(0,0,1);
    if(hit){
      float t=cc/(-b+sqrt(disc));pos=uCam+d*t;n=normalize(pos+vec3(0,0,1));
      float s0=sin(LAT),c0=cos(LAT),X=(1.+pos.z)*c0-pos.y*s0,rho=length(vec2(X,pos.x));
      float dl=atan(pos.x,X),dp=atan(pos.y-s0*pos.x*pos.x/(rho+X+1e-9),((1.+pos.z)*s0+pos.y*c0)*s0+rho*c0);
      float ds=2.*cos(LAT+dp*.5)*sin(dp*.5),sp=clamp(s0+ds,-.99999,.99999),v=clamp(ds/(1.-sp*s0),-.99999,.99999);
      float at=abs(v)<.02?v*(1.+v*v/3.):.5*log((1.+v)/(1.-v));
      m=vec2(dl,at)*RE;ll=vec2(LON+dl,LAT+dp);
    }
    vec2 gx=dFdx(m),gy=dFdy(m),lx=dFdx(ll),ly=dFdy(ll);
    if(abs(lx.x)>PI)lx.x-=sign(lx.x)*2.*PI; if(abs(ly.x)>PI)ly.x-=sign(ly.x)*2.*PI;
    vec2 guv=vec2(ll.x/(2.*PI)+.5,.5-ll.y/PI),gs=vec2(.5/PI,-1./PI);
    float dayl=dot(n,SUN);
    if(hit){
      vec3 g=textureGrad(uGlobe,guv,lx*gs,ly*gs).rgb;
      float kc=log2(max(max(abs(m.x)*2.,abs(m.y))/W0,1e-6))+1.;
      float foot=min(length(gx),length(gy)),kp=log2(max(foot/(W0/1024.),1e-6));
      float L=max(max(kc,kp),0.);
      if(L<13.&&uReady>.5){float a=floor(L),fr=smoothstep(.62,1.,fract(L));
        vec3 e=lev(a,m,gx,gy).rgb;if(fr>0.)e=mix(e,lev(min(a+1.,13.),m,gx,gy).rgb,fr);
        g=mix(e,g,smoothstep(12.,13.,L));}
      g=mix(vec3(dot(g,vec3(.3,.59,.11))),g,.88);g=pow(g,vec3(1.4));g=g*1.55/(1.+g*.8);                      // Kontrast
      float hi=smoothstep(.012,.12,uAlt);            // 1 = Weltraum
      vec3 v=-d;
      vec2 cu=guv+vec2(.055+uTime*.00012,0.);
      float cl=textureGrad(uClouds,cu,lx*gs,ly*gs).r,sh=textureLod(uClouds,cu+vec2(-.004,.001),1.).r;
      float cv=smoothstep(.02,.35,uAlt);cl=smoothstep(.3,1.,cl)*.8*cv;sh=smoothstep(.3,1.,sh);
      g*=1.-.45*sh*cv;
      float lit=mix(1.,smoothstep(-.08,.42,dayl)*1.12,hi);
      vec3 warm=mix(vec3(1),mix(vec3(1.,.5,.28),vec3(1),smoothstep(.0,.4,dayl)),hi);
      g=mix(g,vec3(.94,.96,1.),cl*.92)*lit*warm;
      g*=mix(1.2,1.,hi);
      vec3 nl=textureGrad(uNightTex,guv,lx*gs,ly*gs).rgb;
      g+=pow(nl,vec3(1.7))*vec3(1.5,1.1,.7)*1.7*(1.-smoothstep(-.12,.12,dayl))*(1.-cl*.8)*hi;
      float fres=pow(1.-max(dot(n,v),0.),2.6);
      g=mix(g,vec3(.26,.52,1.)*(.12+lit),fres*.8*smoothstep(.0008,.05,uAlt));
      g=mix(g,vec3(.5,.64,.82),.13*smoothstep(.0,.006,uAlt)*(1.-hi));
      // Nacht und Neonwelle am Boden
      if(uNight>0.){
        float lum=dot(g,vec3(.3,.55,.15)),r=length(m)/1.341;
        vec3 ni=mix(vec3(.004,.007,.03),vec3(.16,.2,.62),lum*1.15)+vec3(.85,.14,.4)*pow(lum,2.)*.7;
        float gl=exp(-r*r/90000.);
        ni+=(vec3(1.,.18,.42)*gl+vec3(.0,.5,.7)*exp(-r/900.)*.28)*(.25+lum*1.5);
        ni*=1.+1.1*smoothstep(.0002,.0012,uAlt);
        g=mix(g,ni,uNight);}
      c=g;
    }else{
      c=stars(d)*(1.-exp(-max(gap,0.)*60.)*.7);
    }
    // Atmosphaerensaum
    if(uAlt>.02&&(tca>0.)){vec3 mn=normalize(mid);float sl=smoothstep(-.35,.5,dot(mn,SUN));
      float gw=hit?0.:exp(-max(gap,0.)*34.)*.85+exp(-max(gap,0.)*9.)*.13;
      c+=mix(vec3(.9,.4,.22),vec3(.22,.5,1.),smoothstep(-.1,.35,dot(mn,SUN)))*gw*sl;}
    // zwei Wolkendecken, durch die die Kamera faellt
    for(int i=0;i<1;i++){
      float zc=9500./RE;
      if(d.z<-.02){float dz=uAlt-zc;
        if(dz>0.){vec2 q=(uCam.xy+d.xy*(dz/-d.z))*RE/(i==0?5200.:2300.)+float(i)*17.;
          float f=fbm(q+uTime*.02),a=smoothstep(.62,.9,f)*(1.-smoothstep(.004,.016,uAlt));
          a*=smoothstep(0.,.00012,dz);
          c=mix(c,vec3(.93,.95,1.)*(.72+.4*f),a*.6);}
        float near=exp(-pow(dz/.0002,2.));
        if(near>.01){float f=fbm(p*1.3+vec2(uTime*.6,uAlt*3000.)+float(i)*5.);c=mix(c,vec3(.88,.91,.97)*(.7+.35*f),near*.55*smoothstep(.34,.8,f));}}}
  }
  c*=1.-uDim;
  if(uFog>0.){
    vec3 fc=fogCol(p,uTime);
    float e=fb3(p*1.7+vec2(uTime*.12,-uTime*.2)),a=smoothstep(0.,.45,uFog*1.5-e*.8-.12*length(p));
    c=mix(c,fc,uFog>=.995?1.:a);
  }
  c+=uFlash*vec3(1.,.4,.6);
  c*=1.-.16*dot(p,p)*.6;
  c=c/(1.+max(c-.75,0.)*.55);
  c+=(h21(gl_FragCoord.xy+fract(uTime)*61.)-.5)*(.018+.045*uFog);
  O=vec4(c,1);
}`;

// Zoom-Unschaerfe: tastet jedes Pixel entlang der Flugrichtung ab, die Mitte bleibt scharf
window.BLUR = `#version 300 es
precision highp float; out vec4 O; uniform sampler2D uTex; uniform vec2 uRes; uniform float uAmt;
float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec2 uv=gl_FragCoord.xy/uRes,d=uv-.5; float r=length(d*vec2(uRes.x/uRes.y,1.)),a=uAmt*smoothstep(.1,.55,r),j=h(gl_FragCoord.xy);
  vec3 c=vec3(0); float w=0.;
  for(int i=0;i<14;i++){float t=(float(i)+j)/14.,k=1.-.55*t; vec2 q=.5+d*(1.-a*t);
    c+=k*vec3(texture(uTex,.5+(q-.5)*(1.-a*.07)).r,texture(uTex,q).g,texture(uTex,.5+(q-.5)*(1.+a*.05)).b); w+=k;}
  O=vec4(c/w,1);
}`;
