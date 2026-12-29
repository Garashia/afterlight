attribute float facetSeed;
varying vec3 worldPt, worldN;
varying vec2 brushUV;
varying float seed;
void main(){
  vec4 p = modelMatrix * vec4(position,1.);
  worldPt = p.xyz;
  // All props are at unit scale. Use the inverse transpose for the view transform.
  worldN = normalize((vec4(normalMatrix * normal,0.) * viewMatrix).xyz);
  brushUV = uv;
  seed = facetSeed;
  gl_Position = projectionMatrix * viewMatrix * p;
}
