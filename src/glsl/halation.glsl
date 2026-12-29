// Soft threshold in linear light. A wider, slightly warmer secondary lobe
// suggests scattering around strong highlights in the virtual taking lens.
vec3 glowAt(vec2 p){
  vec3 levels=vec3(0.);
  vec2 off=vec2(px.x,px.y)*3.5;
  for(int i=0;i<4;i++){
    vec2 dir=vec2(i<2?1.:-1.,i%2==0?1.:-1.);
    vec3 sampleA=textureLod(beauty,p+off*dir,2.7).rgb;
    vec3 sampleB=textureLod(beauty,p+off*dir*4.,4.8).rgb;
    levels+=max(sampleA-.7,vec3(0.))*.019+max(sampleB-.46,vec3(0.))*vec3(.022,.017,.013);
  }
  return min(levels,vec3(.45));
}
