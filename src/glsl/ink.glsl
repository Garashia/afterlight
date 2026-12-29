// Depth curvature isolates silhouettes and sharp creases, while a tilted
// planar surface has nearly constant depth differences in opposite directions.
uniform int look, daylight;
uniform float ink;
float crease(vec2 du,float z){
  float a=depth(uv0+du)-z,b=depth(uv0-du)-z;
  float t=abs(a+b)/max(z,.055);
  return smoothstep(.0025,.013,t);
}
vec3 illustration(vec3 color){
  float z=depth(uv0);
  if(z>zFar*.98){
    vec3 lo=daylight==0?vec3(.99,.82,.63):daylight==1?vec3(.74,.85,.93):vec3(.46,.28,.49);
    vec3 hi=daylight==0?vec3(.56,.77,.79):daylight==1?vec3(.29,.51,.68):vec3(.045,.09,.2);
    color=pow(mix(lo,hi,smoothstep(.54,1.04,uv0.y)),vec3(2.2));
  }
  if(uv0.x<divide)return color;
  if(aoOn)color*=mix(1.,ambient(z),.68);
  if(look!=2&&ink>.001){
    vec2 d=ink*px*clamp(1./(900.*px.y),.87,2.2);
    float line=max(crease(vec2(d.x,0.),z),crease(vec2(0.,d.y),z));
    line=max(line,max(crease(d*.7071,z),crease(vec2(-d.x,d.y)*.7071,z)));
    color=mix(color,vec3(.003,.0045,.012),line*min(1.,ink*1.45));
  }
  return color;
}
