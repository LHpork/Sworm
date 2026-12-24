// Small fast helpers for painting: smooth noise, cells, and hairs drawn one over another with their height.
#include <math.h>
#include <omp.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>
static inline uint32_t mix(uint32_t h){h^=h>>16;h*=0x7feb352dU;h^=h>>15;h*=0x846ca68bU;h^=h>>16;return h;}
static inline uint32_t h3(int x,int y,int z,uint32_t s){return mix((uint32_t)x*73856093U^(uint32_t)y*19349663U^(uint32_t)z*83492791U^s*2654435761U);}
static inline float gr(uint32_t h,float x,float y,float z){h&=15;float u=h<8?x:y,v=h<4?y:(h==12||h==14)?x:z;return ((h&1)?-u:u)+((h&2)?-v:v);}
static inline float fade(float t){return t*t*t*(t*(t*6-15)+10);}
static float n3(float x,float y,float z,uint32_t s){int i=(int)floorf(x),j=(int)floorf(y),k=(int)floorf(z);x-=i;y-=j;z-=k;float u=fade(x),v=fade(y),w=fade(z),r=0;
 for(int a=0;a<2;a++)for(int b=0;b<2;b++)for(int c=0;c<2;c++)r+=(a?u:1-u)*(b?v:1-v)*(c?w:1-w)*gr(h3(i+a,j+b,k+c,s),x-a,y-b,z-c);return r;}
void noise3(int n,const float*p,float f,int oct,uint32_t s,float*o){
#pragma omp parallel for
 for(int i=0;i<n;i++){float r=0,a=1,q=f;for(int k=0;k<oct;k++){r+=a*n3(p[3*i]*q,p[3*i+1]*q,p[3*i+2]*q,s+k);a*=.5f;q*=2.03f;}o[i]=r;}}
void cells3(int n,const float*p,float f,uint32_t s,float*f1,float*f2,float*id){
#pragma omp parallel for
 for(int i=0;i<n;i++){float x=p[3*i]*f,y=p[3*i+1]*f,z=p[3*i+2]*f;int a=(int)floorf(x),b=(int)floorf(y),c=(int)floorf(z);float d1=9,d2=9,w=0;
  for(int u=-1;u<2;u++)for(int v=-1;v<2;v++)for(int q=-1;q<2;q++){uint32_t h=h3(a+u,b+v,c+q,s);float X=a+u+(h&1023)/1023.f-x,Y=b+v+((h>>10)&1023)/1023.f-y,Z=c+q+((h>>20)&1023)/1023.f-z,d=X*X+Y*Y+Z*Z;if(d<d1){d2=d1;d1=d;w=(mix(h)&65535)/65535.f;}else if(d<d2)d2=d;}
  f1[i]=sqrtf(d1);f2[i]=sqrtf(d2);id[i]=w;}}
// one hair: x y dx dy len wide bend r g b base lift tipdark island  (14 numbers), in pixels; drawn only on its own island, though it may begin outside
void hairs(int n,const float*s,int W,int H,const int16_t*isl,float*rgb,float*hgt,float*cov,float root){
 for(int i=0;i<n;i++){const float*q=s+14*i;float x=q[0],y=q[1],dx=q[2],dy=q[3],L=q[4],w=q[5],b=q[6];int16_t me=(int16_t)q[13];if(me<0)continue;int m=(int)(L/.5f)+1;
  for(int k=0;k<=m;k++){float t=(float)k/m,nx=-dy,ny=dx,o=b*t*t*L,cx=x+dx*L*t+nx*o,cy=y+dy*L*t+ny*o,r=w*(t<.15f?.6f+t*2.7f:1.f)*(1-.75f*t*t);if(r<.35f)r=.35f;int R=(int)ceilf(r+.5f),px=(int)floorf(cx),py=(int)floorf(cy);
   for(int v=-R;v<=R;v++)for(int u=-R;u<=R;u++){int X=px+u,Y=py+v;if(X<0||Y<0||X>=W||Y>=H)continue;int at=Y*W+X;if(isl[at]!=me)continue;float ex=X+.5f-cx,ey=Y+.5f-cy,d=fabsf(ex*nx+ey*ny),al=ex*dx+ey*dy;if(fabsf(al)>.75f)continue;float a=r+.5f-d;if(a<=0)continue;if(a>1)a=1;
     float z=d/(r+.5f),h=q[10]+q[11]*t+r*.9f*sqrtf(fmaxf(0,1-z*z));if(h<=hgt[at])continue;float sh=(root+(1-root)*fminf(1,t*1.9f))*(1-q[12]*t)*(1-.30f*z*z);a*=(t>.8f?(1-t)*5.f*.8f+.2f:1.f);
     for(int c=0;c<3;c++)rgb[3*at+c]+=(q[7+c]*sh-rgb[3*at+c])*a;hgt[at]+=(h-hgt[at])*a;cov[at]+=(1-cov[at])*a;}}}}
