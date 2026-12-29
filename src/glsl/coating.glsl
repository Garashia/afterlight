// Approximate a single dielectric film using the Airy reflectance formula.
// Representative wavelengths are in nanometres. This is an RGB approximation,
// not a spectral integration. Incident medium air, substrate optical glass.
vec3 airyCoating(float cosA,float thickness){
  float n1=1.38, n2=1.61;
  float sinSq=1.-cosA*cosA;
  float cosB=sqrt(max(0.,1.-sinSq/(n1*n1)));
  float cosC=sqrt(max(0.,1.-sinSq/(n2*n2)));
  float s01=(cosA-n1*cosB)/(cosA+n1*cosB);
  float s12=(n1*cosB-n2*cosC)/(n1*cosB+n2*cosC);
  float p01=(n1*cosA-cosB)/(n1*cosA+cosB);
  float p12=(n2*cosB-n1*cosC)/(n2*cosB+n1*cosC);
  vec3 phase=cos(12.5663706*n1*thickness*cosB/vec3(630.,532.,458.));
  vec3 tS=2.*s01*s12*phase, tP=2.*p01*p12*phase;
  vec3 rs=(s01*s01+s12*s12+tS)/(1.+s01*s01*s12*s12+tS);
  vec3 rp=(p01*p01+p12*p12+tP)/(1.+p01*p01*p12*p12+tP);
  return .5*(rs+rp);
}
