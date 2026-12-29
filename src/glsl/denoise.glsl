// Cross bilateral à-trous-style reconstruction for low-spp path tracing previews.
// Fixed raster depth guides edges. Filter the display only, never the accumulator.
varying vec2 uv0;
uniform sampler2D src,zBuf;
uniform float zNear,zFar,footprint,samples;
uniform vec2 texelSize;
float depthAt(vec2 uv){
  return zNear*zFar/(zFar-texture2D(zBuf,uv).r*(zFar-zNear));
}
vec3 compressHDR(vec3 c){return c/(1.+dot(c,vec3(.2126,.7152,.0722)));}
void main(){
  vec3 c=texture2D(src,uv0).rgb;
  if(footprint==0.){gl_FragColor=vec4(c,1.);return;}
  float z=depthAt(uv0);
  float w=0.;vec3 total=vec3(0.);
  vec3 base=compressHDR(c);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 off=vec2(float(i),float(j));
    vec2 p=uv0+off*texelSize*footprint;
    vec3 tap=texture2D(src,p).rgb;
    vec3 dc=base-compressHDR(tap);
    float dz=(z-depthAt(p))/max(.002,z*.016*footprint);
    float ww=exp(-dot(off,off)*.61-dz*dz-dot(dc,dc)*(1.+sqrt(samples)));
    total+=ww*tap;w+=ww;
  }
  gl_FragColor=vec4(mix(c,total/max(w,1e-6),clamp(1.-samples/146.,.22,.95)),1.);
}
