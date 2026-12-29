varying vec2 uv0;
uniform sampler2D beauty,zBuf,shafts;
uniform float zNear,zFar,focus,coc,grain;
uniform vec2 px;
uniform bool fogOn,aoOn,isTrace,fast,dofOn,glowOn;
uniform float divide,exposure;
float depth(vec2 p){
  float d=texture2D(zBuf,p).r;
  return zNear*zFar/(zFar-d*(zFar-zNear));
}
float noise(vec2 p){ return fract(52.982*fract(dot(p,vec2(.06711056,.00583715)))); }
float ambient(float z){
  if(z>.7)return 1.;
  vec2 stepUV=vec2(px.x/px.y,1.)*.008/max(z,.08);
  float occ=0.;
  vec2 dir=vec2(.819,.574);
  for(int i=0;i<8;i++){
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
    vec2 du=dir*stepUV*(.2+.09*float(i));
    float a=z-depth(uv0+du),b=z-depth(uv0-du);
    // Paired depth samples cancel a local planar slope.
    float pair=clamp(a,-.014,.014)+clamp(b,-.014,.014);
    occ+=smoothstep(.0004,.005,pair)*(1.-smoothstep(.018,.065,max(abs(a),abs(b))));
  }
  return max(.44,1.-occ*.082);
}
vec3 lensBlur(vec3 center,float z,float rnd){
  float rad=min(abs((z-focus)/z)*coc, .024/px.y);
  if(rad<.55)return center;
  float w=1.;
  vec3 sum=center;
  float theta=rnd*6.283185;
  vec2 dir=vec2(cos(theta),sin(theta));
  int count=fast?10:38;
  for(int i=0;i<38;i++){
    if(i>=count)break;
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
    float r=sqrt((float(i)+.5)/float(count))*rad;
    vec2 p=uv0+dir*px*r;
    float tapZ=depth(p);
    float ok=z>focus?smoothstep(z*.7,z*.99,tapZ):1.;
    float mip=max(0.,log2(max(1.,r*.34)));
    vec3 c=textureLod(beauty,p,mip).rgb;
    float k=ok*(1.+min(2.,max(c.r,max(c.g,c.b))*.28));
    sum+=c*k;w+=k;
  }
  return sum/w;
}
// INSPECT
// HALATION
// INK
void main(){
  if(diagnostic>0 && !isTrace){gl_FragColor=vec4(inspectPixel(),1.);return;}
  float rnd=noise(gl_FragCoord.xy);
  vec3 c=texture2D(beauty,uv0).rgb;
  if(look>0&&!isTrace){
    gl_FragColor=vec4(illustration(c)*exposure,1.);
    #include <colorspace_fragment>
    return;
  }
  if(uv0.x>=divide){
    if(!isTrace){
      float z=depth(uv0);
      if(dofOn)c=lensBlur(c,z,rnd);
      if(aoOn)c*=ambient(z);
      if(fogOn){
        vec4 media=texture2D(shafts,uv0);
        c=c*media.a+media.rgb;
      }
    }
    if(glowOn){
      c+=glowAt(uv0);
    }
    vec2 f=uv0-.5;
    c*=1.-.58*dot(f,f);
  }
  gl_FragColor=vec4(max(vec3(0.),c*exposure),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  if(uv0.x>=divide)gl_FragColor.rgb+=(rnd-.5)*grain;
}
