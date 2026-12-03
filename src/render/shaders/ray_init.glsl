vec3 safeNormalize(vec3 value) {
  float magnitude = length(value);
  return magnitude > 1e-6 ? value / magnitude : vec3(0.0, 0.0, 1.0);
}

struct RayInit {
  float u;
  float w;
  float c;
  float epsilon;
  vec3 e1;
  vec3 e2;
  bool radial;
  bool outward;
};

// P2 Path A (outside horizon, observer moving with local static-frame velocity camVelocity)
// and Path B (inside horizon, radial free-fall with Killing energy killingE and radial
// proper velocity rDotO). camVelocity is zero and killingE/rDotO are unused outside.
RayInit initRay(
  vec3 cameraPosition,
  vec3 viewDirection,
  vec3 camVelocity,
  bool insideHorizon,
  float killingE,
  float rDotO
) {
  RayInit ray;
  float r = length(cameraPosition);
  vec3 rHat = safeNormalize(cameraPosition);
  vec3 nPrime = safeNormalize(viewDirection);
  ray.e1 = rHat;
  ray.u = 1.0 / max(r, 1e-6);

  if (insideHorizon) {
    float c = dot(nPrime, rHat);
    float ell = r * sqrt(max(0.0, 1.0 - c * c));
    ray.c = c;
    ray.epsilon = killingE - c * rDotO;
    ray.radial = ell < 1e-4;
    ray.outward = rDotO - c * killingE > 0.0;
    if (ray.radial) {
      ray.e2 = vec3(0.0);
      ray.w = 0.0;
      return ray;
    }
    float pr = rDotO - c * killingE;
    ray.w = pr / ell;
    ray.e2 = safeNormalize(nPrime - c * rHat);
    return ray;
  }

  vec3 kPrime = -nPrime;
  float v = length(camVelocity);
  vec3 vHat = v > 1e-9 ? camVelocity / v : vec3(0.0, 0.0, 1.0);
  float kPar = dot(kPrime, vHat);
  float gamma = 1.0 / sqrt(max(1e-9, 1.0 - v * v));
  float Es = gamma * (1.0 + dot(camVelocity, kPrime));
  vec3 kHatS = (kPrime + (gamma * (kPar + v) - kPar) * vHat) / max(Es, 1e-6);
  vec3 nStatic = -kHatS;

  float localF = max(1e-6, 1.0 - 1.0 / max(r, 1e-6));
  float sqrtF = sqrt(localF);
  ray.epsilon = sqrtF * Es;
  ray.c = dot(nStatic, rHat);
  float sinPsi = sqrt(max(0.0, 1.0 - ray.c * ray.c));
  ray.radial = sinPsi < 1e-4;
  ray.outward = ray.c > 0.0;
  if (ray.radial) {
    ray.e2 = vec3(0.0);
    ray.w = 0.0;
    return ray;
  }
  ray.e2 = safeNormalize(nStatic - ray.c * rHat);
  ray.w = -ray.c * sqrtF / (r * sinPsi);
  return ray;
}
