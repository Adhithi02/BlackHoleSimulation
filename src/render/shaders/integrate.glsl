float rayAcceleration(float u, bool potential) {
  return potential ? -u + 1.5 * u * u : -u;
}

void integrateRay(inout float u, inout float w, inout float phi, float h, bool potential) {
  float k1u = w;
  float k1w = rayAcceleration(u, potential);
  float k2u = w + 0.5 * h * k1w;
  float k2w = rayAcceleration(u + 0.5 * h * k1u, potential);
  float k3u = w + 0.5 * h * k2w;
  float k3w = rayAcceleration(u + 0.5 * h * k2u, potential);
  float k4u = w + h * k3w;
  float k4w = rayAcceleration(u + h * k3u, potential);
  u += h * (k1u + 2.0 * k2u + 2.0 * k3u + k4u) / 6.0;
  w += h * (k1w + 2.0 * k2w + 2.0 * k3w + k4w) / 6.0;
  phi += h;
}

vec3 escapeDirection(float u, float w, float phi, vec3 e1, vec3 e2) {
  float safeU = max(u, 1e-5);
  float radius = 1.0 / safeU;
  vec3 radial = cos(phi) * e1 + sin(phi) * e2;
  vec3 tangent = -sin(phi) * e1 + cos(phi) * e2;
  float drDphi = -w / (safeU * safeU);
  return normalize(drDphi * radial + radius * tangent);
}
