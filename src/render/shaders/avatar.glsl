// S6 + self-view: YOUR body, drawn inside the ray tracer so only light that actually comes back
// to you shows it. Every ray starts at your eye (the helmet centre); once it has left your bounding
// sphere, each later ray segment that comes back inside it is sphere-traced against the pilot
// figure (sdAstronaut from objects.glsl + a helmet beacon).
//
// Light delay: the shader accumulates the distant time dt along the ray, dt/dφ = (1/b)/(f u²),
// and draws the body as it was dt ago: the orientation comes from a history of your past
// orientations (sampled every uAvatarHistSpacing of sim time; mirrored by sampleAvatarHistory in
// src/sim/selfView.ts), and the helmet blink / lamp flash use your proper time at emission,
// τ_now − dt·√f (static observer). The figure is scaled up for visibility (AVATAR_RADIUS,
// disclosed as non-physical) and placed at the CURRENT position ([APPROX]: if you move, the
// image uses where you are now, not where you were).
//
// Local frame (units of AVATAR_RADIUS): x = your LEFT, y = up (head), z = the way you face.
// Port light (red) on the left glove, starboard light (green) on the right, lit amber backpack
// strip behind: front/back/sides are distinguishable in the band.

#define AVATAR_HISTORY 40
#define AVATAR_FLASHES 4
#define AVATAR_IMAGES 2

uniform vec3 uAvatarHistForward[AVATAR_HISTORY];
uniform vec3 uAvatarHistUp[AVATAR_HISTORY];
uniform int uAvatarHistCount;
uniform float uAvatarHistAge0;    // sim time since the newest history sample
uniform float uAvatarHistSpacing; // sim time between history samples
uniform vec3 uAvatarForwardNow;
uniform vec3 uAvatarUpNow;
uniform float uAvatarTau;         // ship proper time, wrapped to a multiple of the blink period
uniform float uAvatarBlinkPeriod; // proper time
uniform float uAvatarFlashAgo[AVATAR_FLASHES]; // proper time since each lamp flash (1e6 = none)
uniform bool uAvatarLapTint;
uniform float uPixelAngle; // radians per pixel (vertical), for the sub-pixel band glow
uniform int uAvatarImageCount;
uniform float uAvatarImageElevation[AVATAR_IMAGES];
uniform float uAvatarImageCoordinateDelay[AVATAR_IMAGES];
uniform float uAvatarImageProperDelay[AVATAR_IMAGES];
uniform float uAvatarImageAngle[AVATAR_IMAGES]; // true angular height of the whole body in the image (rad)

const float AVATAR_EYE_Y = 0.70;
const float AVATAR_EYE_Z = 0.24; // just outside the front of the helmet
const float AVATAR_BOUND = 1.1;

void avatarBasisAt(float delay, out vec3 forward, out vec3 up) {
  vec3 f0 = uAvatarForwardNow;
  vec3 u0 = uAvatarUpNow;
  vec3 f1 = f0;
  vec3 u1 = u0;
  float t = 0.0;
  if (uAvatarHistCount > 0) {
    if (delay <= uAvatarHistAge0) {
      f1 = uAvatarHistForward[0];
      u1 = uAvatarHistUp[0];
      t = delay / max(uAvatarHistAge0, 1e-4);
    } else {
      float x = (delay - uAvatarHistAge0) / uAvatarHistSpacing;
      int i = int(floor(x));
      if (i >= uAvatarHistCount - 1) {
        i = uAvatarHistCount - 1;
        x = float(i);
      }
      f0 = uAvatarHistForward[i];
      u0 = uAvatarHistUp[i];
      int j = min(i + 1, uAvatarHistCount - 1);
      f1 = uAvatarHistForward[j];
      u1 = uAvatarHistUp[j];
      t = x - float(i);
    }
  }
  vec3 fm = mix(f0, f1, t);
  forward = length(fm) > 1e-3 ? normalize(fm) : f0;
  vec3 um = mix(u0, u1, t);
  um -= forward * dot(um, forward);
  up = length(um) > 1e-3 ? normalize(um) : u0;
}

// Pilot = astronaut + helmet beacon. material: 0 suit, 1 visor, 2 backpack, 3 gloves/boots, 4 beacon.
float sdPilot(vec3 p, out int material) {
  float d = sdAstronaut(p, material);
  float beacon = length(p - vec3(0.0, 0.95, -0.04)) - 0.055;
  if (beacon < d) {
    material = 4;
    return beacon;
  }
  return d;
}

float sdPilotOnly(vec3 p) {
  int unused;
  return sdPilot(p, unused);
}

