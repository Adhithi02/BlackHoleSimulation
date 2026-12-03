// S7: thrown objects are tested against the same ray-march path used for the disk/avatar,
// so they are lensed (multiple images possible) rather than billboarded.
//
// Each test uses the straight SEGMENT between two consecutive ray points (steps are ~0.25 rs
// at r = 10, far coarser than an object). The figure-local transform is affine, so the
// segment stays straight in local space:
//   blobs     — exact closest approach of the segment to the ellipsoid centre;
//   astronaut — sphere tracing of a shape distance function along the local segment.
// Local frame (mirrors toFigureLocal in src/sim/objects.ts): tidal stretch s lengthens space
// along the radial axis by s and thins it across by 1/√s; then x = side, y = up (head),
// z = side × up, in units of the object radius (astronaut: half-height). The figure tumbles
// until tides lock it feet-first (up = radial).

#define MAX_OBJECTS 22
#define KIND_ASTRONAUT 1
#define KIND_GHOST 2

uniform int uObjectCount;
uniform vec3 uObjectPos[MAX_OBJECTS];
uniform vec3 uObjectStretchAxis[MAX_OBJECTS];
uniform float uObjectStretchFactor[MAX_OBJECTS];
uniform vec3 uObjectColor[MAX_OBJECTS];
uniform float uObjectIntensity[MAX_OBJECTS];
uniform float uObjectRadius[MAX_OBJECTS];
uniform float uObjectKind[MAX_OBJECTS];
uniform vec3 uObjectUp[MAX_OBJECTS];
uniform vec3 uObjectSide[MAX_OBJECTS];
uniform float uObjectShift[MAX_OBJECTS];
uniform int uSkipObject;

vec3 toLocal(vec3 point, int index) {
  vec3 d = point - uObjectPos[index];
  float s = max(uObjectStretchFactor[index], 1.0);
  float radius = uObjectRadius[index];
  // Undo the tidal stretch along the radial axis (world space), then go to the body frame.
  vec3 axis = uObjectStretchAxis[index];
  float along = dot(d, axis);
  vec3 u = (d - along * axis) * sqrt(s) + axis * (along / s);
  vec3 up = uObjectUp[index];
  vec3 side = uObjectSide[index];
  vec3 forward = cross(side, up);
  return vec3(dot(u, side), dot(u, up), dot(u, forward)) / radius;
}

// ---- astronaut distance function (local units, height ≈ 2: feet y ≈ -1, helmet top ≈ +0.92)

