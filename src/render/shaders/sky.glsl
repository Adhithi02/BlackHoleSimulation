in vec2 vUv;
out vec4 outColor;

uniform mat3 uViewBasis;
uniform vec2 uProjection;
uniform vec3 uCameraPos;
uniform samplerCube uSky;
uniform int uMaxSteps;
uniform float uDPhi;
uniform float uEscapeRadius;
uniform int uDebugMode;
uniform vec3 uDiskAxis;
uniform float uDiskRIn;
uniform float uDiskROut;
uniform float uDiskT0;
uniform float uDiskBrightness;
uniform float uDiskSpinSign;
uniform float uDiskTime;
uniform float uHoleSpin;      // a*: scales the pattern rotation only, spacetime stays Schwarzschild [APPROX]
uniform float uTdeBoost;      // extra accretion over the quiet rate (0 = no flare)
uniform float uTdeRc;         // debris circularisation radius (rs)
uniform vec3 uTdeImpactDir;   // direction from the hole to where the star was torn apart
uniform bool uDiskGrav;
uniform bool uDiskDoppler;
uniform bool uDiskEnabled;
uniform bool uAvatarEnabled;
uniform bool uSelfViewEnabled;
uniform bool uObjectsEnabled;
uniform bool uSkyGrid;
uniform vec3 uCamVelocity;
uniform bool uInsideHorizon;
uniform float uKillingE;
uniform float uRDotO;
uniform float uAvatarRadius;
uniform bool uBeaconEnabled;
uniform vec3 uBeaconDir;
uniform float uBeaconPulse;
uniform float uBeaconTemp;
uniform float uBeaconRadius;
uniform bool uTwinkleEnabled;
uniform float uSkyTime;
uniform bool uToneMap;
uniform float uExposure;
uniform int uSupersample; // sub-pixel ray samples averaged per pixel (see setZoom in renderer.ts)
uniform bool uWhiteHole; // [APPROX] flat spacetime here: no lensing, no disk — see renderPixel

const float B_CRIT = 2.598076211;

#include "ray_init.glsl"
#include "integrate.glsl"
#include "objects.glsl"
#include "avatar.glsl"

vec3 shiftedSky(vec3 sky, float epsilon) {
  float g = 1.0 / max(epsilon, 1e-4);
  vec3 tint = normalize(vec3(pow(g, -0.8), 1.0, pow(g, 0.8))) * sqrt(3.0);
  float gain = clamp(pow(g, 3.0), 0.02, 30.0);
  return sky * tint * gain;
}

vec3 overlaySkyGrid(vec3 color, vec3 direction) {
  float latitude = asin(clamp(direction.y, -1.0, 1.0));
  float longitude = atan(direction.z, direction.x);
  float latDistance = abs(sin(latitude * 12.0));
  float lonDistance = abs(sin(longitude * 12.0));
  float latWidth = max(fwidth(latitude * 12.0), 0.002);
  float lonWidth = max(fwidth(longitude * 12.0), 0.002);
  float latitudeLine = 1.0 - smoothstep(latWidth, latWidth * 2.0, latDistance);
  float longitudeLine = 1.0 - smoothstep(lonWidth, lonWidth * 2.0, lonDistance);
  float line = max(latitudeLine, longitudeLine);
  vec3 gridColor = vec3(0.25, 0.34, 0.46);
  float majorMeridianX = 1.0 - smoothstep(lonWidth, lonWidth * 3.0, abs(sin(longitude)));
  float majorMeridianZ = 1.0 - smoothstep(lonWidth, lonWidth * 3.0, abs(cos(longitude)));
  float equator = 1.0 - smoothstep(latWidth, latWidth * 3.0, abs(latitude));
  gridColor = mix(gridColor, vec3(1.0, 0.2, 0.16), majorMeridianX);
  gridColor = mix(gridColor, vec3(0.22, 0.4, 1.0), majorMeridianZ);
  gridColor = mix(gridColor, vec3(0.2, 0.95, 1.0), equator);
  vec3 axisX = vec3(1.0, 0.0, 0.0);
  vec3 axisZ = vec3(0.0, 0.0, 1.0);
  vec3 axisY = vec3(0.0, 1.0, 0.0);
  float markerX = 1.0 - smoothstep(0.015, 0.04, min(length(direction - axisX), length(direction + axisX)));
  float markerZ = 1.0 - smoothstep(0.015, 0.04, min(length(direction - axisZ), length(direction + axisZ)));
  float markerY = 1.0 - smoothstep(0.015, 0.04, min(length(direction - axisY), length(direction + axisY)));
  gridColor = mix(gridColor, vec3(1.0, 0.2, 0.16), markerX);
  gridColor = mix(gridColor, vec3(0.22, 0.4, 1.0), markerZ);
  gridColor = mix(gridColor, vec3(0.2, 0.95, 1.0), markerY);
  return mix(color, gridColor, line * 0.75);
}

