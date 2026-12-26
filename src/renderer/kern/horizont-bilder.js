// Kontor – Oberfläche „Horizont“: Bildprogramme (GLSL) für Seide, Laserkanten, schwarzes Loch und das räumliche K.
// Übertragen aus docs/entwuerfe/startseite-material.html; Erklärung in docs/GRAFIK.md.
export const GEMEINSAM = `#version 300 es
precision highp float;
out vec4 aus;
uniform float t; uniform vec2 res; uniform vec2 maus; uniform float mode,glanz;
#define HIMMEL (mode>.5&&mode<1.5)
#define HELL (mode>1.5&&mode<2.5)
#define NACHT (mode>2.5)
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
/* Fotostudio aus Lichtflächen: das, was Metall und Glas spiegeln */
vec3 studio(vec3 d,float rau){
  float w=.03+rau*.35; vec3 c=mix(vec3(.05,.035,.09),vec3(.20,.16,.30),smoothstep(-.6,.9,d.y));
  c+=vec3(.95,.93,.92)*smoothstep(.1,1.,d.z)*smoothstep(-.75,.55,d.y)*.95; if(HELL)c=c*.75+mix(vec3(.42,.38,.40),vec3(1.05,1.02,1.03),smoothstep(-.6,.5,d.y))*.55;
  if(HIMMEL)c=mix(vec3(.20,.20,.15),vec3(.50,.62,.84),smoothstep(-.12-rau,.12+rau,d.y));
  float a=atan(d.x,d.z);
  float oben=smoothstep(.42-w,.42+w,d.y)*(1.-smoothstep(.86-w,.86+w,d.y));
  c+=vec3(2.3,2.2,2.1)*oben*smoothstep(1.15+w,1.15-w,abs(a+.45));
  c+=vec3(1.9,1.8,2.2)*smoothstep(.13+w,.13-w,abs(a-1.05))*smoothstep(.75+w,.75-w,abs(d.y));
  c+=vec3(.9,.55,1.7)*smoothstep(.10+w,.10-w,abs(a+1.55))*smoothstep(.7+w,.7-w,abs(d.y));
  if(glanz!=0.)c+=vec3(5.2,4.9,5.6)*smoothstep(.16+w,0.,abs(a+d.y*.5-glanz))*smoothstep(-.7,.2,d.z);
  c+=vec3(.55,.42,.32)*smoothstep(-.35+w,-.35-w,d.y)*.7;
  return c;}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
/* Schwarzes Loch: Lichtstrahlen werden wirklich gebogen, die Scheibe dreht sich */
vec4 singularitaet(vec2 uv,float zeit){
  float ne=.20; vec3 ro=vec3(0.,9.*sin(ne),-9.*cos(ne)); vec3 vor=normalize(-ro),re=vec3(1,0,0),ob=cross(vor,re); float ro2=.18; uv=mat2(cos(ro2),sin(ro2),-sin(ro2),cos(ro2))*uv;
  vec3 v=normalize(vor*1.25+re*uv.x+ob*uv.y),p=ro; vec3 hv=cross(p,v); float h=dot(hv,hv); vec3 c=vec3(0.); float a=0.,nah=99.; int quer=0;
  for(int i=0;i<150;i++){ float r=length(p); if(r<1.){a=1.;break;} if(r>13.&&dot(p,v)>0.)break; nah=min(nah,r); float dt=clamp(r*.085,.03,.9); v+=-1.5*h*p/pow(r,5.)*dt; vec3 n=p+v*dt;
    if(p.y*n.y<0.&&++quer<3){ vec3 x=mix(p,n,p.y/(p.y-n.y)); float d=length(x.xz); if(d>2.3&&d<7.2){ float w=atan(x.z,x.x)+zeit*7./pow(d,1.5); float g=.45+.85*fbm(vec2(d*3.2,3.*cos(w)+9.))*fbm(vec2(d*9.,3.*sin(w)+4.))*2.6;
        float dop=1.+.62*x.x/d; float t2=smoothstep(2.3,6.6,d); vec3 f=mix(vec3(1.7,1.25,.85),mix(vec3(1.15,.45,1.7),vec3(.28,.10,.85),t2),smoothstep(0.,.42,t2)); float st=smoothstep(2.3,2.6,d)*smoothstep(7.2,4.4,d);
        c+=(1.-a)*f*g*st*dop*dop*1.25; a+=(1.-a)*st*.72; } }
    p=n; }
  c+=vec3(1.3,1.1,1.6)*exp(-abs(nah-1.5)*22.)*.7*(1.-a*.6); return vec4(c,a);}
`;
export const GRUND = `uniform float sk; uniform int nR; uniform vec4 R[16]; uniform vec4 M[16]; uniform int nO; uniform vec4 O[12]; uniform vec4 wurf;
float kasten(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
/* Gewebe: weiche Falten, darauf haarfeine Fäden, dazwischen einzelne Goldfäden */
vec3 fasern(vec2 P,float weich){
  vec2 p=P/900.; p=mat2(.94,.34,-.34,.94)*p; float T=t*.11;
  float w=.16*sin(p.x*2.1+T*1.7)+.07*sin(p.x*4.7-T*2.3+p.y*2.)+.03*sin(p.x*9.+T*2.9+p.y*5.);
  float u=p.y+w;
  float f=u*4.6+1.1*sin(p.x*1.2+T)+.45*sin(u*2.6-T*1.3);
  float hoehe=sin(f)+.25*sin(f*2.1+p.x*1.6+T);
  float neig=cos(f)+.45*cos(f*2.1+p.x*1.6+T);
  float faden=ns(vec2(p.x*5.+u*3.,u*900.*sk*.42)); float faser=ns(vec2(p.x*26.,u*900.*sk*.21));
  float z=((faden-.5)*.8+(faser-.5)*.45)*(1.-weich);
  float l=.5+.5*neig/1.45+(maus.y-.5)*.12; float glanz=pow(clamp(l,0.,1.),mix(5.,2.2,weich)); float tal=smoothstep(.1,-1.3,hoehe);
  vec3 c;
  if(HELL){ c=mix(vec3(.80,.755,.80),vec3(.945,.92,.915),smoothstep(-.1,1.,l)); c=mix(c,vec3(.72,.65,.83),tal*.38); c+=glanz*vec3(.10,.095,.085); c*=1.+z*.085; }
  else { c=mix(vec3(.003,.002,.007),vec3(.070,.018,.215),smoothstep(-1.1,1.25,hoehe)); float g2=pow(clamp(l,0.,1.),mix(16.,4.,weich)),g3=pow(clamp(1.-l,0.,1.),mix(12.,4.,weich)); c+=glanz*vec3(.26,.10,.62)*(1.+z*1.5)+g2*vec3(.62,.40,1.05)*(.75+z*1.6)+g3*vec3(.42,.06,.46)*(.5+z); c*=1.+z*.6; }
  /* wenige haarfeine Goldfäden, nur dort hell, wo Licht auf sie fällt */
  for(int i=0;i<3;i++){float k=float(i); float uu=u-(.10+k*.36+.02*sin(p.x*(2.+k)+k*2.+T*2.));
    float g=smoothstep(1.15,.25,abs(uu)*900.)*(1.-weich); float gl=pow(.5+.5*sin(p.x*4.+k*1.9+T*3.),3.);
    c=HELL?mix(c,vec3(.74,.52,.20),g*(.18+.6*gl)):c+g*vec3(1.,.72,.34)*(.10+.75*gl);}
  return c;}
vec3 himmel(vec2 P,float weich){
  vec2 s=res/sk; float y=P.y/s.y; vec2 p=P/760.;
  vec3 c=mix(vec3(.07,.22,.62),vec3(.55,.76,.98),smoothstep(-.05,.85,y));
  vec2 so=vec2(s.x*.80,s.y*.13); float ds=length(P-so)/s.y; c+=vec3(1.,.82,.5)*(.35*exp(-ds*4.)+1.6*exp(-ds*ds*900.));
  vec2 q=vec2(p.x*1.15-t*.012,p.y*2.1); q+=.35*vec2(fbm(q*1.3+t*.01),fbm(q*1.3+4.));
  float w=fbm(q*1.7); float w2=fbm(q*1.7+vec2(.10,-.16)); float d=smoothstep(.47,.74,w);
  vec3 wo=mix(vec3(.60,.66,.80),vec3(1.12,1.06,1.),clamp(.55+(w-w2)*4.5,0.,1.)); c=mix(c,wo,d*.95);
  float bo=s.y*.70;
  if(P.y>bo-150.){
    c=mix(c,mix(vec3(.17,.30,.06),vec3(.05,.12,.02),clamp((P.y-bo)/(s.y-bo),0.,1.)),smoothstep(bo-10.-90.*weich,bo+26.+90.*weich,P.y));
    float scharf=smoothstep(.8,.35,weich); if(scharf>0.)for(int l=0;l<12;l++){ float L=float(l)/11.; float fuss=mix(bo+18.,s.y+70.,L*L*.75+.25*L); float gr=mix(.42,2.1,L);
      if(P.y>fuss||P.y<fuss-125.*gr)continue; float ab=8.*gr; float x0=floor(P.x/ab);
      for(int j=-4;j<=4;j++){ float id=x0+float(j); float r=h1(id*1.37+float(l)*19.7),r2=h1(id*3.1+float(l)*7.3);
        float hh=(52.+68.*r)*gr; float v=(fuss-P.y)/hh; if(v<0.||v>1.)continue;
        float wind=sin(t*.9+id*ab*.006+float(l))*.5+.5*sin(t*1.7+r*6.+id*ab*.013);
        float cx=(id+.5+(r2-.5)*.9)*ab+((r2-.5)*52.+wind*15.)*gr*v*v; float br=(2.5+1.4*r)*gr*(1.-v*v);
        float dx=(P.x-cx)/br; float a=smoothstep(1.,1.-1.3/(br*sk+.3),abs(dx)); if(a<=0.)continue;
        vec3 g=mix(vec3(.035,.13,.012),vec3(.36,.58,.07),v*(.55+.45*r)); g*=mix(1.,.62,smoothstep(-.1,.25,dx)*.8); g+=vec3(.42,.42,.10)*pow(v,3.)*smoothstep(.15,-.5,dx);
        g=mix(g,vec3(.55,.70,.62),(1.-L)*.28); c=mix(c,g,a*scharf); } } }
  return c;}
vec3 nacht(vec2 P){ vec2 s=res/sk; float o=length((P-vec2(s.x*.62,-s.y*.1))/s.y),u=length((P-vec2(s.x*.05,s.y*1.1))/s.y); return vec3(.012,.010,.018)+vec3(.14,.06,.30)*exp(-o*2.1)+vec3(.07,.03,.17)*exp(-u*2.3); }
vec3 szene(vec2 P,float weich){ if(NACHT)return nacht(P); return HIMMEL?himmel(P,weich):fasern(P,weich);}
vec3 kugel(vec2 q,float m,vec2 P){ float z=sqrt(max(1.-dot(q,q),0.)); vec3 n=vec3(q.x,-q.y,z); vec3 v=vec3(0,0,1); vec3 r=reflect(-v,n); float fr=pow(1.-z,4.);
  if(m<1.5){float s=ns(vec2(atan(q.y,q.x)*40.,length(q)*3.))*.03;return film(studio(r,.10+s)*vec3(1.,.70,.27)*1.05+fr*.3);}
  if(m<2.5)return film(studio(r,.05)*vec3(.93,.93,.97)+fr*.3);
  vec3 f=m<3.5?vec3(.36,.16,.80):m<4.5?vec3(.72,.07,.13):vec3(.05,.50,.28);
  vec3 innen=szene(P-q*z*38.,1.)*(HELL?f*.55:HIMMEL?f*.7:.35+f*1.4)+f*(.14+1.35*pow(max(dot(n,normalize(vec3(.45,-.75,.35))),0.),2.2));
  return film(innen+studio(r,.03)*(.05+.95*fr)*.9);}
void main(){
  vec2 P=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/sk; int tr=-1; float D=1e5,sch=0.;
  for(int i=0;i<nR;i++){float d=kasten(P-R[i].xy,R[i].zw,M[i].x); if(d<1.){tr=i;D=d;} if(M[i].y<.5){float ds=kasten(P-R[i].xy-vec2(0,14),R[i].zw,M[i].x);sch=max(sch,exp(-max(ds,0.)/16.));}}
  float ws=0.; if(wurf.z>0.){ float co=cos(wurf.w),si=sin(wurf.w); vec2 q=P-wurf.xy-vec2(wurf.z*.16,wurf.z*.30); vec2 b=vec2(wurf.z*(.40*abs(co)+.09*abs(si)),wurf.z*.40); q.x+=q.y*.10; ws=1.-smoothstep(-wurf.z*.10,wurf.z*.20,kasten(q,b,min(b.x,wurf.z*.15))); }
  vec3 c=vec3(0.); float a=0.;
  if(tr<0||D>-1.||M[tr].y>.5){
    /* unter einem Metallknopf liegt Glas, sonst der freie Hintergrund */
    c=szene(P,0.)*(1.-(HELL?vec3(.17,.18,.13):vec3(.42))*sch); if(!HELL&&!HIMMEL){ float na=1e5; for(int i=0;i<nR;i++)if(M[i].y<.5)na=min(na,kasten(P-R[i].xy,R[i].zw,M[i].x)); float fa=ns(vec2(P.x*.02,P.y*sk*.42)); c+=vec3(.34,.12,.86)*exp(-max(na,0.)/15.)*(.05+.42*fa*fa); } }
  if(tr>=0){ vec4 b=R[tr]; vec4 m=M[tr]; vec2 e=vec2(.5,0); vec2 q=P-b.xy; a=clamp(.5-D*sk,0.,1.);
    vec2 n=normalize(vec2(kasten(q+e.xy,b.zw,m.x)-kasten(q-e.xy,b.zw,m.x),kasten(q+e.yx,b.zw,m.x)-kasten(q-e.yx,b.zw,m.x))+1e-5);
    vec2 li=normalize(vec2(-.45,-.85)+(maus-.5)*1.3); vec3 g;
    if(m.y<.5){ float k=smoothstep(-14.,0.,D); float kr=HELL?16.:26.; k=smoothstep(-kr,0.,D); vec2 br=n*k*k*(HELL?30.:54.); float we=1.-k*k*.6; g=szene(P-br,we); if(k>.02){ g.r=szene(P-br*.72,we).r; g.b=szene(P-br*1.30,we).b; }
      vec3 ton=HELL?vec3(.985,.975,.985):vec3(.030,.024,.050); float dicht=HELL?.62:HIMMEL?.68:.50; g=mix(g,HELL||HIMMEL?ton:vec3(.012,.009,.022),dicht+(HELL||HIMMEL?0.:.10)-.22*k*k);
      float lt=max(dot(n,li),0.),lg=max(dot(n,-li),0.),fein=smoothstep(-1.5,-.8,D),innen=smoothstep(-3.2,-1.6,D)*(1.-fein);
      if(HELL){ g=mix(g,vec3(1.),fein*(.55+.45*lt)); g*=1.-fein*lg*.16-innen*(.03+.10*lg); }
      else { g+=vec3(.36,.13,.92)*(k*k*.07+k*k*k*k*.20)*(HIMMEL?.35:1.); g+=fein*(vec3(.09)+vec3(.62,.60,.66)*pow(lt,2.)+vec3(.30,.26,.40)*pow(lg,3.)); g*=1.-innen*.14; }
      g+=(HELL?.02:.022)*smoothstep(0.,1.,(-q.y/b.w)*.5+.5);
    } else { vec2 v=q/b.zw; float bv=smoothstep(-2.6,-.4,D); float st=ns(vec2(P.x*.035,P.y*sk*.9))-.5+.5*(ns(vec2(P.x*.16,P.y*sk*.55))-.5);
      vec3 nn=normalize(vec3(v.x*.16+n.x*bv*.9+(maus.x-.5)*.25,-v.y*.17-n.y*bv*.9+st*.07+.10,1.));
      vec3 f=m.y<1.5?vec3(1.,.76,.40):vec3(.90,.90,.94); g=film(studio(reflect(vec3(0,0,-1),nn),.45)*f*.62+f*(.30-v.y*.07+st*.10));
      /* der Knopf liegt auf einer Glasfläche */
      c=(HELL?mix(szene(P,1.),vec3(.985,.975,.985),.62)*.80:mix(szene(P,1.),vec3(.03,.024,.05),HIMMEL?.68:.46)*.6); }
    c=mix(c,g,a); }
  for(int i=0;i<nO;i++){ vec4 o=O[i]; vec2 q=(P-o.xy)/o.z; float l=length(q);
    c*=1.-(HELL?.20:.40)*exp(-pow(length((q-vec2(.05,.95))*vec2(1.,2.4)),2.)*2.2)*step(1.,l);
    float ab=clamp((1.-l)*o.z*sk+.5,0.,1.); if(ab>0.)c=mix(c,kugel(q*min(1.,.999/max(l,.001)),o.w,P),ab); }
  if(wurf.z>0.){ c*=1.-(HELL?vec3(.42,.46,.34):vec3(.80,.84,.72))*ws; c+=(HELL?vec3(0.):vec3(.20,.08,.46))*exp(-pow(length(P-wurf.xy)/wurf.z,2.)*1.7)*(1.-ws); }
  c+=(h2(gl_FragCoord.xy+fract(t))-.5)/160.;
  aus=vec4(pow(clamp(c,0.,1.),vec3(HELL?1.:.92)),1.);
}
`;
export const LICHT = `uniform float sk,laser; uniform int nR,nL,nS; uniform vec4 R[16],F[16],L[16],S[8]; uniform vec3 C[16]; uniform float Z[8]; uniform vec4 loch; uniform float zug;
float kasten(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return min(max(q.x,q.y),0.)+length(max(q,0.))-r;}
/* Weg entlang des Randes, damit der Laserstrahl um die Karte läuft */
float rundweg(vec2 q,vec2 b){vec2 v=abs(q)/b;vec2 e=q/max(max(v.x,v.y),1e-3); if(v.y>=v.x)return q.y<0.?e.x+b.x:2.*b.x+2.*b.y+b.x-e.x; return q.x>0.?2.*b.x+e.y+b.y:4.*b.x+2.*b.y+b.y-e.y;}
void main(){
  vec2 P=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/sk; vec3 li=vec3(0.); vec4 k=vec4(0.);
  if(laser>0.)for(int i=0;i<nR;i++){ vec2 q=P-R[i].xy,b=R[i].zw; float d=kasten(q,b,F[i].x); if(abs(d)>34.)continue; float s=rundweg(q,b);
    /* F: Eckradius, frei, Grundhelligkeit, Betonung. Die Kante steht immer still, unter der Maus wird sie nur heller. */
    float hoch=F[i].w;
    vec3 f=mix(vec3(.50,.26,1.),vec3(.88,.22,.86),.5+.5*sin(s*.006+R[i].x*.01));
    float kern=exp(-d*d*2.2),hof=exp(-abs(d)/2.6)*.30; hof*=smoothstep(34.,18.,abs(d));
    li+=laser*(f*(kern*.24+hof*.10)*(1.+hoch*2.4)*F[i].z); }
  for(int i=0;i<nL;i++){ vec2 q=(P-L[i].xy)/L[i].z; float l=length(q),h=L[i].w; if(l>7.)continue; vec3 f=C[i]; float r=L[i].z*sk;
    float ab=clamp((1.-l)*r+.5,0.,1.); if(ab>0.){ float ring=smoothstep(.72,.80,l); vec3 g=f*(.10+.05*(1.-l)); g+=f*h*(1.25-.75*l*l)+mix(f,vec3(1.),.75)*h*exp(-l*l*5.)*.9;
      vec2 gl=q-vec2(-.24,-.34); g+=vec3(.85)*exp(-dot(gl*vec2(1.,1.7),gl*vec2(1.,1.7))*26.)*(.42+.3*h);
      vec3 m=mix(vec3(.62,.60,.68),vec3(.13,.12,.16),smoothstep(-.8,.8,q.y))+f*h*.22; g=mix(g,m,ring); k=mix(k,vec4(g,1.),ab); }
    float da=max(l-1.,0.); li+=(1.-ab)*f*h*.55*exp(-da*2.4)*smoothstep(7.,4.,l)+ab*f*h*.8; }
  for(int i=0;i<nS;i++){ vec2 q=P-S[i].xy,b=S[i].zw; float e=Z[i]; float d=length(vec2(max(abs(q.x)-(b.x-b.y),0.),q.y))-b.y; if(d>30.)continue; vec3 f=vec3(.50,.24,1.); 
    float kx=mix(-1.,1.,e)*(b.x-b.y); float ab=clamp(-d*sk+.5,0.,1.);
    if(ab>0.){ float y=q.y/b.y; vec3 g=mix(HELL?vec3(.70,.67,.75):vec3(.015,.012,.024),HELL?vec3(.86,.84,.89):vec3(.085,.075,.115),y*.5+.5); 
      float roehre=exp(-y*y*2.4)*smoothstep(-b.x,-b.x+7.,q.x)*smoothstep(kx+3.,kx-5.,q.x)*e; roehre*=.93+.07*sin(q.x*.55-t*5.); g=mix(g,f*.62,e*.75); g+=f*roehre*1.15+vec3(1.)*exp(-y*y*16.)*roehre*.75;
      g+=vec3(.50)*smoothstep(-2.2,-.6,d)*smoothstep(.0,1.,y)*.55; g*=1.-.45*smoothstep(-3.5,-1.,d)*smoothstep(0.,-1.,y);
      vec2 kq=(q-vec2(kx,0.))/(b.y-2.5); float kl=length(kq); g*=1.-.45*exp(-max(kl-1.,0.)*5.)*(kq.y>-.3?1.:.6);
      float ka=clamp((1.-kl)*(b.y-2.5)*sk+.5,0.,1.); float w=atan(kq.y,kq.x); float dreh=pow(abs(cos(w-.95)),7.)*.55+pow(abs(cos(w+.75)),14.)*.24; float ril=(ns(vec2(kl*34.,2.))-.5)*.07;
      vec3 m=vec3(.53,.52,.57)+dreh*vec3(.52,.51,.54)+ril; m*=.92+.14*(-kq.y); float fase=smoothstep(.84,.90,kl); m=mix(m,mix(vec3(1.),vec3(.26,.25,.31),smoothstep(-.8,.7,kq.y)),fase); m+=f*e*smoothstep(.3,1.,kl)*smoothstep(.4,-1.,kq.x)*.55; g=mix(g,m,ka); k=mix(k,vec4(g,1.),ab); }
    li+=(1.-ab)*f*e*.45*exp(-max(d,0.)/3.)*smoothstep(30.,18.,d); if(ab>0.)li+=ab*f*e*exp(-pow(q.y/b.y,2.)*4.)*smoothstep(kx-6.,kx-14.,q.x)*1.5; }
  /* Beim Speichern: ein Bündel feiner Fäden zieht verdreht durchs Bild */
  if(zug>0.){ vec2 s=res/sk; float x=P.x/s.x,kopf=mix(-.12,1.95,zug),hin=kopf-x; float da=smoothstep(0.,.05,hin)*exp(-max(hin,0.)*3.4); float auf=smoothstep(.0,.35,hin);
    float mitte=.50+.13*sin(x*4.2-zug*3.+.6),amp=.035+.13*auf;
    for(int j=0;j<22;j++){ float J=float(j),ph=J*.2856; float w=x*6.4-zug*6.5+ph; float F=(P.y/s.y-mitte-amp*sin(w)*(.78+.22*sin(J*2.4)))*s.y; float d=abs(F)/max(length(vec2(dFdx(F),dFdy(F))),1e-4)/sk;
      float vorn=.45+.55*cos(w); vec3 f=j%7==3?vec3(1.,.66,.26):mix(vec3(.42,.16,1.),vec3(.86,.30,1.),.5+.5*sin(J*1.7)); float spitze=exp(-max(hin,0.)*16.);
      li+=da*(mix(f,vec3(1.),.25+.6*spitze)*exp(-d*d*2.4)*(.35+1.5*vorn+2.*spitze)); } }
  aus=k; licht=vec4(li,1.);
  if(loch.z>0.){ float z=loch.z; vec2 s=res/sk; float e=min(s.x,s.y); vec2 q=(P-loch.xy)/e; float l=length(q);
    float gr=smoothstep(0.,.22,z)*(1.-smoothstep(.66,.80,z)); gr=pow(gr,1.4); float dunkel=smoothstep(0.,.14,z)*(1.-smoothstep(.80,.93,z)); 
    aus=vec4(aus.rgb*(1.-dunkel*.95)+vec3(.010,.005,.024)*dunkel,mix(aus.a,1.,dunkel*.95)); licht.rgb*=1.-dunkel;
    if(gr>.004){ vec4 b=singularitaet(vec2(q.x,-q.y)*2.05/gr,t); aus.rgb=aus.rgb*(1.-b.a)+film(b.rgb*.95); aus.a=max(aus.a,b.a); licht.rgb+=b.rgb*.16; }
    /* Das Fadengewebe zwirbelt als Spirale ins Loch: vierzehn feine Fäden, die nach innen laufen */
    float zw=smoothstep(.10,.34,z)*(1.-smoothstep(.62,.76,z)); if(zw>.004&&l>.02&&l<1.25){ float lw=log(l),dreh=(atan(q.y,q.x)+2.3*lw+t*1.5)*14./6.28318; float n=mod(floor(dreh),14.); float d=abs(fract(dreh)-.5)*6.28318/14.*l*e/2.51;
      vec3 f=n==3.||n==10.?vec3(1.,.66,.26):mix(vec3(.42,.16,1.),vec3(.86,.30,1.),.5+.5*sin(n*1.7)); float zieht=.35+.65*smoothstep(.35,.8,ns(vec2(n*7.3,lw*2.2+t*1.4)));
      licht.rgb+=zw*zieht*mix(f,vec3(1.),.22)*(exp(-d*d*1.8)*.85+exp(-d*.45)*.10)*smoothstep(1.25,.55,l)*smoothstep(.10,.24,l); }
    float bl=exp(-pow((z-.805)*26.,2.)); vec3 g=(vec3(1.)*exp(-l*l*900.)*3.+vec3(.72,.50,1.)*exp(-l*15.)*1.5+vec3(.75,.55,1.)*exp(-abs(q.y)*220.)*exp(-abs(q.x)*4.)*1.4)*bl;
    float w=max(z-.80,0.)*8.; float wr=exp(-abs(l-w)*90.)+.3*exp(-abs(l-w)*18.); g+=vec3(.55,.32,1.)*wr*step(.80,z)*smoothstep(1.,.86,z)*1.2; licht.rgb+=g*2.2; }
}
`;
export const AB = `uniform sampler2D q; uniform vec2 px; uniform float auf;
void main(){ vec2 u=gl_FragCoord.xy/res; vec3 c=vec3(0.);
  if(auf<.5){ c=texture(q,u).rgb*4.; for(int i=0;i<4;i++){vec2 o=vec2(i%2,i/2)*2.-1.; c+=texture(q,u+o*px).rgb;} c/=8.; }
  else { for(int i=0;i<4;i++){vec2 o=vec2(i%2,i/2)*2.-1.; c+=texture(q,u+o*px).rgb*2.; vec2 k=i<2?vec2(o.x,0.):vec2(0.,o.x); c+=texture(q,u+k*px*2.).rgb;} c/=12.; }
  aus=vec4(c,1.); }
`;
export const MIX = `uniform sampler2D q,b,l; uniform float loch;
void main(){ vec2 u=gl_FragCoord.xy/res; vec4 k=texture(q,u); vec3 li=texelFetch(l,ivec2(gl_FragCoord.xy),0).rgb*.80+texture(b,u).rgb*.42;
  float M=max(li.r,max(li.g,li.b)); 
  if(HELL&&loch<=0.){ float a=clamp(M*.85,0.,1.); vec3 f=li/max(M,1e-3); f=mix(f*f,f,.35); aus=vec4(k.rgb+(1.-k.a)*f*a,k.a+(1.-k.a)*a); }
  else { li=1.-exp(-li*1.15); float a=max(li.r,max(li.g,li.b)); vec3 c=k.rgb+li*(1.-k.rgb*.8); aus=vec4(min(c,vec3(1.)),clamp(max(k.a,a),0.,1.)); }
}
`;
export const HELD = `uniform vec2 ort; uniform float gross,faden,sk,nah;
void main(){ vec2 p=(gl_FragCoord.xy-ort)/gross; vec4 b=vec4(0.); if(nah>0.)b=singularitaet(p*1.55,t*.8)*nah; /* nah: 0 = Loch fort, 1 = ganz da */ vec3 c=film(b.rgb*(mode>.5&&mode<1.5?.8:.92)); 
  float u=gl_FragCoord.x/res.x; float m=smoothstep(.16,.66,u); vec2 e=min(gl_FragCoord.xy,res-gl_FragCoord.xy)/res.y; m*=smoothstep(0.,.05,e.y); float a=max(b.a*.92,max(c.r,c.b)); aus=vec4(c*m,clamp(a,0.,1.)*m);
  /* Server-Animation: feine Lichtfäden ziehen langsam und verdreht durchs Banner, hinter dem schwarzen Loch hindurch */
  if(faden>0.){ vec2 s=res/sk,P=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/sk; float x=P.x/s.x,kopf=mix(-.10,1.55,faden),hin=kopf-x; float da=smoothstep(0.,.10,hin)*smoothstep(.62,.12,hin); vec3 li=vec3(0.);
    float mitte=.50+.10*sin(x*5.+.6),amp=.13+.16*(.5+.5*sin(x*3.1+faden*2.));
    for(int j=0;j<18;j++){ float J=float(j); float w=x*9.-faden*5.+J*.349; float F=(P.y/s.y-mitte-amp*sin(w)*(.78+.22*sin(J*2.4)))*s.y; float d=abs(F)/max(length(vec2(dFdx(F),dFdy(F))),1e-4)/sk;
      vec3 f=j%6==3?vec3(1.,.66,.26):mix(vec3(.42,.16,1.),vec3(.86,.30,1.),.5+.5*sin(J*1.7)); float spitze=exp(-max(hin,0.)*14.);
      li+=da*mix(f,vec3(1.),.18+.55*spitze)*exp(-d*d*2.2)*(.30+.55*(.5+.5*cos(w))+.7*spitze); }
    li=min(li,vec3(1.))*(1.-.85*clamp(b.a*m,0.,1.)); aus.rgb+=li; aus.a=clamp(max(aus.a,max(li.r,max(li.g,li.b))),0.,1.); }
}
`;
export const ZEICHEN = `uniform vec2 dreh;
float strecke(vec2 p,vec2 a,vec2 b){vec2 q=p-a,s=b-a;return length(q-s*clamp(dot(q,s)/dot(s,s),0.,1.));}
float zug(vec3 p,float d2,float z,float h,float r){vec2 w=vec2(d2+r,abs(p.z-z)-h+r);return min(max(w.x,w.y),0.)+length(max(w,0.))-r;}
vec2 k2(vec2 p){return vec2(p.x-32.,32.-p.y)/30.;}
vec2 karte(vec3 p){
  if(p.z<0.)p.xz=-p.xz; /* Rückseite trägt dasselbe Zeichen */
  vec3 q=abs(p)-vec3(1.,1.,.17)+vec3(.42,.42,.0); float t2=length(max(q.xy,0.))-.42; vec2 w=vec2(t2+.09,abs(p.z)-.17+.09); float tafel=min(max(w.x,w.y),0.)+length(max(w,0.))-.09;
  float k=min(strecke(p.xy,k2(vec2(20,15)),k2(vec2(20,49))),strecke(p.xy,k2(vec2(43,15.5)),k2(vec2(20,35))))-.105;
  float g=min(strecke(p.xy,k2(vec2(28,28)),k2(vec2(37,43))),strecke(p.xy,k2(vec2(37,43)),k2(vec2(49.5,25))))-.115;
  float s=zug(p,k,.23,.12,.055), go=zug(p,g,.33,.15,.06);
  vec2 r=vec2(tafel,1.); if(s<r.x)r=vec2(s,2.); if(go<r.x)r=vec2(go,3.); return r;}
vec3 norm(vec3 p){vec2 e=vec2(.0012,-.0012);return normalize(e.xyy*karte(p+e.xyy).x+e.yyx*karte(p+e.yyx).x+e.yxy*karte(p+e.yxy).x+e.xxx*karte(p+e.xxx).x);}
mat3 R;
vec3 stoff(vec3 p,vec3 n,vec3 d,float m,bool tief){
  float fr=pow(1.-max(dot(n,-d),0.),5.); vec3 r=reflect(d,n);
  float ao=clamp(karte(p+n*.09).x/.09,0.,1.)*.6+.4*clamp(karte(p+n*.25).x/.25,0.,1.);
  vec3 L=R*normalize(vec3(-.5,.75,.8)); float sh=1.,s=.03; for(int i=0;i<18;i++){float h=karte(p+n*.01+L*s).x;sh=min(sh,9.*h/s);s+=clamp(h,.02,.12);if(sh<.01||s>1.2)break;} sh=clamp(sh,0.,1.);
  vec3 rw=r*R;
  if(m<1.5){ /* farbiges Glas: Tiefe, innere Lichtkante, klare Oberfläche */
    vec3 rf=refract(d,n,.67); vec3 pi=p+rf*.30; float lin=.5+.5*sin(pi.x*2.2-pi.y*3.1+.6); float kante=smoothstep(.62,1.02,max(abs(p.x),abs(p.y)));
    vec3 b=mix(vec3(.045,.010,.17),vec3(.30,.085,.78),clamp(.5+pi.y*.38-pi.x*.18+.18*lin,0.,1.)); b+=vec3(.42,.28,.85)*kante*.38*(.4+.6*smoothstep(-1.,1.,-p.y+p.x));
    return b*(.28+.72*sh)*ao+studio(rw,.02)*(.045+.95*fr)*mix(.6,1.,ao);}
  vec3 f=m<2.5?vec3(.95,.95,.98):vec3(1.,.71,.29); float rau=m<2.5?.13:.07;
  vec3 sp=studio(rw,rau); return (sp*mix(f,vec3(1.),fr)*1.05+f*.05)*mix(.45,1.,ao)*mix(.72,1.,sh);}
void main(){
  vec3 col=vec3(0.); float al=0.;
  float cx=cos(dreh.y),sx=sin(dreh.y),cy=cos(dreh.x),sy=sin(dreh.x);
  R=mat3(1,0,0,0,cx,-sx,0,sx,cx)*mat3(cy,0,sy,0,1,0,-sy,0,cy); R=transpose(R);
  for(int a=0;a<2;a++){ vec2 o=(a==0?vec2(-.25,.25):vec2(.25,-.25)); vec2 uv=(gl_FragCoord.xy+o-.5*res)/res.y*2.;
    vec3 ro=R*vec3(0,0,5.2),rd=R*normalize(vec3(uv*.285,-1.)); float s=3.4; vec2 h=vec2(1.);
    for(int i=0;i<72;i++){h=karte(ro+rd*s);if(h.x<.0008||s>7.)break;s+=h.x*.92;}
    if(s<7.&&h.x<.01){ vec3 p=ro+rd*s,n=norm(p);
      if(h.y>1.5){ /* gebürstetes Metall: feine Riefen kippen die Oberfläche */ float st=ns(vec2(p.x*7.+p.y*3.,(p.y-p.x*.3)*230.))-.5; n=normalize(n+vec3(0,st*(h.y<2.5?.07:.035),0)); }
      vec3 c=stoff(p,n,rd,h.y,false); vec3 r=reflect(rd,n); float s2=.02; vec2 g=vec2(1.); for(int i=0;i<26;i++){g=karte(p+n*.004+r*s2);if(g.x<.002||s2>1.8)break;s2+=g.x;}
      if(g.x<.004&&s2<1.8){vec3 p2=p+n*.004+r*s2; vec3 c2=stoff(p2,norm(p2),r,g.y,true); float kr=h.y<1.5?.07+.9*pow(1.-max(dot(n,-rd),0.),5.):.8; c=mix(c,c2*(h.y>2.5?vec3(1.,.71,.29):vec3(.95)),kr);}
      col+=film(c); al+=1.; } }
  col*=.5; al*=.5; aus=vec4(pow(col,vec3(.9)),al);
}
`;