// Hairs that lie on the body. Each one is walked over the skin from triangle to triangle, so it runs on over the cuts of the picture; every piece is drawn where its triangle lies.
// Q: a triangle's corners in the picture, in dots (6). G: two of its sides, normal, the inverse of the sides' products (3), dots per metre (13 in all). T: corners. N: the neighbour over the side opposite each corner.
// V: which way the hair lies at every point. ti: the triangle's piece of the picture. A hair: b1 b2, length and width in metres, turn, bend, r g b, base, lift, tipdark (12), and home, the triangle it starts on.
void strands(int n,const float*s,const int*home,const float*Q,const float*G,const int*T,const int*N,const float*V,const int16_t*ti,int W,int H,const int16_t*isl,float*rgb,float*hgt,float*cov,float root){
#pragma omp parallel
 {int me=omp_get_thread_num(),all=omp_get_num_threads(),top=(int)((long)H*me/all),end=(int)((long)H*(me+1)/all);   // everyone walks every hair but draws only on his own strip, so the order is the same everywhere
 for(int i=0;i<n;i++){const float*q=s+12*i;int k=home[i];float b1=q[0],b2=q[1],L=q[2],t=0,early=0;
  for(int step=0;step<400&&t<1;step++){const float*g=G+13*k,*p=Q+6*k,*nn=g+6;const int*c=T+3*k;float b0=1-b1-b2,D[3],X[3];
   for(int a=0;a<3;a++)D[a]=V[3*c[0]+a]*b0+V[3*c[1]+a]*b1+V[3*c[2]+a]*b2;
   float dn=D[0]*nn[0]+D[1]*nn[1]+D[2]*nn[2];for(int a=0;a<3;a++)D[a]-=dn*nn[a];float l=sqrtf(D[0]*D[0]+D[1]*D[1]+D[2]*D[2]);if(l<1e-6f)break;for(int a=0;a<3;a++)D[a]/=l;
   X[0]=nn[1]*D[2]-nn[2]*D[1];X[1]=nn[2]*D[0]-nn[0]*D[2];X[2]=nn[0]*D[1]-nn[1]*D[0];float an=q[4]+2*q[5]*t,cs=cosf(an),sn=sinf(an);for(int a=0;a<3;a++)D[a]=D[a]*cs+X[a]*sn;
   float u=D[0]*g[0]+D[1]*g[1]+D[2]*g[2],v=D[0]*g[3]+D[1]*g[4]+D[2]*g[5],r1=u*g[9]+v*g[10],r2=u*g[10]+v*g[11],r0=-r1-r2,go=L*(1-t);int out=-1;if(go>.0012f)go=.0012f;
   if(r0<0&&b0<-r0*go){go=b0/-r0;out=0;}if(r1<0&&b1<-r1*go){go=b1/-r1;out=1;}if(r2<0&&b2<-r2*go){go=b2/-r2;out=2;}if(go<0)go=0;
   float x=p[0]*b0+p[2]*b1+p[4]*b2,y=p[1]*b0+p[3]*b1+p[5]*b2,vx=p[0]*r0+p[2]*r1+p[4]*r2,vy=p[1]*r0+p[3]*r1+p[5]*r2,sp=sqrtf(vx*vx+vy*vy);if(!(sp>1e-3f))break;
   float dx=vx/sp,dy=vy/sp,nx=-dy,ny=dx,w=q[3]*g[12],from=-early,to=go*sp;int next=out>=0?N[3*k+out]:-1;early=0;w=w<.60f?.60f:w>1.05f?1.05f:w;
   if(next>=0&&ti[next]!=ti[k])to+=4;                                                                          // at a cut it is drawn a little too far on both sides, or the edge would show
   float ya=y+dy*from,yb=y+dy*to;if(fmaxf(ya,yb)>=top-3&&fminf(ya,yb)<=end+3){int m=(int)((to-from)/.5f)+1;for(int j=0;j<m;j++){
     float a=from+(to-from)*j/m,h=t+a/sp/L,cx=x+dx*a,cy=y+dy*a;if(h<0||h>1||cy<top-3||cy>end+3)continue;
     float r=w*(h<.15f?.6f+h*2.7f:1.f)*(1-.75f*h*h);if(r<.35f)r=.35f;int R=(int)ceilf(r+.5f),px=(int)floorf(cx),py=(int)floorf(cy);float sh=(root+(1-root)*fminf(1,h*1.9f))*(1-q[11]*h),fade_=h>.8f?(1-h)*4.f+.2f:1.f;
     for(int f=-R;f<=R;f++){int Y=py+f;if(Y<top||Y>=end)continue;for(int e=-R;e<=R;e++){int Xx=px+e;if(Xx<0||Xx>=W)continue;int at=Y*W+Xx;if(isl[at]!=ti[k])continue;float ex=Xx+.5f-cx,ey=Y+.5f-cy,d=fabsf(ex*nx+ey*ny);if(fabsf(ex*dx+ey*dy)>.75f)continue;float al=r+.5f-d;if(al<=0)continue;if(al>1)al=1;
       float z=d/(r+.5f),up=q[9]+q[10]*h+r*.9f*sqrtf(fmaxf(0,1-z*z));if(up<=hgt[at])continue;float b=sh*(1-.30f*z*z);al*=fade_;for(int o=0;o<3;o++)rgb[3*at+o]+=(q[6+o]*b-rgb[3*at+o])*al;hgt[at]+=(up-hgt[at])*al;cov[at]+=(1-cov[at])*al;}}}}
   t+=go/L;b1+=r1*go;b2+=r2*go;b0=1-b1-b2;if(out<0)continue;if(next<0)break;
   {int va=c[(out+1)%3],vb=c[(out+2)%3];float w3[3]={b0,b1,b2},ba=w3[(out+1)%3],bb=w3[(out+2)%3],nb[3],su=0;const int*c2=T+3*next;for(int a=0;a<3;a++){nb[a]=c2[a]==va?ba:c2[a]==vb?bb:0;if(nb[a]<1e-5f)nb[a]=1e-5f;su+=nb[a];}if(ti[next]!=ti[k])early=4;k=next;b1=nb[1]/su;b2=nb[2]/su;}
  }}}}
