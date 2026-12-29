#include <packing>
uniform sampler2D zBuf,shadowTex;
uniform mat4 invProj,camWorld,shadowMatrix;
uniform vec3 sunCol,sunDir;
uniform float density;
uniform int steps;
varying vec2 uv0;
void main(){
  float z=texture2D(zBuf,uv0).r;
  vec4 p=invProj*vec4(uv0*2.-1.,z*2.-1.,1.);
  vec3 ray=mat3(camWorld)*(p.xyz/p.w);
  float dist=min(length(ray),.83);
  vec3 dir=normalize(ray);
  float mu=dot(dir,sunDir);
  float g=.46;
  float phase=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
  float ds=dist/float(steps);
  float seed=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 delta=(shadowMatrix*vec4(dir*ds,0.)).xyz;
  vec3 pos=(shadowMatrix*camWorld[3]).xyz+delta*seed;
  float tr=1., sum=0., trans=exp(-ds*density);
  for(int i=0;i<40;i++){
    if(i>=steps)break;
    float blocker=unpackRGBAToDepth(texture2D(shadowTex,pos.xy));
    float lit=step(pos.z-.00015,blocker);
    if(any(greaterThan(abs(pos.xy-.5),vec2(.5))))lit=0.;
    sum+=lit*tr*(1.-trans);
    tr*=trans;
    pos+=delta;
  }
  gl_FragColor=vec4(sum*phase*sunCol,tr);
}