vec3 debugOutcome(bool captured, bool escaped, float winding) {
  if (uDebugMode == 0) {
    return vec3(0.0);
  }
  if (uDebugMode == 2) {
    if (captured) return vec3(0.03, 0.0, 0.0);
    if (escaped) return vec3(0.0, 0.45, 0.05);
    return vec3(0.8, 0.45, 0.0);
  }
  float bands = 0.5 + 0.5 * cos(abs(winding) * 6.28318);
  return vec3(bands, 0.15, 1.0 - bands);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 345.45));
  p += dot(p, p + 34.345);
  return fract(p.x * p.y);
}

float noise21(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float turbulence(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise21(p);
    p = p * 2.03 + 13.7;
    amplitude *= 0.5;
  }
  return value;
}

// Blackbody colour (chromaticity only) for a temperature in kelvin, 1000-40000 K
// (fit to the Planckian locus; hotter than ~40000 K saturates to blue-white).
vec3 blackbodyKelvin(float kelvin) {
  float t = clamp(kelvin, 1000.0, 40000.0) / 100.0;
  float r = t <= 66.0 ? 1.0 : 1.29293618606 * pow(t - 60.0, -0.1332047592);
  float g = t <= 66.0
    ? 0.39008157876 * log(t) - 0.63184144378
    : 1.12989086089 * pow(t - 60.0, -0.0755148492);
  float b = t >= 66.0 ? 1.0 : (t <= 19.0 ? 0.0 : 0.54320678911 * log(t - 10.0) - 1.19625408914);
  return clamp(vec3(r, g, b), 0.0, 1.0);
}

// Home beacon at infinity, added on rays that escape to the sky, so every lensed image of
// it (and an Einstein ring when it sits behind the hole) appears. g = 1/epsilon is the
// sky blueshift: colour T*g, brightness ~ g^4 (capped for display).
vec3 beaconLight(vec3 skyDirection, float epsilon) {
  float g = 1.0 / max(epsilon, 1e-4);
  float angle = length(normalize(skyDirection) - uBeaconDir);
  float core = smoothstep(uBeaconRadius, uBeaconRadius * 0.3, angle);
  float halo = exp(-angle / (uBeaconRadius * 2.5)) * 0.35;
  float gain = min(pow(g, 4.0), 60.0);
  return blackbodyKelvin(uBeaconTemp * g) * (core + halo) * uBeaconPulse * gain;
}

// Star twinkle driven by distant time (uSkyTime), so it fast-forwards with time warp.
// Applied to bright sky texels only (stars), per small cell of sky direction.
vec3 twinkleStars(vec3 sky, vec3 skyDirection) {
  float luminance = dot(sky, vec3(0.2126, 0.7152, 0.0722));
  float starMask = smoothstep(0.18, 0.5, luminance);
  vec3 cell = floor(normalize(skyDirection) * 380.0);
  float h1 = hash21(cell.xy + cell.z * 17.13);
  float h2 = hash21(cell.yz + cell.x * 3.71);
  float wave = sin(6.2831853 * (uSkyTime * (0.6 + 1.2 * h2) + h1));
  return sky * mix(1.0, 1.0 + 0.55 * wave, starMask);
}

// Novikov-Thorne flux shape S(rho)/S_MAX, S = Q/rho^3 [EXACT, see physics/accretion.ts]. Q has a
// double zero at rho = 3 and the closed form cancels badly in float32 there, so close to the ISCO
// a polynomial fit of Q/(rho-3)^2 (error < 1e-5) is used instead.
float ntShape(float rho) {
  if (rho <= 3.0) return 0.0;
  float q;
  float d = rho - 3.0;
  if (d < 0.4) {
    q = d * d * (0.11111016 + d * (-0.11721480 + d * (0.09829875 + d * (-0.06912613 + d * 0.02993867))));
  } else {
    float x = sqrt(2.0 * rho);
    float numerator = x - 2.4494897 + 0.8660254 * log((0.17157288 * (x + 1.7320508)) / (x - 1.7320508));
    q = numerator / (x * (1.0 - 1.5 / rho));
  }
  return max(q, 0.0) / (rho * rho * rho) / 9.167158e-4;
}

