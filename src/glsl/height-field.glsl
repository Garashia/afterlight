uniform sampler2D uHeight,uContact;
uniform bool uParallax,uOcclusion;
uniform vec3 uSun;
varying vec3 wPos;
float surfaceDepth(vec2 p, vec2 dx, vec2 dy) {
  return clamp(.5+(.344-textureGrad(uHeight,p,dx,dy).r)*3.4,0.,1.);
}
vec2 reliefUV(vec2 uv, vec3 eye,out float lit){
  eye=vec3(eye.x,-eye.z,eye.y);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  lit=1.;
  if(!uParallax || eye.z<.035)return uv;
  float scale=.0035*smoothstep(.035,.16,eye.z);
  float stride=1./mix(34.,10.,eye.z);
  vec2 ray=scale*eye.xy/max(eye.z,.08);
  vec2 p=uv+.5*ray;
  float t=0.,d=surfaceDepth(p,dx,dy),prev=d;
  for(int i=0;i<35;i++){
    if(t>=d)break;
    prev=d-t;
    t+=stride;p-=stride*ray;d=surfaceDepth(p,dx,dy);
  }
  // Refine the first intersection, then march toward the directional light.
  t-=stride*clamp((t-d)/max(prev+t-d,.00001),0.,1.);
  p=uv+(.5-t)*ray;
  vec2 l=scale*vec2(uSun.x,-uSun.z)/max(.12,uSun.y);
  for(int i=1;i<=9;i++){
    float travel=t*float(i)/9.;
    float delta=t-travel-surfaceDepth(p+l*travel,dx,dy);
    lit=min(lit,1.-.76*smoothstep(.025,.105,delta));
  }
  return p;
}
float contactAO(vec2 pos){
  if(!uOcclusion || max(abs(pos.x),abs(pos.y))>.246)return 1.;
  float a=0.;
  vec2 dir=vec2(.707,.707);
  for(int i=0;i<20;i++){
    float f=(float(i)+.5)/20.;
    float r=.00025+f*f*.028;
    vec2 q=(pos+dir*r)*2.+.5;
    float h=texture2D(uContact,q).x*.2-.01;
    a+=1.-smoothstep(.0004,.012+1.65*r,h);
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
  }
  return pow(1.-.93*a/20.,1.55);
}
