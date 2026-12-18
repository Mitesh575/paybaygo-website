#include "abi.h"
#include <algorithm>
#include <array>
#include <vector>
#include <string>
#include <functional>
#include <chrono>
#include <cstring>
#include <omp.h>
using namespace std;
constexpr float pi=3.14159265f;
inline float sat(float a){return max(0.f,min(a,1.f));}
inline float sq(float a){return a*a;}
inline float mix(float a,float b,float t){return a+(b-a)*t;}
inline float smooth(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3-2*t);}
inline float ramp(float t,float a,float b){return sat((t-a)/(b-a));}
struct V{
 float x=0,y=0,z=0;
 V operator+(V a)const{return{x+a.x,y+a.y,z+a.z};}
 V operator-(V a)const{return{x-a.x,y-a.y,z-a.z};}
 V operator-()const{return{-x,-y,-z};}
 V operator*(float a)const{return{x*a,y*a,z*a};}
 V operator*(V a)const{return{x*a.x,y*a.y,z*a.z};}
 V operator/(float a)const{return *this*(1/a);}
 void operator+=(V a){*this=*this+a;}
 float dot(V a)const{return x*a.x+y*a.y+z*a.z;}
 V cross(V a)const{return {y*a.z-z*a.y,z*a.x-x*a.z,x*a.y-y*a.x};}
 float len2()const{return dot(*this);}
 V unit()const{return *this*(1/sqrtf(max(len2(),1e-20f)));}
};
V lerp(V a,V b,float r){return a+(b-a)*r;}
V rot(V p,float a){return {p.x*cosf(a)+p.y*sinf(a),-p.x*sinf(a)+p.y*cosf(a),p.z};}
V X={1,0,0},Y={0,1,0},Z={0,0,1},one={1,1,1},ice={.77,.9,1},blue={.07,.28,1.0},mint={.075,1,.68},red={1,.024,.018};
const V zero={};
struct Tex{
 int w,h;unsigned char *d=nullptr;
 void load(string name,int a=0,int b=0,int stride=4){
  FILE*f=fopen(("tex/"+name+".bin").c_str(),"rb");
  if(!f){perror(name.c_str());exit(1);} w=a;h=b;
  if(w==0){fscanf(f,"%d %d",&w,&h);fgetc(f);}
  d=new unsigned char[w*h*stride];fread(d,1,w*h*stride,f);fclose(f);
 }
 inline V sample(float u,float v,V bg)const{
  if(u<=0||u>=1||v<=0||v>=1)return bg;
  auto p=d+4*(int(v*h)*w+int(u*w));
  return lerp(bg,{p[0]*(1.f/255),p[1]*(1.f/255),p[2]*(1.f/255)},p[3]*(1.f/255));
 }
};
Tex coupe,road,tex[32];
const int LOGO=22,MARK=23;
inline float mod(float x,float t){return x-floor(x/t)*t;}
inline float fract(float x){return x-floor(x);}
inline float noise(float x,float y){return road.d[((int(x)&1023)<<10)+(int(y)&1023)]*(1.f/255);}
float filmTime,distAlong,steer,yaw,brake,check,paid,scanY,entryUp,exitUp;
V carPos;
V wc(V p){return carPos+rot(p,yaw);}
V lc(V p){return rot(p-carPos,-yaw);}
float accel(float t,float duration){return t<=0?0:t<duration?.5*t*t/duration:t-duration*.5;}
void moveCar(float t){
 filmTime=t;float speed=3.6f;
 float s=-4.5f*accel(4-t,1.9)+speed*(accel(t-6.1,1.7)-accel(t-(6.1+float((11.7+pi*2.6+3.35)/speed)),1.7));
 s+=3.95*smooth(16,19,t)+5.9*accel(t-21.15,1.9);
 distAlong=s;
 yaw=clamp((s-11.7f)/5.2f,0.f,pi*.5f);
 steer=.465f*smooth(10.9,11.9,s)*smooth(20.5,19.3,s);
 carPos=s<11.7f?V{0,s-3.4f,0}:yaw<pi*.5f?V{5.2f*(1-cosf(yaw)),8.3f+5.2f*sinf(yaw),0}:V{5.2f+(s-11.7f-pi*2.6f),13.5f,0};
 brake=smooth(2,2.35,t)*smooth(6.1,5.85,t)+smooth(11.85,12.3,t)*smooth(14.3,13.9,t)+smooth(17.55,17.95,t)*smooth(21.15,20.9,t);
 check=smooth(5.2,5.38,t);
 paid=smooth(19.7,19.98,t);
 scanY=2.7-5.4*ramp(t,4,5.23);
 entryUp=smooth(5.35,6.6,t)*smooth(10.1,9,t);exitUp=smooth(19.97,21.25,t);
}
enum Type{BASIC,EMIT,FLOOR,COAT,RUBBER,GLASS,CHROME,DECK,DECAL,STRIPE,BEAM,CONCRETE,GRILLE};
struct Mat{V c;int kind=BASIC;int texId=-1;float amt=1;};
Mat plain(V c){return{c};}
Mat glow(V c){return{c,EMIT};}
Mat metal(V c){return{c,CHROME};}
Mat ink={{.027,.035,.046}},black={{.009,.014,.02}},alum=metal({.41,.47,.52}),white=plain({.76,.8,.85}),cobalt=plain({.05,.20,.84});
struct Vert{V p,n;float u,v;};
struct Tri{unsigned a,b,c;};
vector<Vert> vertices;
vector<Tri> faces;
vector<Mat> mats;
struct Space{
 V o={},x=X,y=Y,z=Z;
 V vec(V p)const{return x*p.x+y*p.y+z*p.z;}
 V point(V p)const{return o+vec(p);}
} space;
Space local(V o,V x=X,V y=Y,V z=Z){
 return{space.point(o),space.vec(x),space.vec(y),space.vec(z)};
}
uint vertex(V p,V n={},float u=0,float v=0){
 vertices.push_back({space.point(p),space.vec(n),u,v});return vertices.size()-1;
}
void tri(uint a,uint b,uint c,Mat m){faces.push_back({a,b,c});mats.push_back(m);}
void quad(V a,V b,V c,V d,Mat m){
 uint i=vertex(a,{},0,1);vertex(b,{},1,1);vertex(c,{},1,0);vertex(d,{},0,0);
 tri(i,i+1,i+2,m);tri(i+2,i+3,i,m);
}
void panel(V p,V w,V h,Mat m){w=w*.5;h=h*.5;quad(p-w-h,p+w-h,p+w+h,p-w+h,m);}
void label(V p,V w,V h,int id,V bg={.025,.04,.062},float strength=1.22f){
 panel(p,w,h,{bg,DECAL,id,strength});
}
void box(V p,V dim,Mat m){
 V a=X*dim.x,b=Y*dim.y,c=Z*dim.z;
 for(float s : {-.5f,.5f}){
  panel(p+a*s,b,c,m);panel(p+b*s,a,c,m);panel(p+c*s,a,b,m);
 }
}
template<class F> void surface(int nu,int nv,F fun, Mat m){
 uint start=vertices.size();
 for(int j=0;j<=nv;j++) for(int i=0;i<=nu;i++){
  float u=float(i)/nu,v=float(j)/nv;
  V p=fun(u,v),a=fun(min(1.f,u+.001f),v)-fun(max(0.f,u-.001f),v),b=fun(u,min(1.f,v+.001f))-fun(u,max(0.f,v-.001f));
  uint k=vertex(p,a.cross(b).unit(),u,v);
  if(i&&j){tri(k-nu-2,k-nu-1,k,m);tri(k-nu-2,k,k-1,m);}
 }
}
void oval(V p,V r,Mat m,int seg=20){
 surface(seg,seg/2,[&](float u,float v){float a=2*pi*u,b=(v-.5f)*pi;return p+r*V{cosf(a)*cosf(b),sinf(a)*cosf(b),sinf(b)};},m);
}
void rod(V a,V b,float rad,Mat m,int n=12,bool cap=true){
 V w=(b-a).unit(),e=w.cross(fabs(w.z)>.9?X:Z).unit(),v=w.cross(e);
 uint k=vertex(a);vertex(b);
 for(int j=0;j<=n;j++){
  float t=j*2*pi/n;V dir=e*cosf(t)+v*sinf(t);
  uint i=vertex(a+dir*rad,dir);vertex(b+dir*rad,dir);
  if(j){tri(i-2,i-1,i,m);tri(i,i+1,i-1,m);if(cap){tri(k,i-2,i,m);tri(k+1,i-1,i+1,m);}}
 }
}
template<class F>void pipe(int n,F fun,float r,Mat m,int seg=6){
 V a=fun(0.f);
 for(int i=1;i<=n;i++){V b=fun(float(i)/n);rod(a,b,r,m,seg,false);a=b;}
}
float curve(float a,float b,float c,float d,float k){return b+.5f*k*(c-a+k*(2*a-5*b+4*c-d+k*(3*(b-c)+d-a)));}
float profile(float u,const array<float,21>&p){
 float t=20*sat(u);int n=min(int(t),19);
 return curve(p[max(0,n-1)],p[n],p[n+1],p[min(n+2,20)],t-n);
}
float width(float u){return profile(u,{.49,.754,.86,.914,.932,.93,.918,.895,.885,.88,.88,.884,.90,.936,.964,.966,.961,.947,.91,.836,.65});}
float roof(float u){return profile(u,{.57,.65,.706,.76,.804,.85,.976,1.116,1.225,1.284,1.305,1.31,1.301,1.285,1.25,1.197,1.14,1.065,.98,.91,.828});}
float shoulder(float u){return profile(u,{.528,.66,.765,.824,.853,.87,.87,.86,.862,.872,.879,.889,.91,.948,.985,.998,.978,.93,.874,.81,.747});}
float bottom(float y){
 float t=fabsf(fabsf(y)-1.242f);
 return t<.397f?.355f+sqrtf(max(.0f,.397f*.397f-t*t)):.148f;
}
V skin(float u,float v){
 float y=2.3-4.6*u;float w=width(u);
 float t=fabsf(v),s=shoulder(u),r=roof(u),g=smooth(.244,.4,u)*smooth(.892,.71,u);
 float cabinStart=.65+.085f*(1-g);
 float drop=smooth(cabinStart,.894,t);
 float z=r+(s-r)*drop-.036*t*t - .087*smooth(.895,1,t)+.021*smooth(.73,.86,t);
 z+=.05*expf(-sq((t-.73f)*8))*smooth(.296,.13,u)+.019*expf(-sq((t-.64f)*9))*smooth(.87,.99,u);
 z+=.004*expf(-sq((t-.372f)*27))*smooth(.315,.238,u);
 return {v*w,y,z};
}
V flank(float u,float v,float sign){
 V top=skin(u,sign);
 float z=mix(top.z,bottom(top.y),v);
 float d=(top.z-z);
 float x=abs(top.x)-.025*d-.048f*powf(sat(d*1.62f),3)+.022*sinf(d*12)*expf(-d*3);
 if(fabsf(top.y)<.91f)x-=.024*smooth(.49,.2,z);
 return {x*sign,top.y,z};
}
void wheels(float s,float y){
 Space before=space;
 float a=(y>0?steer:0);
 space=local({s*(y>0?.782f:.795f),y,.353f},rot(X*s,a),rot(Y,a),Z);
 float spin=distAlong/.353f;
 Mat tire={{.033,.038,.047},RUBBER},rim=metal({.26,.30,.36});
 auto disk=[&](float x,float r,Mat m){rod({x-.008f,0,0},{x,0,0},r,m,48);};
 surface(56,16,[](float u,float v){
  float t=u*2*pi,q=v*2*pi;float r=.315+.039*cosf(q);
  return V{.136f*sinf(q),r*sinf(t),r*cosf(t)};},tire);
 rod({-.117,0,0},{.112,0,0},.306,black,56);
 disk(.12,.30,rim);disk(.124,.287,ink);disk(.127,.226,metal({.22,.23,.25}));disk(.129,.134,ink);
 box({.13,-.18,0},{.02,.067,.17},plain({.73,.038,.027}));
 for(int j=0;j<10;j++){
  float t=j*pi*.2+spin;
  auto at=[&](float r,float k,float x){return V{x,r*sinf(t+k),r*cosf(t+k)};};
  quad(at(.061,-.22,.159),at(.282,-.04,.134),at(.282,.036,.134),at(.06,.15,.159),alum);
  quad(at(.103,.09,.155),at(.278,.155,.135),at(.278,.19,.135),at(.15,.066,.15),rim);
  rod(at(.302,0,.128),at(.309,0,.126),.002,tire,4);
 }
 disk(.165,.067,rim);disk(.171,.047,black);disk(.176,.021,metal({.74,.54,.14}));
 for(int j=0;j<5;j++){
  float t=j*2*pi/5+spin;
  rod({.16f,.054f*sinf(t),.054f*cosf(t)},{.17f,.054f*sinf(t),.054f*cosf(t)},.008f,black,8);
 }
 space=before;
}
void makeCar(){
 space={carPos,rot(X,yaw),rot(Y,yaw),Z};
 Mat coat={{.75,.78,.82},COAT};
 Mat body=metal({.68,.714,.75});
 Mat led=glow(ice*3.7),tail=glow(red*(2.7+brake*3));
 surface(100,88,[](float u,float v){return skin(u,v*2-1);},coat);
 box({0,0,.223},{1.53,3.85,.172},black);
 for(float s:{-1.f,1.f}){
  surface(220,15,[&](float u,float v){return flank(u,v,s);},body);
  for(float y:{-1.242f,1.242f}){
   wheels(s,y);
   auto arch=[&](float q){float t=q*pi;float py=y+.401f*cosf(t);return V{s*(width((2.3f-py)/4.6f)+.002f),py,.352f+.401f*sinf(t)};};
   pipe(36,arch,.012,body);
   surface(36,1,[&](float u,float v){return arch(u)-X*(v*s*.32);},ink);
   for(float dir:{-1.f,1.f}){V p=arch(dir<0?1:0);quad(p,p-X*(s*.069),p-X*(s*.079)-Z*.21,p-Z*.21,ink);}
  }
  for(float d:{.412f,.675f}){
   pipe(14,[&](float v){return flank(d+.014*v*v,v,s)+X*(s*.002);},.004,ink);
  }
  pipe(25,[&](float v){return flank(.315f+v*.37f,.116f,s)+X*(s*.004);},.004,ink);
  pipe(35,[&](float v){return flank(.33f+v*.34f,.935f,s);},.022,ink);
  pipe(24,[&](float v){return flank(.33f+v*.34f,.872f,s);},.009,alum);
  oval(flank(.617,.213,s),{.016,.094,.018},alum);
  rod({s*.792f,.525f,.864f},{s*.999f,.49f,.932f},.029,ink);
  oval({s*.998f,.506,.947},{.136,.083,.064},body);
  oval({s*.998f,.457,.943},{.125,.045,.049},ink);
  oval({s*.998f,.434,.942},{.109,.031,.043},metal({.31,.35,.405}));
  // Sculpted front lamp housings with twin DRL arcs
  V h=skin(.120,.753*s)+Z*.009;
  h.x=s*.704;
  V side=X*s, up={0,-.741,.671},front={0,.671,.741};
  Space saved=space;space=local(h,side,-front,up);
  oval({0,0,0},{.143,.062,.196},ink,28);
  oval({0,-.025,0},{.119,.057,.168},{{.036,.064,.092},GLASS},28);
  pipe(40,[&](float a){return V{.131f*cosf(2*pi*a),-.041f,.178f*sinf(2*pi*a)};},.006,alum);
  for(int j:{-1,1}) for(int k:{-1,1}) {
   oval({.059f*j,-.079f,.057f*k},{.021,.01,.018},led,12);
   rod({j*.025f,-.083f,k*.072f},{j*.084f,-.069f,k*.069f},.009,led,8);
  }
  space=saved;
  pipe(20,[&](float v){float u=.035+.23*v;return skin(u,s*(.544+.2*v))+Z*.002;},.0038,ink);
  // intake slats and bumper trim
  surface(17,5,[&](float u,float v){
   return flank(.010f+.041f*u,.41f+v*.48f,s)+X*(s*.014);
  },black);
  for(int i=0;i<4;i++){
   pipe(14,[&](float u){return flank(.011f+.038f*u,.448f+i*.129f,s)+X*(s*.021);},.007,metal({.20,.24,.31}));
  }
  pipe(22,[&](float u){return flank(.009f+.044f*u,.31f,s)+X*(s*.021);},.009,led);
  pipe(22,[&](float u){return flank(.055f*u,.982f,s)+X*(s*.008);},.023,black);

  rod({s*.483f,-2.313f,.195f},{s*.724f,-2.252f,.215f},.039,ink);
  rod({s*.50f,-2.245f,.212f},{s*.477f,-2.364f,.212f},.081,alum,28);
  rod({s*.477f,-2.364f,.212f},{s*.477f,-2.37f,.212f},.065,black,28);
  for(int k=0;k<2;k++){
   float o=k*.065f;
   pipe(12,[&](float u){return V{s*(.56f+.314f*u),-2.283f+.298f*u*u,.68f+.043f*u-o};},k==0?.034:.016,black);
   pipe(12,[&](float u){return V{s*(.56f+.314f*u),-2.317f+.298f*u*u,.68f+.043f*u-o};},k==0?.012:.006,tail);
  }
 }
 for(int q:{0,1}){
  float y=q?-2.3:2.3;float z=q?.15f:.14f;
  surface(48,12,[&](float u,float v){
   V edge=skin(q,2*u-1);
   float bulge=sinf(pi*v)*.038f*(1-powf(fabsf(u*2-1),5.f));
   float fit=flank(q,v,1).x/width(q);
   return V{edge.x*fit,y+(q?-1:1)*bulge,mix(edge.z,.148,v)};
  },body);
  box({0,y+(q?-.026f:.026f),q?.475f:.354f},{.55,.051,.153},black);
  label({0,y+(q?-.053f:.053f),q?.475f:.354f},X*(q?.482:-.482),Z*.10,LOGO,{.01,.015,.025},1.14);
 }
 box({0,2.326,.259},{.94,.027,.165},{{.009,.012,.018},GRILLE});
 box({0,2.347,.357},{.54,.022,.161},ink);
 label({0,2.36,.357},-X*.48,Z*.099,LOGO,{.018,.022,.031},1.17);
 box({0,2.315,.143},{.978,.105,.052},black);
 box({0,-2.326,.65},{1.297,.034,.112},black);
 box({0,-2.349,.68},{1.22,.009,.018},tail);
 box({0,-2.343,.605},{1.10,.016,.012},alum);
 box({0,-2.335,.221},{1.178,.026,.161},black);
 for(int i=-3;i<=3;i++)box({i*.103f,-2.327,.177},{.014,.069,.103},ink);
 // Vent detail then a slim centre brake light
 for(int i=-10;i<=10;i++){
  pipe(8,[&](float v){return skin(.794f+.076f*v,i*.044f)+Z*.005f;},.008f,ink);
 }
 if(brake>.1)pipe(18,[&](float v){return skin(.793,(v-.5)*.49)+Z*.009;},.008,glow(red*brake*2));
 space={};
}
void gate(V loc,float turn,bool exitGate){
 space={loc,rot(X,turn),rot(Y,turn),Z};
 float up=exitGate?exitUp:entryUp, open=exitGate?paid:check;
 V light=lerp(red,mint,open);
 Mat L=glow(light*2.35);
 for(float s:{-1.f,1.f}){
  box({s*2.388f,0,1.983},{.405,.73,3.965},ink);
  box({s*2.388f,-.372,1.608},{.276,.024,3.05},cobalt);
  box({s*2.195f,-.37,1.9},{.03,.023,3.58},glow(ice*1.85));
  box({s*2.188f,0,1.8},{.026,.69,3.43},metal({.11,.15,.23}));
  label({s*2.39f,-.388,2.52},X*.206,Z*.206,MARK,{.017,.024,.069},1.68);
  box({s*2.095f,-.49,.084},{.57,3.55,.167},plain({.57,.61,.68}));
  box({s*2.095f,-.49,.181},{.48,3.48,.046},ink);
  box({s*1.806f,-.49,.105},{.014,3.3,.029},glow(blue*1.8));
  box({s*2.065f,-1.08,.89},{.315,.334,1.39},metal({.093,.142,.235}));
  box({s*2.065f,-1.259,1.363},{.365,.195,.54},ink);
  box({s*2.065f,-1.359,1.57},{.31,.025,.033},L);
  rod({s*2.065f,-1.33,1.403},{s*2.065f,-1.411,1.403},.091,alum,24);
  rod({s*2.065f,-1.412,1.403},{s*2.065f,-1.437,1.403},.076,black,24);
  rod({s*2.065f,-1.438,1.403},{s*2.065f,-1.441,1.403},.032,glow(blue*1.72));
  label({s*2.065f,-1.249,.94},X*.213,Z*.216,MARK,{.015,.02,.04},1.38);
  box({s*2.034f,0,.681},{.50,.455,1.07},cobalt);
  box({s*2.034f,0,1.221},{.50,.46,.068},ink);
 }
 box({0,0,3.44},{5.13,.74,.98},ink);
 box({0,-.381,3.444},{4.351,.025,.767},black);
 label({-.848,-.399,3.44},X*1.952,Z*.402,LOGO,{.009,.014,.020},1.67);
 box({.5,-.41,3.438},{.008,.015,.425},glow(ice*.67));
 int status=exitGate?(open>.5?11:1):(open>.5?9:0);
 float wid=exitGate?.84:open>.5?1.234:.89;
 label({1.185,-.409,3.445},X*wid,Z*(wid*tex[status].h/tex[status].w),status,{.009,.014,.020},1.34);
 rod({1.975,-.418,3.442},{1.975,-.429,3.442},.079,L,24);
 box({0,-.388,2.996},{4.387,.033,.035},L);
 label({0,.375,3.46},X*-1.99,Z*.407,LOGO,{.02,.03,.05});
 // Boom rotates about a bearing on the left pedestal.
 float a=1.121f*up;
 Space sav=space;
 space=local({-1.906f,-.257f,1.022f},{cosf(a),0,sinf(a)},Y,{-sinf(a),0,cosf(a)});
 // telescoping outer arm retracts below the overhead sign
 float len=3.79f-up*1.815f;
 box({len*.5f,0,0},{len,.082,.127},white);
 for(int i=0;i<8;i++){
  float x=(i+.5f)*len/8.f;
  box({x,0,0},{len*.048f,.092,.13},i%2?ink:cobalt);
 }
 box({len*.5f,-.049,-.045},{len,.012,.025},L);
 rod({0,-.08,0},{0,.13,0},.134,ink,24);
 label({0,-.086,0},X*.158,Z*.158,MARK);
 space=sav;
 panel({0,-.82,.009},X*3.45,Y*.106,{white.c,STRIPE});
 label({0,-3.58,.01},X*1.8,Y*.48,exitGate?1:0,{.10,.13,.17},.82);
 space={};
}
bool crane=false;
int shot;
void garage(){
 Mat concrete={{.39,.455,.536},CONCRETE}, dark={{.126,.15,.205},CONCRETE};
 Mat lamp=glow(ice*2.8f),neon=glow(blue*2.4f),bar=plain({.044,.063,.092});
 panel({10,0,0},X*160,Y*160,{{.17,.195,.235},FLOOR});
 if(!crane){
  box({5,0,4.63},{155,145,.24},dark);
  for(int j=-11;j<=6;j++){
   float y=j*4.4+1;
   box({-.8f,y,4.299},{12,.30,.435},concrete);
   for(float s:{-1.f,1.f}){
    float x=s*1.58f;
    box({x,y,4.053},{.221,4.385,.12},ink);
    box({x,y,3.988},{.135,3.663,.065},lamp);
    for(int k=0;k<2;k++)rod({s*(2.51f+.27f*k),y-2.2f,3.932f},{s*(2.51f+.27f*k),y+2.2f,3.932f},.065,k?bar:cobalt,10);
   }
  }
  for(int j=1;j<=17;j++){
   float x=j*4.2+2;
   box({x,13.5f,4.329},{.316,15.97,.36},dark);
   for(float s:{-1.f,1.f}){
    float y=13.5+s*1.66;
    box({x,y,4.076},{4.18,.211,.13},ink);
    box({x,y,4.011},{3.51,.141,.049},lamp);
    rod({x-2.1f,y+s*.79f,3.949},{x+2.1f,y+s*.79f,3.949},.074,cobalt,12);
   }
  }
 }
 // Longitudinal structure and lane markings
 for(float s:{-1.f,1.f}){
  box({s*5.88f,-18,2.28},{.28,50,4.56},concrete);
  box({s*5.717f,-18,.64},{.035,50,1.28},dark);
  box({s*5.70f,-18,1.259},{.025,50,.035},neon);
  box({s*5.69f,-18,.23},{.11,50,.46},ink);
  box({s*1.989f,-17,.006},{.090,48,.01},white);
  box({s*2.206f,-17,.009},{.043,48,.017},neon);
  for(int j=-7;j<=1;j++){
   float y=j*5+2.79;
   float x=s*3.46f;
   if(shot==2&&s>0&&j>=0)continue;
   box({x,y,2.25},{.674,.72,4.5},concrete);
   box({x,y,1.134},{.679,.75,2.27},cobalt);
   box({x,y,.281},{.722,.78,.56},ink);
   box({x-s*.17f,y,.132},{.30,.795,.039},white);
   box({x-s*.341f,y,2.825},{.04,.45,.037},lamp);
   box({x-s*.345f,y,1.126},{.051,.033,2.251},neon);
   label({x,y-.385f,1.604f},X*.416,Z*.416,MARK,{.018,.024,.04},1.42);
   label({x,y+.385f,1.604f},-X*.416,Z*.416,MARK,{.018,.024,.04},1.42);
   if(j%2==0){
    box({s*5.661f,y,2.56},{.111,3.991,1.366},ink);
    label({s*5.584f,y,2.56},Y*(-s*3.13f),Z*.642,LOGO,{.025,.034,.054},1.56);
   }else box({s*5.628f,y,2.67},{.108,2.781,.069},lamp);
  }
  for(int j=-24;j<4;j++)box({s*2.605f,j*1.666f,.01},{.4,.18,.015},white);
 }
 box({-6.516f,14,2.255},{.227,16.45,4.51},dark);
 box({-6.387f,14,1.25},{.05,16.44,.081},neon);
 label({-6.295,13.5,2.343},Y*4.708,Z*.97,LOGO,{.023,.036,.064},1.42);
 for(float s:{-1.f,1.f}){
  float y=13.5f+s*7.83f;
  float mid=s>0?32:37.9f, span=s>0?76:64.2f;
  box({mid,y,2.275},{span,.22,4.55},concrete);
  box({mid,y-s*.114f,1.08},{span,.06,2.16},cobalt);
  box({mid,y-s*.16f,2.16},{span,.072,.066},neon);
  box({mid,y-s*.12f,.32},{span,.144,.64},ink);
  box({36,13.5f+s*1.88f,.007},{48,.11,.01},white);
  box({36,13.5f+s*2.042f,.007f},{48,.048,.01},neon);
  for(int j=0;j<10;j++){
   float x=17.85+j*4.3;
   float v=13.5+s*3.49;
   box({x,v,2.25},{.625,.61,4.5},concrete);
   box({x,v,1.22},{.63,.616,2.44},j%2?dark:cobalt);
   box({x,v-s*.31f,2.006},{.129,.047,3.902},j%2?neon:lamp);
   label({x-.32f,v,1.591},Y*-.409,Z*.409,MARK,{.02,.037,.08},1.35);
   box({x,v,.215},{.696,.69,.43},ink);
   box({x,13.5f+s*2.22f,.081},{3.9,.235,.16},ink);
   box({x,13.5f+s*2.22f,.164},{3.9,.227,.019},s>0?white:cobalt);
  }
  for(int j=0;j<3;j++){
   float x=-4.8f+j*6.72f;
   if(s<0&&j!=2)continue;
   label({x,y-s*.19f,1.54f},X*(s*1.013f),Z*1.21,12,{.017,.056,.38},1.34);
   box({x,y-s*.2f,3.3f},{4.32,.12,.078},lamp);
  }
 }
 // Five drive-through spaces
 for(int n=-2;n<=2;n++){
  float y=13.5f+n*2.98f;
  Mat pavement={{.041,.238,.96},DECK,n==0};
  panel({8.55,y,.009},X*6.28,Y*2.975,pavement);
  for(float s:{1.f,-1.f}){
   box({8.55f,y+s*1.458f,.015},{6.22,.065,.01},white);
   if(!n)box({8.55f,y+s*1.37f,.017},{6.22,.029,.01},glow((filmTime<13.8?blue:mint)*1.47));
  }
  int code=n==0?3:n==1?4:n==2?5:n==-1?2:6;
  V ground=n?V{.105,.132,.174}:V{.044,.23,.808};
  label({5.763f,y,.022f},-Y*.966f,X*.369f,code,ground,1.24);
  label({9.22f,y,.021f},-Y*1.132f,X*1.132f,MARK,{.011,.035,.12},1.85);
  if(!n)label({11.407f,y,.021f},-Y*1.67f,X*.342f,LOGO,{.025,.042,.091},1.32);
  if(n){
   for(int j=0;j<3;j++)box({11.62f,y+.81f*(j-1),.029},{.109,.56,.05},j%2?cobalt:ink);
  }
 }
 for(int j=0;j<7;j++){
  float y=6+j*2.3f;
  box({-4.3f,y,2.25},{.39,.44,4.5},dark);
  box({-4.09f,y,2.25},{.067,.095,3.9},lamp);
 }
 // Low ramps, painted direction marks and the illuminated end of the tunnel.
 for(float y:{-23.f,-12.f,-8.4f,3.8f,6.7f}){
  for(float s:{-1.f,1.f})quad({0,y+.362f,.015},{s*.62f,y-.135f,.015},{s*.62f,y-.32f,.015},{0,y+.173f,.015},white);
 }
 for(int j=0;j<9;j++)for(float s:{-1.f,1.f}){
  float x=20+j*4;
  quad({x+.38f,13.5,.015},{x-.235f,13.5f+s*.73f,.015},{x-.465f,13.5f+s*.73f,.015},{x+.15f,13.5,.015},white);
 }
 box({49,13.5,2.33},{.12,12,4.66},glow(ice*1.52));
 box({0,-39,2.2},{.12,.1,.1},dark);
 if(shot!=0)gate({0,0,0},0,false);
 gate({16,13.5,0},pi*.5,true);
}
struct Camera{
 V pos,dir,right,up;
 float scale;
 void set(V p,V at,float fov,V upright=Z){
  pos=p;dir=(at-p).unit();right=dir.cross(upright).unit();up=right.cross(dir);scale=tanf(fov*pi/360);
 }
 V ray(float x,float y)const{return (dir+(right*x+up*y)*scale).unit();}
} cam;
void shoot(float t){
 moveCar(t);
 crane=false;
 if(t<3.625){
  shot=0;float q=ramp(t,0,3.625);
  float x=mix(-2.82f,-1.78f,q);
  cam.set(wc({x,7.9f-2.85f*q,.93f-.22f*q}),wc({.17f,.44f,.59f}),23.2);
 }else if(t<7.7084){
  shot=1;float q=ramp(t,3.625,7.7084);
  cam.set({-2.82f+1.91f*q,-10.55f+.79f*q,2.1f+.33f*q},{0,-2.01f+1.16f*q,1.115},39.3);
 }else if(t<10.375){
  shot=2;float q=ramp(t,7.7084,10.375);
  cam.set(wc({3.68f+1.25f*q,4.74f-6.85f*q,.76f+1.62f*q*q}),wc({0,.1f,.64f}),33+q*6+4*sinf(pi*q));
 }else if(t<16.5){
  shot=3;crane=true;float q=smooth(10.375,15,t);
  V point=carPos+V{.28f-.44f*q,.668f-.45f*q,0};
  V off={.66f-1.08f*q,-3.5f+3.40f*q,11.02f-q*1.69f};
  float heading=yaw*.805f+.118;
  cam.set(point+off,point,42.5,rot(Y,heading));
 }else if(t<21.875){
  shot=4;float q=ramp(t,16.5,21.875);
  cam.set(wc({-2.73f+q*.635f,-6.39f-q*.91f,2.03f-q*.17f}),wc({-1.35f,1.04f,1.18f}),38.9);
 }else{
  shot=5;float q=ramp(t,21.875,25.5);
  cam.set({carPos.x-5.69f-q*q*10.8f,14.83f-1.28f*q,.734f+q*.55f},carPos+V{.34f,-.12,.72},24+q*6);
 }
}
Ptr dev,scene;
void build(){
 faces.clear();vertices.clear();mats.clear();
 garage();makeCar();
 scene=rtcNewScene(dev);
 rtcSetSceneBuildQuality(scene,0);
 auto g=rtcNewGeometry(dev,0);
 rtcSetGeometryBuildQuality(g,0);
 rtcSetSharedGeometryBuffer(g,1,0,0x9003,vertices.data(),0,sizeof(Vert),vertices.size());
 rtcSetSharedGeometryBuffer(g,0,0,0x5003,faces.data(),0,sizeof(Tri),faces.size());
 rtcCommitGeometry(g);rtcAttachGeometry(scene,g);rtcReleaseGeometry(g);
 rtcCommitScene(scene);
}
const V ambience={.58,.68,.84};
V sky(V d){return lerp({.12,.15,.24},{.52,.64,.8},sat(d.z));}
float lightLevel(V p){
 float a=p.x>4?p.x:p.y;
 float v=.5+.5*cosf(a*1.47f-.57);
 float m=.25f+.44f*v*v+.13f*sat(p.z*.256f);
 if(p.x>4&&p.x<13)return .79;
 return m+.3*smooth(18,38,p.x);
}
inline V trace(V p,V d,int depth=0){
 Ray r={p.x,p.y,p.z,.0016f,d.x,d.y,d.z,0,130};
 rtcIntersect1(scene,&r,nullptr);
 if(r.gid==~0u)return sky(d);
 p+=d*r.mx;
 auto m=mats[r.pid];auto ob=faces[r.pid];auto &a=vertices[ob.a],&b=vertices[ob.b],&c=vertices[ob.c];
 float w=1-r.u-r.v;
 V n=a.n*w+b.n*r.u+c.n*r.v;
 n=n.len2()>.06f?n.unit():V{r.nx,r.ny,r.nz}.unit();
 if(n.dot(d)>0)n=-n;
 float v=-n.dot(d),fr=sq(1-v);fr*=fr;
 V reflect=d+n*(2*v);
 V color=m.c;
 if(m.kind==EMIT)return color*(depth==0?1.f:.63f);
 if(m.kind==DECAL){
  float u=a.u*w+b.u*r.u+c.u*r.v,t=a.v*w+b.v*r.u+c.v*r.v;
  return tex[m.texId].sample(u,t,m.c)*m.amt;
 }
 V rel=lc(p);
 float fall=lightLevel(p);
 float keyLight=sat(n.x*.64f+n.z*.76f+.27f*n.y);
 V lit=ambience*(.24f+.58f*fall+.15f*n.z)+one*(.36f*keyLight);
 if(m.kind==FLOOR||m.kind==DECK||m.kind==STRIPE){
  float x=p.x,y=p.y;
  float u=noise(x*87,y*87),bump=u-.354;
  float edge=min(fabsf(mod(x,2.3f)-1.15f),fabsf(mod(y,2.3f)-1.15f));
  V body=lc(p);
  float occl=(1-smooth(.66,1.4,fabsf(body.x)))*(1-smooth(1.9,2.67,fabsf(body.y)));
  float lane=p.x>4?fabsf(y-13.5):fabsf(x);
  float blueFall=1/(1+sq((lane-2.12f)*2));
  if(m.kind==DECK){
   color=m.texId?V{.024,.259,.97}:V{.161,.191,.239};
   color=color*(.91+1.05*bump);
  }else{
   color=color*(.64f+bump*1.37f+noise(x*15,y*19)*.47f);
   if(edge<.009)color=color*.5;
   if(lane>2.3f&&lane<3.3f)color=color*.51;
  }
  color=color*lit+blue*(.135*blueFall);
  if(depth==0 && !crane){
   float rgh=.045f+.22f*v;
   V dir=(reflect+V{rgh*bump,rgh*(noise(y*88,x*77)-.35f),rgh*bump*1.1f}).unit();
   V refl=trace(p+Z*.005,dir,1);
   color+=refl*(.126f+.23*fr);
  }
  if(crane)color+=ice*(.064*fall);
  float blur=1.f/(1+sq((body.y+2.25f)*1.65f)+sq(body.x*.92f));
  color+=red*(blur*(.32+.5*brake));
  float hx=abs(body.x), hy=body.y-2;
  if(hy>0&&hy<9){
   float cone=1.f/(1+sq((hx-.694)/(hy*.21+.13f))+.12f*hy*hy);
   color+=ice*(.48f*cone);
  }
  color=color*(1-.945f*occl);
  color=color*(.99f-.22f*(1-smooth(.85,2.4,fabsf(body.x)))*(1-smooth(2,3.1,fabsf(body.y))));
 }else if(m.kind==COAT||m.kind==CHROME||m.kind==GLASS){
  bool paint=m.kind==COAT;
  bool glass=m.kind==GLASS;
  if(paint){
   float u=sat((2.3f-rel.y)/4.6f);
   float tx=.5f+rel.x*.369f;
   float ty=u;
   V photo=coupe.sample(tx,ty,{.68,.7,.75});
   glass=photo.x<.285f&&u>.249f&&u<.89f;
   color=lerp(photo,color,.12f);
   if(glass)color=photo*.47;
  }
  V refl=depth==0?trace(p+n*.002f,reflect,1):sky(reflect);
  float sharp=sq(sat(n.dot((V{-.67,.29,.71}-d).unit())));
  sharp*=sharp;sharp*=sharp;sharp*=sharp;
  V spec=ice*sharp;
  float strip=powf(sat(1-abs(reflect.z-.46f)*4),6);
  if(glass){
   color=color*.49+refl*(.375+.38*fr)+ice*(.039+.095*strip)+spec*.06f;
  }else{
   float q=(.24+.53*max(0.f,n.z)+.079*n.y-.08*n.x+.11*fall);
   V base=color*lerp(V{.68,.78,.96},one,sat(n.z*.79+.13f))*q;
   color=base+refl*(.245f+.32f*fr)+spec*.44f+ice*(.17*strip);
   if(!paint && rel.z<.45)color=color*.81;
  }
  if(crane&&paint){
   V texel=coupe.sample(.5f+rel.x*.37f,(2.3f-rel.y)/4.6f,color);
   color=lerp(color,texel,.6);
  }
 }else{
  if(m.kind==CONCRETE){
   float a=p.x+p.y;
   float raw=noise(a*84,p.z*96)-.37;
   color=color*(.73+.86*raw+.37*noise(a*5,p.z*13));
   if(fabs(mod(a,1.84f)-.92f)<.009)color=color*.58f;
  }
  color=color*lit;
  if(m.kind==GRILLE){
   float f=mod(p.z,.027);
   if(f<.008)color+=ice*.123f;
  }
  if(m.kind==RUBBER)color+=ice*(.07*keyLight);
  if(m.kind==BASIC||m.kind==CONCRETE){
   color=color*(.65+.34*smooth(0,.36,p.z));
   color+=blue*(.049*fall);
  }
 }
 if(filmTime>3.98f&&filmTime<5.25f&&fabsf(rel.x)<1.71&&p.z<1.58f){
  float fade=1-smooth(1.47,1.71,fabsf(rel.x));
  float k=fabs(rel.y-scanY);
  color+=V{.025,.56,1}*(fade*(.54f/(1+sq(k*11))+1.38f*(1-smooth(.012,.03,k))));
 }
 if(r.mx>13.5f){
  float f=sat((r.mx-13.5f)*.018f);
  color=lerp(color,p.x>18?V{.75,.84,.95}:V{.048,.074,.119},f);
 }
 return color;
}
int W,H,SS;
vector<V> pix,lit,blur,halo;
vector<unsigned char> image;
void render(){
 build();
 int bw=W/4,bh=H/4;
 pix.resize(W*H);lit.resize(bw*bh);blur.resize(bw*bh);halo.resize(bw*bh);
 image.resize(W*H*3);
 float aspect=W/(float)H;
 #pragma omp parallel for schedule(dynamic,4)
 for(int y=0;y<H;y++) for(int x=0;x<W;x++){
  V color{};
  for(int k=0;k<SS;k++){
   constexpr float sx4[]={.375,.875,.125,.625},sy4[]={.125,.375,.625,.875};
   float sx=SS==1?.5f:SS==4?sx4[k]:.25f+.5f*k,sy=SS==1?.5f:SS==4?sy4[k]:.25f+.5f*k;
   V ray=cam.ray((2*(x+sx)-W)/H,(H-2*(y+sy))/H);
   color+=trace(cam.pos,ray);
  }
  pix[y*W+x]=color/(float)SS;
 }
 rtcReleaseScene(scene);
 // Bloom in scene space, downsampled
 #pragma omp parallel for
 for(int y=0;y<bh;y++)for(int x=0;x<bw;x++){
  V sum={};for(int j=0;j<4;j++)for(int i=0;i<4;i++){
   V c=pix[(y*4+j)*W+x*4+i];
   sum+=c*sat((max(c.z,max(c.x,c.y))-.72)*1.45);
  }lit[y*bw+x]=sum/16;
 }
 for(int pass=0;pass<2;pass++){
  int span=pass==0?4:11;
  float weights[25];float total=0;
  for(int i=-span;i<=span;i++)total+=(weights[i+span]=expf(-sq(i*1.65f/span)));
  #pragma omp parallel for
  for(int y=0;y<bh;y++)for(int x=0;x<bw;x++){
   V s={};for(int q=-span;q<=span;q++)s+=lit[y*bw+clamp(x+q,0,bw-1)]*weights[q+span];
   blur[y*bw+x]=s/total;
  }
  #pragma omp parallel for
  for(int y=0;y<bh;y++)for(int x=0;x<bw;x++){
   V s={};for(int q=-span;q<=span;q++)s+=blur[clamp(y+q,0,bh-1)*bw+x]*weights[q+span];
   int k=y*bw+x;
   if(!pass)halo[k]=s*(.34f/total);else halo[k]+=s*(.30f/total);
  }
 }
 #pragma omp parallel for
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){
  int k=y*W+x;
  V color=pix[k];
  float u=x*.25f,v=y*.25f;int i=min(int(u),bw-2),j=min(int(v),bh-2),a=j*bw+i;
  color+=lerp(lerp(halo[a],halo[a+1],fract(u)),lerp(halo[a+bw],halo[a+bw+1],fract(u)),fract(v));
  float vignette=1.f-.19f*(sq(2.f*x/W-1)+sq(2.f*y/H-1));
  color=color*vignette;
  auto grade=[](float q)->unsigned char{
   q=q*1.109f-.013f;
   if(q>.78)q=.78f+.22f*(1.f-1/(1+(q-.78f)*4.54545f));
   return (unsigned char)(sat(q)*255+.5f);
  };
  image[3*k]=grade(color.x);image[3*k+1]=grade(color.y);image[3*k+2]=grade(color.z);
 }
}
int main(int argc,char**argv){
 dev=rtcNewDevice("threads=7");
 coupe.load("coupe",1024,1536);road.load("road",1024,1024,1);
 for(int i=0;i<21;i++)tex[i].load(to_string(i));
 tex[LOGO].load("logo");tex[MARK].load("mark");
 W=atoi(argv[1]);H=atoi(argv[2]);SS=atoi(argv[3]);
 auto a=chrono::steady_clock::now();
 for(int j=4;j<argc;j++){
  float t=atof(argv[j]);
  shoot(t);render();
  FILE*f=fopen(("shots/f"+string(argv[j])+".ppm").c_str(),"wb");
  fprintf(f,"P6\n%d %d\n255\n",W,H);
  fwrite(image.data(),1,W*H*3,f);fclose(f);
  fprintf(stderr,"%.3f s: %zu tris, %.3fs\n",t,faces.size(),chrono::duration<double>(chrono::steady_clock::now()-a).count());
 }
}