vec3 pilotNormal(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.002;
  return normalize(
    k.xyy * sdPilotOnly(p + k.xyy * e) +
    k.yyx * sdPilotOnly(p + k.yyx * e) +
    k.yxy * sdPilotOnly(p + k.yxy * e) +
    k.xxx * sdPilotOnly(p + k.xxx * e)
  );
}

// Lamp flash and helmet blink as they were at emission, τ_now − properDelay.
void avatarLights(float properDelay, out float lamp, out float blink) {
  lamp = 0.0;
  for (int k = 0; k < AVATAR_FLASHES; k++) {
    float since = uAvatarFlashAgo[k] - properDelay; // proper time since the flash, at emission
    if (since >= 0.0) lamp = max(lamp, exp(-since / 1.5));
  }
  float phase = fract((uAvatarTau - properDelay) / uAvatarBlinkPeriod);
  blink = exp(-phase * 9.0);
}

vec3 avatarLapTint(vec3 color, int lap) {
  if (!uAvatarLapTint) return color;
  if (lap >= 2) return mix(color, lap == 2 ? vec3(0.2, 0.9, 1.0) : vec3(1.0, 0.3, 0.9), 0.55);
  return mix(color, vec3(1.0, 0.85, 0.3), 0.25);
}

// When the band is thinner than a pixel (no zoom), a pixel whose ray returns within about a
// pixel's footprint of your eye gets your body's average light weighted by its coverage, so the
// band reads as a continuous thin line — and still shows the lamp flash and blink.
// footprint = return-distance per pixel ≈ pixelAngle × (d return / d angle) ≈ pixelAngle × 230.
vec3 avatarBandGlow(float missDistance, float properDelay, int lap) {
  float footprint = max(uPixelAngle * 230.0, 1e-4);
  float bodyHeight = 1.7 * uAvatarRadius;
  if (footprint < bodyHeight * 0.5) return vec3(0.0); // resolved: the figure itself is drawn
  float coverage = clamp(bodyHeight / footprint, 0.0, 1.0);
  float x = missDistance / footprint;
  float lamp;
  float blink;
  avatarLights(properDelay, lamp, blink);
  vec3 body = vec3(0.32, 0.33, 0.36) + vec3(0.6, 0.7, 0.8) * (0.25 * blink + 2.5 * lamp);
  return avatarLapTint(body, lap) * coverage * exp(-x * x * 2.0);
}

vec3 shadePilot(vec3 p, vec3 viewLocal, int material, float g, float properDelay, int lap) {
  vec3 n = pilotNormal(p);
  float lamp;
  float blink;
  avatarLights(properDelay, lamp, blink);

  vec3 base = vec3(0.92, 0.92, 0.95);
  vec3 glow = vec3(0.0);
  if (material == 1) base = vec3(0.95, 0.68, 0.22);
  else if (material == 2) {
    base = vec3(0.62, 0.64, 0.70);
    // Lit strip across the backpack: unmistakably "this is my back".
    if (abs(p.y - 0.30) < 0.05) glow = vec3(1.0, 0.55, 0.12) * 1.6;
  } else if (material == 3) {
    base = vec3(0.45, 0.46, 0.50);
    if (p.y > -0.5) glow = p.x > 0.0 ? vec3(1.0, 0.12, 0.08) * 2.2 : vec3(0.1, 1.0, 0.25) * 2.2; // port / starboard
  } else if (material == 4) {
    base = vec3(0.3);
    glow = vec3(0.85, 0.95, 1.0) * (0.15 + 3.5 * blink);
  }
  vec3 key = normalize(vec3(0.35, -1.0, 0.25)); // faint glow from the hole side
  float diffuse = max(dot(n, key), 0.0) * 0.5 + max(dot(n, -viewLocal), 0.0) * 0.55 + 0.35;
  vec3 color = base * diffuse * vec3(0.9, 0.92, 1.0) + glow;
  if (material == 1) {
    vec3 r = reflect(viewLocal, n);
    color += vec3(1.0, 0.85, 0.55) * pow(max(dot(r, key), 0.0), 24.0) * 1.2;
  }
  color += base * lamp * 2.5; // your lamp flash lighting the suit
  return avatarLapTint(color, lap) * shiftTint(g);
}

