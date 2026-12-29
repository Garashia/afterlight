// Reweight just the reflected lobe. Keep the transmitted light and scene depth.
float vcos=max(.015,abs(dot(normal,normalize(vViewPosition))));
vec3 coat=airyCoating(vcos,uFilmNM);
float bare=.054+.946*pow(1.-vcos,5.);
vec3 weight=clamp(coat/bare,vec3(.12),vec3(1.35));
if(uCoated){
  outgoingLight=totalDiffuse+totalSpecular*weight+totalEmissiveRadiance;
}
