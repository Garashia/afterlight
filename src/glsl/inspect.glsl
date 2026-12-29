// False-colour views, in display space. These are diagnostics, not linear lighting.
uniform int diagnostic;
uniform vec3 sunDir;
uniform mat4 invProj,camWorld,shadowMatrix;
uniform sampler2D shadowTex;
#include <packing>
vec3 unprojectAt(vec2 p){
  vec4 v=invProj*vec4(p*2.-1.,texture2D(zBuf,p).r*2.-1.,1.);
  return v.xyz/v.w;
}
vec3 inspectPixel(){
  vec3 p=unprojectAt(uv0);
  float z=-p.z;
  if(diagnostic==1)return vec3(1.-smoothstep(.055,.6,z));
  if(diagnostic==2){
    vec3 n=normalize(cross(dFdx(p),dFdy(p)));
    return n*.5+.5;
  }
  if(diagnostic==3){
    vec3 shadow=(shadowMatrix*camWorld*vec4(p,1.)).xyz;
    if(any(greaterThan(abs(shadow.xy-.5),vec2(.5))))return vec3(.2);
    float blocker=unpackRGBAToDepth(texture2D(shadowTex,shadow.xy));
    float mask=step(shadow.z-.001,blocker);
    return mix(vec3(.07,.12,.2),vec3(1.,.815,.51),mask);
  }
  if(diagnostic==4)return texture2D(shafts,uv0).rgb*6.;
  if(diagnostic==5)return vec3(ambient(z));
  float factor=clamp((z-focus)*coc/z/10.,-1.,1.);
  return mix(vec3(.1),factor<0.?vec3(.18,.65,1.):vec3(1.,.47,.12),abs(factor));
}
