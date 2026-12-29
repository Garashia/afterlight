// Three hands us the shadow texture after its light-space depth pass.
// Pigments are chosen in display space, then decoded for the HDR framebuffer.
#include <packing>
varying vec3 worldPt,worldN;
varying vec2 brushUV;
varying float seed;
uniform vec3 albedo,keyDir;
uniform sampler2D paint,contact;
uniform int part,look,levels,day;
uniform bool painted,occlude;
uniform float metal;
#if NUM_DIR_LIGHT_SHADOWS > 0
uniform sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];
#endif

float visibleAt(vec3 p){
  #if NUM_DIR_LIGHT_SHADOWS > 0
    vec3 q=(directionalShadowMatrix[0]*vec4(p,1.)).xyz;
    if(any(greaterThan(abs(q.xy-.5),vec2(.5))))return 1.;
    float lit=0.;
    for(int i=0;i<4;i++){
      vec2 d=vec2(i<2?-1.:1.,i%2==0?1.:-1.);
      float z=unpackRGBAToDepth(texture2D(directionalShadowMap[0],q.xy+d*.00063));
      lit+=.25*step(q.z-.00019,z);
    }
    return lit;
  #else
    return 1.;
  #endif
}
float foot(vec2 p){
  if(!occlude||max(abs(p.x),abs(p.y))>.244)return 1.;
  float shade=0.;
  vec2 dir=vec2(.707,.707);
  for(int i=0;i<12;i++){
    float r=.0004+.019*pow((float(i)+.5)/12.,2.);
    float h=texture2D(contact,(p+r*dir)*2.+.5).r*.2-.01;
    shade+=1.-smoothstep(.001,.009+r*1.65,h);
    dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
  }
  return 1.-.068*shade;
}
float edge(float t,float x){
  float a=max(.002,min(.035,fwidth(x)*.62));
  return smoothstep(t-a,t+a,x);
}
float cel(float x){
  float n=float(levels-1);
  float value=0.;
  for(int i=0;i<5;i++){
    if(i>=levels-1)break;
    value+=edge((float(i)+.5)/n,x);
  }
  return value/n;
}
vec3 enamel(vec3 tex){
  float l=dot(tex,vec3(.3,.6,.1));
  float golden=smoothstep(.04,.19,tex.r-tex.b)*smoothstep(.21,.55,tex.r);
  float red=smoothstep(.25,.42,tex.r-tex.g)*smoothstep(.12,.3,tex.r);
  vec3 base=mix(vec3(.18,.215,.295),vec3(.32,.4,.46),smoothstep(.085,.31,l));
  base=mix(base,vec3(1.,.93,.76),smoothstep(.36,.59,l));
  base=mix(base,vec3(1.,.64,.24),golden);
  return mix(base,vec3(1.,.18,.12),red*(1.-smoothstep(.18,.34,tex.g)));
}
vec3 glass(vec3 p,vec3 n,vec3 v,float light,bool facets){
  // The front element is a convex surface. Its highlight follows the eye.
  vec2 uv=(p.xy-vec2(.00992255,.03355396))/.01865;
  bool front=p.z>.06&&dot(uv,uv)<1.09;
  vec3 r=reflect(-v,n);
  float f=1.-max(0.,dot(v,n));
  float d=length(uv);
  float level=clamp(.38+.46*r.y+.21*r.x+.1*seed,0.,1.);
  if(!facets)level=cel(level);
  vec3 c=mix(vec3(.055,.095,.2),vec3(.11,.67,.79),level);
  if(front){
    if(!facets){
      c*=.52+.48*edge(.52,d);
      c+=vec3(.14,.44,.46)*(1.-edge(.025,abs(d-.82)));
      c*=1.-.65*edge(.91,d);
    }else c*=.61+.57*seed;
    vec2 pt=uv+v.xy*.45;
    vec2 h=mat2(.84,.54,-.54,.84)*(pt-vec2(-.4,.45));
    float slab=facets?max(abs(h.x)*.7,abs(h.y)):length(h*vec2(.62,1.));
    c=mix(c,vec3(1.,.98,.85),1.-edge(.135,slab));
    c=mix(c,vec3(.88,1.,1.),1.-edge(.065,length(pt-vec2(.02,.59))));
    c+=vec3(.18,.34,.42)*(1.-edge(.075,abs(d-.695)))*edge(.35,uv.x-uv.y);
  }else{
    c=mix(c,vec3(.77,.98,1.),.6*edge(.7,level));
  }
  return c*(.83+.17*light)+vec3(.3,.65,.8)*f*f;
}
void main(){
  bool facets=look>=2;
  bool toon=look!=2;
  vec3 v=normalize(cameraPosition-worldPt);
  vec3 n=normalize(worldN);
  if(!gl_FrontFacing)n=-n;
  vec3 tex=pow(max(albedo,vec3(0.)),vec3(.45455));
  if(painted)tex*=pow(max(texture2D(paint,brushUV,part==1||part==2?1.45:0.).rgb,vec3(0.)),vec3(.45455));
  float jitter=facets?seed-.5:0.;
  if(part==1||part==3)jitter*=.56;
  if(part==5)jitter*=.69;
  float ndl=dot(n,keyDir);
  float vis=visibleAt(worldPt+n*.00032);
  float lambert=clamp(.34+.56*ndl+.18*n.y+jitter*.25,0.,1.);
  float lit=lambert*(.41+.59*vis);
  float tone=toon?cel(lit):lit;
  vec3 cold=vec3(.50,.59,.81), warm=vec3(1.12,1.01,.84);
  if(day==1){cold=vec3(.46,.62,.69);warm=vec3(.96,1.09,1.16);}
  if(day==2){cold=vec3(.23,.34,.69);warm=vec3(1.04,.55,.35);}
  vec3 light=mix(cold,warm,tone);
  vec3 pigment=tex;
  float shine=metal;
  if(part==1||part==2){
    pigment=enamel(tex);
    if(facets)pigment=mix(pigment,vec3(.265,.34,.45),.24);
    shine=.68;
  }else if(part==3){
    pigment=mix(vec3(.19,.078,.115),vec3(.7,.32,.17),smoothstep(.07,.47,tex.r));
    shine=.1;
  }else if(part==5){
    // Wood grain is locked to the table, even when the camera moves.
    vec2 p=worldPt.xz;
    float board=floor((p.y+.02)/.066);
    float x=fract((p.y+.02)/.066);
    float grain=sin(720.*p.y+2.4*sin(44.*p.x+board)+1.2*sin(p.x*19.+p.y*80.));
    float k=.12*fract(board*.618)+.06*edge(.87,grain);
    pigment=mix(vec3(.74,.39,.25),vec3(1.,.72,.43),.43+k);
    if(facets)pigment=vec3(.85,.57,.355)+jitter*vec3(.21,.31,.24);
    else pigment*=.78+.22*smoothstep(.001,.011,min(x,1.-x));
    shine=0.;
  }else if(part==6){
    pigment=tex*1.06;
    shine=.08;
  }else if(part==7){
    pigment=vec3(1.,.695,.24);
    shine=1.;
  }else if(part==8){
    pigment=mix(vec3(.19,.225,.29),tex,.44);
    shine=.53;
  }else if(!painted) {
    pigment=max(tex,vec3(.095,.13,.195));
  }
  vec3 c=pigment*light;
  float spec=max(dot(n,normalize(v+keyDir)),0.);
  float rim=1.-clamp(dot(n,v),0.,1.);
  float strip=dot(reflect(-v,n),normalize(vec3(.35,.86,.44)));
  float glint=toon?edge(.89,spec):pow(spec,12.);
  float litRim=(toon?edge(.68,rim):rim*rim)*(.65+.35*n.y);
  c+=shine*(vec3(.96,.77,.5)*glint*vis*.55+vec3(.31,.6,.74)*litRim*.75+
            vec3(.5,.65,.73)*edge(.78,strip)*.43);
  if(part==5)c*=foot(worldPt.xz);
  if(part==4)c=glass(worldPt,n,v,tone,facets);
  if(facets&&part!=5)c=c*(1.+.39*jitter)+vec3(.09,.104,.14)*jitter;
  if(look==3)c=mix(c,vec3(dot(c,vec3(.22,.67,.11)))*vec3(.81,1.,1.23),.14);
  gl_FragColor=vec4(pow(clamp(c,vec3(.008),vec3(1.)),vec3(2.2)),1.);
}