vec4 diskEmission(
  float hitU,
  float hitW,
  float hitPhi,
  vec3 hitPosition,
  vec3 e1,
  vec3 e2,
  float epsilon
) {
  float radius = length(hitPosition);
  vec3 rHat = normalize(hitPosition);
  vec3 radial = cos(hitPhi) * e1 + sin(hitPhi) * e2;
  vec3 phiHat = -sin(hitPhi) * e1 + cos(hitPhi) * e2;
  float safeU = max(hitU, 1e-4);
  float drDphi = -hitW / (safeU * safeU);
  float localF = max(1e-5, 1.0 - 1.0 / radius);
  vec3 photonForward = -normalize((drDphi / sqrt(localF)) * radial + radius * phiHat);
  float speed = sqrt(1.0 / max(0.001, 2.0 * (radius - 1.0)));
  vec3 gasVelocity = uDiskSpinSign * speed * normalize(cross(uDiskAxis, rHat));
  float gamma = inversesqrt(max(1e-5, 1.0 - dot(gasVelocity, gasVelocity)));
  float gravitational = uDiskGrav ? sqrt(localF) : 1.0;
  float doppler = uDiskDoppler ? gamma * (1.0 - dot(gasVelocity, photonForward)) : 1.0;
  float g = gravitational / max(1e-4, epsilon * doppler);

  // Pattern angular velocity 2/((2r)^1.5 + s a*): Schwarzschild at a* = 0 [APPROX: spin changes
  // the pattern rate only; gas velocity and redshift stay Schwarzschild].
  float omega = 2.0 / (pow(2.0 * radius, 1.5) + uDiskSpinSign * uHoleSpin);
  // Gas pattern in the disk plane, carried round the hole at the local Keplerian rate omega(r)
  // (inner gas laps the outer: the pattern shears), in the same sense as the gas velocity.
  vec3 planeU = normalize(abs(uDiskAxis.y) < 0.99 ? cross(vec3(0.0, 1.0, 0.0), uDiskAxis) : cross(vec3(1.0, 0.0, 0.0), uDiskAxis));
  vec3 planeV = cross(uDiskAxis, planeU);
  float spinAngle = -uDiskSpinSign * omega * uDiskTime;
  float cs = cos(spinAngle);
  float sn = sin(spinAngle);
  vec2 inPlane = vec2(dot(hitPosition, planeU), dot(hitPosition, planeV));
  vec2 polar = vec2(cs * inPlane.x - sn * inPlane.y, sn * inPlane.x + cs * inPlane.y);
  float turbulenceValue = 0.7 + 0.6 * turbulence(polar * 0.9);
  // Temperature relative to the peak of the Novikov-Thorne profile (T ~ F^(1/4)); T0 (kelvin) is
  // that peak and comes from the selected black hole. Brightness uses the shape only
  // (auto-exposure), colour uses the real temperature.
  // A tidal-disruption flare adds uTdeBoost x the quiet flux inside the debris ring radius (falling
  // off outside it) plus a hot arc starting at the impact azimuth and trailing downstream.
  float tdeRing = radius <= uTdeRc ? 1.0 : exp(-(radius - uTdeRc) / (0.25 * uTdeRc));
  float shape = ntShape(radius);
  float flux = shape * (1.0 + uTdeBoost * tdeRing);
  if (uTdeBoost > 0.0) {
    vec3 impactInPlane = uTdeImpactDir - dot(uTdeImpactDir, uDiskAxis) * uDiskAxis;
    float impactAz = atan(dot(impactInPlane, planeV), dot(impactInPlane, planeU));
    float hitAz = atan(dot(hitPosition, planeV), dot(hitPosition, planeU));
    float dAz = mod(uDiskSpinSign * (hitAz - impactAz), 6.2831853);
    float ringWidth = 0.1 * uTdeRc;
    float radial2 = (radius - uTdeRc) / ringWidth;
    flux += 0.5 * uTdeBoost * ntShape(uTdeRc) * exp(-dAz / 1.5) * exp(-radial2 * radial2);
  }
  float temperatureShape = pow(max(flux, 0.0), 0.25) * turbulenceValue;
  float temperature = clamp(0.75 * temperatureShape, 0.0, 1.0);
  float intensity = uDiskBrightness * pow(max(g, 0.0), 4.0) * (0.25 + 0.75 * temperature);
  float innerFade = smoothstep(uDiskRIn, uDiskRIn + 0.35, radius);
  float outerFade = 1.0 - smoothstep(uDiskROut - 1.0, uDiskROut, radius);
  // Coverage depends on geometry only; brightness carries I ∝ g⁴ as HDR (bloom handles the
  // highlights). Previously intensity was applied to both, leaving the disk ~5% bright.
  float alpha = clamp((0.45 + 0.45 * temperature) * innerFade * outerFade, 0.0, 0.92);
  float shiftedLevel = clamp(g * temperature, 0.0, 1.0);
  // Display colour [APPROX]: the real disk temperatures (1e5–1e7 K for Sgr A* / Cygnus X-1) all
  // clip to the same blue-white, hiding the radial and Doppler colour shifts. Compress the peak
  // logarithmically (hotter holes read bluer) and apply the local ratio g·shape as a power
  // law, so the disk grades from orange outside to blue-white inside and the approaching side
  // (g > 1) is bluer than the receding side.
  float peakK = 4500.0 + 2500.0 * log(max(uDiskT0, 1000.0) / 10000.0) / 2.302585;
  float displayK = clamp(peakK * pow(max(g * temperatureShape, 0.05), 0.7), 1800.0, 40000.0);
  vec3 color = blackbodyKelvin(displayK) * (0.55 + 0.45 * shiftedLevel);
  // Soft-knee the HDR level (≈ x for dim gas, saturating near 1.3) so bright, beamed gas keeps its
  // hue instead of clipping every channel to white; bloom still picks up the highlights.
  float level = intensity * 1.6;
  level = 1.3 * level / (1.0 + level);
  return vec4(color * level, alpha);
}