float sdCapsule(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a;
  vec3 ba = b - a;
  float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdRoundBox(vec3 p, vec3 halfSize, float r) {
  vec3 q = abs(p) - halfSize;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}

// material: 0 suit, 1 visor, 2 backpack, 3 gloves/boots
float sdAstronaut(vec3 p, out int material) {
  float helmet = length(p - vec3(0.0, 0.70, 0.0)) - 0.21;
  float torso = sdCapsule(p, vec3(0.0, 0.08, 0.0), vec3(0.0, 0.40, 0.0), 0.22);
  float pack = sdRoundBox(p - vec3(0.0, 0.26, -0.25), vec3(0.15, 0.20, 0.06), 0.03);
  vec3 q = vec3(abs(p.x), p.y, p.z); // left/right symmetric limbs
  float arm = sdCapsule(q, vec3(0.25, 0.42, 0.0), vec3(0.40, 0.02, 0.07), 0.075);
  float glove = length(q - vec3(0.41, -0.04, 0.08)) - 0.075;
  float leg = sdCapsule(q, vec3(0.11, 0.02, 0.0), vec3(0.13, -0.80, 0.02), 0.095);
  float boot = sdRoundBox(q - vec3(0.13, -0.90, 0.05), vec3(0.07, 0.05, 0.10), 0.03);

  float suit = min(min(torso, arm), leg);
  float extremity = min(glove, boot);
  float d = min(min(suit, helmet), min(pack, extremity));
  material = 0;
  if (d == pack) material = 2;
  else if (d == extremity) material = 3;
  else if (d == helmet) {
    // Visor: the front of the helmet.
    vec3 h = normalize(p - vec3(0.0, 0.70, 0.0));
    material = (h.z > 0.35 && h.y > -0.45 && h.y < 0.55) ? 1 : 0;
  }
  return d;
}

float sdAstronautOnly(vec3 p) {
  int unused;
  return sdAstronaut(p, unused);
}

vec3 astronautNormal(vec3 p) {
  const vec2 k = vec2(1.0, -1.0);
  const float e = 0.002;
  return normalize(
    k.xyy * sdAstronautOnly(p + k.xyy * e) +
    k.yyx * sdAstronautOnly(p + k.yyx * e) +
    k.yxy * sdAstronautOnly(p + k.yxy * e) +
    k.xxx * sdAstronautOnly(p + k.xxx * e)
  );
}

// Same tint recipe as the sky (P6): bluer for g > 1, redder for g < 1.
vec3 shiftTint(float g) {
  g = clamp(g, 0.05, 20.0);
  return normalize(vec3(pow(g, -0.8), 1.0, pow(g, 0.8))) * sqrt(3.0);
}

vec3 shadeAstronaut(vec3 p, vec3 viewLocal, int material, float g) {
  vec3 n = astronautNormal(p);
  vec3 base = vec3(0.92, 0.92, 0.95);
  if (material == 1) base = vec3(0.95, 0.68, 0.22);
  else if (material == 2) base = vec3(0.70, 0.72, 0.76);
  else if (material == 3) base = vec3(0.45, 0.46, 0.50);
  // Key light: warm glow from the disk/hole side (local -y); fill: a lamp along the view.
  vec3 key = normalize(vec3(0.35, -1.0, 0.25));
  float diffuse = max(dot(n, key), 0.0) * 1.1 + max(dot(n, -viewLocal), 0.0) * 0.45 + 0.18;
  vec3 color = base * diffuse * vec3(1.0, 0.92, 0.82);
  if (material == 1) {
    vec3 r = reflect(viewLocal, n);
    color += vec3(1.0, 0.85, 0.55) * pow(max(dot(r, key), 0.0), 24.0) * 1.5;
  }
  return color * shiftTint(g);
}

// World-space bounding radius: the stretched figure fits in a sphere of s·R·1.1.
float objectBound(int index) {
  return uObjectRadius[index] * max(uObjectStretchFactor[index], 1.0) * 1.1;
}

// Per-ray culling. Every Schwarzschild light ray stays in a plane through the hole (spanned
// by e1, e2), so an object can only be hit if its bounding sphere crosses that plane. Checked
// once per ray; most rays get an empty mask and skip all per-step object work.
int objectCandidateMask(vec3 e1, vec3 e2) {
  vec3 n = normalize(cross(e1, e2));
  int mask = 0;
  for (int o = 0; o < MAX_OBJECTS; o++) {
    if (o >= uObjectCount) break;
    if (o == uSkipObject || uObjectIntensity[o] <= 0.0) continue;
    if (abs(dot(uObjectPos[o], n)) < objectBound(o)) mask |= (1 << o);
  }
  return mask;
}

// Cheap per-step reject: distance from the object centre to the segment [a, b] vs its bound.
bool segmentNearObject(vec3 a, vec3 b, int index) {
  vec3 ab = b - a;
  vec3 ac = uObjectPos[index] - a;
  float t = clamp(dot(ac, ab) / max(dot(ab, ab), 1e-12), 0.0, 1.0);
  vec3 offset = ac - ab * t;
  float bound = objectBound(index);
  return dot(offset, offset) < bound * bound;
}

// How much further (in the ray's plane angle phi) the ray must travel before it can come near
// object o; 0 if it may be near now. Within its plane the ray's phi only increases, and the
// object's in-plane cross-section lies within ±asin(bound/ρ) of its own angle, so the march
// can skip straight to the next window instead of testing every step. `stepMax` widens the
// window by one step because each test covers the segment ending at phi.
float objectPhiGap(int o, float phi, float stepMax, vec3 e1, vec3 e2) {
  vec3 p = uObjectPos[o];
  float x = dot(p, e1);
  float y = dot(p, e2);
  float rho = length(vec2(x, y));
  float bound = objectBound(o);
  if (rho <= bound * 1.01) return 0.0; // straddles the hole's direction in-plane: always check
  float halfWidth = asin(bound / rho) + stepMax;
  float start = atan(y, x) - halfWidth;
  const float TWO_PI = 6.2831853;
  if (mod(phi - start, TWO_PI) < 2.0 * halfWidth) return 0.0;
  return mod(start - phi, TWO_PI);
}

// Front-to-back hit of the ray segment [a, b] (world space) with object `index`.
// Returns alpha in [0,1]; writes the (redshifted, g^4-weighted) colour.
float objectHitSegment(vec3 a, vec3 b, int index, out vec3 color) {
  color = vec3(0.0);
  if (index == uSkipObject || uObjectIntensity[index] <= 0.0) return 0.0;
  vec3 la = toLocal(a, index);
  vec3 lb = toLocal(b, index);
  vec3 seg = lb - la;
  float segLen2 = max(dot(seg, seg), 1e-12);
  float tClosest = clamp(-dot(la, seg) / segLen2, 0.0, 1.0);
  vec3 localClosest = la + seg * tClosest;
  float closest = length(localClosest);
  float intensity = uObjectIntensity[index];
  float g = uObjectShift[index];

  int kind = int(uObjectKind[index] + 0.5);
  if (kind == KIND_GHOST) {
    color = uObjectColor[index] * intensity;
    return 0.45 * (1.0 - smoothstep(0.35, 1.0, closest));
  }
  if (kind != KIND_ASTRONAUT) {
    // [APPROX] Stylized "shredded into strands" look, not a simulated Kerr frame-drag (this
    // engine's geodesics are Schwarzschild only): once tidal stretch is strong, braid the blob's
    // silhouette into a handful of thin threads winding along the stretch axis instead of one
    // smooth ellipsoid. localClosest.y is position along the (radial) stretch axis; x/z is the
    // cross-section, so atan(z, x) is where around the braid this point sits.
    float stretch = uObjectStretchFactor[index];
    float threads = 1.0;
    if (stretch > 1.3) {
      float braid = clamp((stretch - 1.3) / 3.0, 0.0, 1.0);
      float twist = mix(0.0, 10.0, braid);
      float angle = atan(localClosest.z, localClosest.x) + localClosest.y * twist;
      float strand = 0.5 + 0.5 * cos(angle * 5.0);
      threads = mix(1.0, smoothstep(0.1, 0.5, strand), braid);
    }
    color = uObjectColor[index] * shiftTint(g) * intensity;
    return (1.0 - smoothstep(0.7, 1.0, closest)) * threads;
  }

  const float BOUND = 1.08;
  if (closest > BOUND) return 0.0;
  float segLen = sqrt(segLen2);
  float halfChord = sqrt(max(BOUND * BOUND - closest * closest, 0.0)) / segLen;
  float t = max(tClosest - halfChord, 0.0);
  float tEnd = min(tClosest + halfChord, 1.0);
  vec3 dir = seg / segLen;
  float minDist = 1e9;
  for (int i = 0; i < 40; i++) {
    if (t > tEnd) break;
    vec3 p = la + seg * t;
    int material;
    float d = sdAstronaut(p, material);
    minDist = min(minDist, d);
    if (d < 0.004) {
      color = shadeAstronaut(p, dir, material, g) * min(intensity, 4.0);
      return 1.0;
    }
    t += max(d, 0.004) / segLen;
  }
  // Soft silhouette for near misses (anti-aliasing of thin limbs).
  float edge = 1.0 - smoothstep(0.0, 0.03, minDist);
  if (edge > 0.0) color = vec3(0.92, 0.92, 0.95) * 0.5 * shiftTint(g) * min(intensity, 4.0);
  return edge * 0.6;
}