// Ray segment [a, b] vs your delayed body. coordDelay/properDelay: light travel time to b.
bool avatarHitSegment(vec3 a, vec3 b, float coordDelay, float properDelay, int lap, float g, out vec3 color) {
  color = vec3(0.0);
  vec3 forward;
  vec3 up;
  avatarBasisAt(coordDelay, forward, up);
  vec3 side = normalize(cross(up, forward)); // your left
  vec3 origin = uCameraPos - up * (AVATAR_EYE_Y * uAvatarRadius) - forward * (AVATAR_EYE_Z * uAvatarRadius);
  vec3 da = (a - origin) / uAvatarRadius;
  vec3 db = (b - origin) / uAvatarRadius;
  vec3 la = vec3(dot(da, side), dot(da, up), dot(da, forward));
  vec3 lb = vec3(dot(db, side), dot(db, up), dot(db, forward));
  vec3 seg = lb - la;
  float segLen2 = max(dot(seg, seg), 1e-12);
  float tClosest = clamp(-dot(la, seg) / segLen2, 0.0, 1.0);
  float closest = length(la + seg * tClosest);
  if (closest > AVATAR_BOUND) return false;
  float segLen = sqrt(segLen2);
  float halfChord = sqrt(max(AVATAR_BOUND * AVATAR_BOUND - closest * closest, 0.0)) / segLen;
  float t = max(tClosest - halfChord, 0.0);
  float tEnd = min(tClosest + halfChord, 1.0);
  vec3 dir = seg / segLen;
  for (int i = 0; i < 48; i++) {
    if (t > tEnd) break;
    vec3 p = la + seg * t;
    int material;
    float d = sdPilot(p, material);
    if (d < 0.004) {
      color = shadePilot(p, dir, material, g, properDelay, lap);
      return true;
    }
    t += max(d, 0.004) / segLen;
  }
  return false;
}

// Is the point clear of every possible (delayed) pose of your body? The figure's bounding
// sphere has radius 1.1·R around the offset eye.
bool avatarOutside(vec3 point) {
  float eyeOffset = length(vec2(AVATAR_EYE_Y, AVATAR_EYE_Z));
  return length(point - uCameraPos) > (eyeOffset + AVATAR_BOUND) * uAvatarRadius * 1.05;
}

// Display enlarged portraits for lap images whose physical bands are too thin to resolve.
bool avatarImageSprite(
  vec2 screenPoint,
  vec2 screenCenter,
  float imageHeight,
  float coordinateDelay,
  float properDelay,
  int lap,
  vec3 imageDirection,
  out vec3 color
) {
  color = vec3(0.0);
  float imageWidth = imageHeight * 0.52;
  vec2 local = (screenPoint - screenCenter) * vec2(0.96 / imageWidth, 1.9 / imageHeight);
  if (abs(local.x) > 0.55 || abs(local.y) > 1.05) return false;

  vec3 forward;
  vec3 up;
  avatarBasisAt(coordinateDelay, forward, up);
  bool front = dot(forward, -imageDirection) > 0.0;
  float zStep = front ? -1.0 : 1.0;
  vec3 p = vec3(local, front ? 1.25 : -1.25);
  for (int step = 0; step < 32; step++) {
    int material;
    float d = sdPilot(p, material);
    if (d < 0.004) {
      color = shadePilot(p, vec3(0.0, 0.0, zStep), material, 1.0, properDelay, lap);
      return true;
    }
    p.z += zStep * max(d, 0.004);
  }
  return false;
}

bool avatarImageOverlay(vec2 screenPoint, vec3 radialDirection, out vec3 color) {
  color = vec3(0.0);
  if (uAvatarImageCount <= 0) return false;

  vec3 cameraForward = normalize(uViewBasis * vec3(0.0, 0.0, -1.0));
  vec3 horizontal = cameraForward - radialDirection * dot(cameraForward, radialDirection);
  if (length(horizontal) < 1e-4) return false;
  horizontal = normalize(horizontal);

  for (int i = 0; i < AVATAR_IMAGES; i++) {
    if (i >= uAvatarImageCount) break;
    // Physical size: the image's real angular height, no enlargement. Until it spans enough
    // pixels to show a body (needs the telescope zoom, or being near the photon sphere where the
    // band is thickest) only the ray-traced band and its glow are drawn — you can't see your whole
    // body in a sub-pixel sliver.
    float imageAngle = uAvatarImageAngle[i];
    if (imageAngle < 14.0 * uPixelAngle) continue;
    float imageHeight = imageAngle / uProjection.y;
    float elevation = uAvatarImageElevation[i];
    vec3 imageDirection = normalize(horizontal * cos(elevation) + radialDirection * sin(elevation));
    vec3 centerCamera = transpose(uViewBasis) * imageDirection;
    if (centerCamera.z >= -1e-4) continue;
    vec2 center = (centerCamera.xy / -centerCamera.z) / uProjection;
    // A single portrait stays centred on its band; two (lap labels on) sit side by side.
    if (uAvatarImageCount > 1) center.x += (i == 0 ? -0.72 : 0.72) * imageHeight;

    vec3 spriteColor;
    if (avatarImageSprite(
      screenPoint,
      center,
      imageHeight,
      uAvatarImageCoordinateDelay[i],
      uAvatarImageProperDelay[i],
      i + 1,
      imageDirection,
      spriteColor
    )) {
      color = spriteColor;
      return true;
    }
  }
  return false;
}