vec3 renderPixel(vec2 p) {
  // Three.js cameras look down local -Z (+X right, +Y up; vUv.y = 1 is the top of the
  // screen). Using +Z here rendered the hemisphere behind the camera.
  vec3 localView = normalize(vec3(p * uProjection, -1.0));
  vec3 viewDirection = normalize(uViewBasis * localView);
  vec3 radialDirection = normalize(uCameraPos);
  float radius = length(uCameraPos);
  float cameraF = max(1e-6, 1.0 - 1.0 / radius);

  if (uDebugMode == 1) {
    return texture(uSky, viewDirection).rgb;
  }

  if (uWhiteHole) {
    // [APPROX] In this universe mass pushes spacetime out instead of curving it in: no lensing,
    // no disk, nothing orbits it — light travels in straight lines right up to a plain glowing
    // sphere at u=1. A simple ray/sphere test stands in for the (unmodeled) real optics of that.
    float tca = -dot(uCameraPos, viewDirection);
    float d2 = dot(uCameraPos, uCameraPos) - tca * tca;
    if (tca > 0.0 && d2 < 1.0) {
      float thc = sqrt(1.0 - d2);
      vec3 n = normalize(uCameraPos + viewDirection * (tca - thc));
      float churn = turbulence(vec2(atan(n.z, n.x) * 3.0, n.y * 5.0 - uSkyTime * 0.2));
      float limb = pow(max(dot(n, -viewDirection), 0.0), 0.6);
      return mix(vec3(1.5, 1.1, 0.7), vec3(2.4, 2.2, 2.0), limb) * (0.55 + 0.85 * churn);
    }
    vec3 flatSky = texture(uSky, viewDirection).rgb;
    if (uTwinkleEnabled) flatSky = twinkleStars(flatSky, viewDirection);
    return flatSky;
  }

  RayInit ray = initRay(uCameraPos, viewDirection, uCamVelocity, uInsideHorizon, uKillingE, uRDotO);
  bool captured = false;
  bool escaped = false;
  float phi = 0.0;
  vec3 diskColor = vec3(0.0);
  float diskAlpha = 0.0;
  bool avatarLeft = false;
  bool avatarHit = false;
  vec3 avatarColor = vec3(0.0);
  float avatarMiss = 1e9;       // closest return of the ray to your eye (rs)
  float avatarMissDelay = 0.0;  // proper delay at that point
  int avatarMissLap = 1;
  vec3 objColor = vec3(0.0);
  float objAlpha = 0.0;
  int objMask = (uObjectsEnabled && !ray.radial) ? objectCandidateMask(ray.e1, ray.e2) : 0;

  if (ray.radial) {
    captured = !ray.outward;
    escaped = ray.outward;
  } else {
    bool diskOn = uDiskEnabled && uDebugMode == 0;
    // The ray point at phi = 0 is the camera. One point per step is shared by the disk,
    // object and avatar tests (each used to recompute it with its own cos/sin).
    vec3 prevPoint = (1.0 / max(ray.u, 1e-4)) * ray.e1;
    float prevSide = dot(prevPoint, uDiskAxis);
    // Objects: phi at which the ray can next come near a candidate (see objectPhiGap).
    float objNextPhi = 0.0;
    float maxStep = 3.0 * uDPhi;
    // Self-view light delay: distant time along the ray, dt/dφ = (1/b)/(f u²), 1/b² = w² + u² − u³.
    float invB = sqrt(max(0.0, ray.w * ray.w + ray.u * ray.u - ray.u * ray.u * ray.u));
    float travelTime = 0.0;
    float sqrtCameraF = sqrt(cameraF);
    for (int step = 0; step < 2000; step++) {
      if (step >= uMaxSteps) break;
      // Adaptive dPhi (S2-R8): finer near the hole, 3× coarser beyond r ≈ 6.7 where rays are
      // nearly straight (RK4 error there is negligible) — most escaping rays finish much sooner.
      float h = uDPhi * (ray.u > 0.5 ? 0.5 : (ray.u < 0.15 ? 3.0 : 1.0));
      float u0 = ray.u;
      float w0 = ray.w;
      float phi0 = phi;
      integrateRay(ray.u, ray.w, phi, h, true);
      vec3 point = (1.0 / max(ray.u, 1e-4)) * (cos(phi) * ray.e1 + sin(phi) * ray.e2);

      if (diskOn) {
        float side = dot(point, uDiskAxis);
        if (((prevSide < 0.0 && side >= 0.0) || (prevSide > 0.0 && side <= 0.0)) && diskAlpha < 0.995) {
          float crossing = prevSide / (prevSide - side);
          float hitU = mix(u0, ray.u, crossing);
          float hitW = mix(w0, ray.w, crossing);
          float hitPhi = mix(phi0, phi, crossing);
          vec3 hitPosition = (1.0 / max(hitU, 1e-4)) * (cos(hitPhi) * ray.e1 + sin(hitPhi) * ray.e2);
          float hitRadius = length(hitPosition);
          if (hitRadius >= uDiskRIn && hitRadius <= uDiskROut) {
            vec4 emission = diskEmission(hitU, hitW, hitPhi, hitPosition, ray.e1, ray.e2, ray.epsilon);
            diskColor = mix(diskColor, emission.rgb, (1.0 - diskAlpha) * emission.a);
            diskAlpha += (1.0 - diskAlpha) * emission.a;
          }
        }
        prevSide = side;
      }

      if (objMask != 0 && phi >= objNextPhi && objAlpha < 0.98) {
        float nextPhi = 1e9;
        for (int o = 0; o < MAX_OBJECTS; o++) {
          if (o >= uObjectCount) break;
          if ((objMask & (1 << o)) == 0) continue;
          if (segmentNearObject(prevPoint, point, o)) {
            vec3 hitColor;
            float hitAlpha = objectHitSegment(prevPoint, point, o, hitColor);
            if (hitAlpha > 0.0) {
              objColor = mix(objColor, hitColor, (1.0 - objAlpha) * hitAlpha);
              objAlpha += (1.0 - objAlpha) * hitAlpha;
            }
          }
          nextPhi = min(nextPhi, phi + objectPhiGap(o, phi, maxStep, ray.e1, ray.e2));
        }
        objNextPhi = nextPhi;
      }

      if (uAvatarEnabled) {
        float uMid = 0.5 * (u0 + ray.u);
        travelTime += h * invB / max(1e-6, (1.0 - uMid) * uMid * uMid);
        if (!avatarLeft) {
          avatarLeft = avatarOutside(point);
        } else if (phi > 3.0) {
          // Closest approach of this segment to the eye, for the sub-pixel band glow. Only for
          // light that has gone at least halfway round (returning light), not rays leaving you.
          vec3 seg = point - prevPoint;
          float tc = clamp(dot(uCameraPos - prevPoint, seg) / max(dot(seg, seg), 1e-12), 0.0, 1.0);
          float miss = length(prevPoint + seg * tc - uCameraPos);
          if (miss < avatarMiss) {
            avatarMiss = miss;
            avatarMissDelay = travelTime * sqrtCameraF;
            avatarMissLap = max(1, int(floor(phi / 6.2831853 + 0.5)));
          }
        }
        if (avatarLeft && (!avatarOutside(point) || !avatarOutside(prevPoint) ||
                   length(0.5 * (point + prevPoint) - uCameraPos) < 3.0 * uAvatarRadius)) {
          int lap = max(1, int(floor(phi / 6.2831853 + 0.5)));
          // Emitter and receiver are the same static observer, so the light comes back with
          // exactly the frequency it left with: g = 1 (no tint). [APPROX] when moving.
          if (avatarHitSegment(prevPoint, point, travelTime, travelTime * sqrtCameraF, lap, 1.0, avatarColor)) {
            avatarHit = true;
            break;
          }
        }
      }
      prevPoint = point;

      if (ray.u >= 50.0) {
        captured = true;
        break;
      }
      if (!uInsideHorizon && ray.u >= 1.0) {
        captured = true;
        break;
      }
      if (ray.u <= 1.0 / uEscapeRadius) {
        escaped = true;
        break;
      }
    }
  }

  vec3 color = debugOutcome(captured, escaped, phi / (2.0 * 3.14159265));
  if (avatarHit && uDebugMode == 0) {
    color = avatarColor;
  } else if (escaped && uDebugMode == 0) {
    vec3 skyDirection = ray.radial
      ? (ray.outward ? ray.e1 : -ray.e1)
      : escapeDirection(ray.u, ray.w, phi, ray.e1, ray.e2);
    vec3 skySample = texture(uSky, skyDirection).rgb;
    if (uTwinkleEnabled) skySample = twinkleStars(skySample, skyDirection);
    color = shiftedSky(skySample, ray.epsilon);
    if (uBeaconEnabled) color += beaconLight(skyDirection, ray.epsilon);
    if (uSkyGrid) color = overlaySkyGrid(color, normalize(skyDirection));
  }
  if (uDebugMode == 0 && uObjectsEnabled) {
    color = mix(color, objColor, objAlpha);
  }
  if (uDebugMode == 0 && uDiskEnabled) {
    color = mix(color, diskColor, diskAlpha);
  }
  if (uDebugMode == 0 && uAvatarEnabled && !avatarHit && avatarMiss < 1e8) {
    color += avatarBandGlow(avatarMiss, avatarMissDelay, avatarMissLap);
  }

  // S2-R6: analytic shadow circle, debug modes 2/3 only. Measured as the angle from the
  // direction to the hole (not |sin|, which also drew a mirror ring behind the camera).
  // Inside the photon sphere the shadow is wider than 90°. Valid for a static observer.
  if ((uDebugMode == 2 || uDebugMode == 3) && !uInsideHorizon && !avatarHit &&
      dot(uCamVelocity, uCamVelocity) < 1e-12) {
    float shadowSin = min(B_CRIT * sqrt(cameraF) / radius, 1.0);
    float shadowAngle = radius >= 1.5 ? asin(shadowSin) : 3.14159265 - asin(shadowSin);
    float viewAngle = acos(clamp(dot(viewDirection, -radialDirection), -1.0, 1.0));
    float shadowRing = smoothstep(0.006, 0.0, abs(viewAngle - shadowAngle));
    color = mix(color, vec3(0.25, 0.7, 1.0), shadowRing);
  }
  // Eye adaptation for the time-warp lab: deep in the well the whole sky is blueshifted and
  // brightened, so expose down by part of the camera's gain and roll off highlights.
  if (uToneMap && uDebugMode == 0) {
    color = vec3(1.0) - exp(-color * uExposure * 1.6);
  }
  if (uDebugMode == 0 && uSelfViewEnabled && uAvatarEnabled) {
    vec3 imageColor;
    if (avatarImageOverlay(p, radialDirection, imageColor)) color = imageColor;
  }
  return color;
}

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  int samples = clamp(uSupersample, 1, 4);
  if (samples <= 1) {
    outColor = vec4(renderPixel(p), 1.0);
    return;
  }
  // Jittered supersampling: near the photon sphere, nearby rays diverge exponentially (the
  // self-image band sits right on the critical impact parameter), so zooming in on it with a
  // single ray per pixel aliases into noise. Averaging a few sub-pixel ray directions smooths
  // that out, same idea as MSAA but applied to the ray tracer itself.
  vec2 pixelSize = fwidth(p);
  vec3 accum = vec3(0.0);
  for (int s = 0; s < 4; s++) {
    if (s >= samples) break;
    vec2 jitter = (vec2(hash21(p * 7.13 + float(s) * 3.1), hash21(p * 3.71 + float(s) * 5.7 + 17.0)) - 0.5) * pixelSize;
    accum += renderPixel(p + jitter);
  }
  outColor = vec4(accum / float(samples), 1.0);
}
