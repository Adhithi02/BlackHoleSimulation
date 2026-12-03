import { mkdirSync, writeFileSync } from "node:fs";
import { PNG } from "pngjs";

const size = 1024;
const output = "public/sky";
mkdirSync(output, { recursive: true });

let seed = 0x2f6e2b1;
function random(): number {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const stars: Array<[number, number, number, number, number]> = [];
for (let i = 0; i < 38000; i++) {
  const z = random() * 2 - 1;
  const azimuth = random() * Math.PI * 2;
  const radial = Math.sqrt(1 - z * z);
  const x = radial * Math.cos(azimuth);
  const y = radial * Math.sin(azimuth);
  const temp = random();
  const brightness = Math.pow(random(), 7) * 0.95 + 0.05;
  stars.push([x, y, z, temp, brightness]);
}

const galaxies = [
  [-0.42, 0.71, 0.57],
  [0.63, -0.35, 0.69],
  [0.18, 0.18, -0.96],
  [-0.76, -0.49, 0.43],
] as const;

type Face = (u: number, v: number) => [number, number, number];
const faces: Record<string, Face> = {
  px: (u, v) => [1, v, -u],
  nx: (u, v) => [-1, v, u],
  py: (u, v) => [u, 1, -v],
  ny: (u, v) => [u, -1, v],
  pz: (u, v) => [u, v, 1],
  nz: (u, v) => [-u, v, -1],
};

function dot(a: number[], b: readonly number[]): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function normalize(a: number[]): number[] {
  const l = Math.hypot(a[0], a[1], a[2]);
  return [a[0] / l, a[1] / l, a[2] / l];
}

for (const [name, face] of Object.entries(faces)) {
  const png = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (2 * (x + 0.5) / size) - 1;
      const v = 1 - (2 * (y + 0.5) / size);
      const dir = normalize(face(u, v));

      const galacticAxis: readonly number[] = normalize([0.82, 0.28, 0.50]);
      const band = Math.exp(-Math.pow(Math.abs(dot(dir, galacticAxis)) * 18, 1.5));
      const noise = 0.75 + 0.25 * Math.sin(dir[0] * 37 + dir[1] * 29) * Math.sin(dir[2] * 31);
      let r = 2 + band * 8 * noise;
      let g = 2 + band * 7 * noise;
      let b = 4 + band * 10 * noise;

      for (const galaxy of galaxies) {
        const d = Math.acos(Math.max(-1, Math.min(1, dot(dir, galaxy))));
        if (d < 0.018) {
          const glow = Math.exp(-d * d / 0.00009);
          r += 22 * glow;
          g += 18 * glow;
          b += 28 * glow;
        }
      }

      const i = (y * size + x) << 2;
      png.data[i] = Math.min(255, r);
      png.data[i + 1] = Math.min(255, g);
      png.data[i + 2] = Math.min(255, b);
      png.data[i + 3] = 255;
    }
  }

  for (const [sx, sy, sz, temp, brightness] of stars) {
    const ax = Math.abs(sx), ay = Math.abs(sy), az = Math.abs(sz);
    let faceName = "";
    let u = 0, v = 0;
    if (ax >= ay && ax >= az) {
      if (sx >= 0) {
        faceName = "px"; u = -sz / sx; v = sy / sx;
      } else {
        faceName = "nx"; u = sz / -sx; v = sy / -sx;
      }
    } else if (ay >= ax && ay >= az) {
      if (sy >= 0) {
        faceName = "py"; u = sx / sy; v = -sz / sy;
      } else {
        faceName = "ny"; u = sx / -sy; v = sz / -sy;
      }
    } else if (sz >= 0) {
      faceName = "pz"; u = sx / sz; v = sy / sz;
    } else {
      faceName = "nz"; u = -sx / -sz; v = sy / -sz;
    }
    if (faceName !== name) continue;

    const px = ((u + 1) * 0.5) * size;
    const py = ((1 - v) * 0.5) * size;
    const cx = Math.round(px), cy = Math.round(py);
    const radius = brightness > 0.8 ? 2 : 1;
    for (let oy = -radius; oy <= radius; oy++) {
      for (let ox = -radius; ox <= radius; ox++) {
        const x = cx + ox, y = cy + oy;
        if (x < 0 || y < 0 || x >= size || y >= size) continue;
        const d2 = ox * ox + oy * oy;
        const glow = brightness * Math.exp(-d2 * 1.4);
        const index = (y * size + x) << 2;
        if (temp < 0.25) {
          png.data[index] = Math.min(255, png.data[index] + 180 * glow);
          png.data[index + 1] = Math.min(255, png.data[index + 1] + 210 * glow);
          png.data[index + 2] = Math.min(255, png.data[index + 2] + 255 * glow);
        } else if (temp > 0.82) {
          png.data[index] = Math.min(255, png.data[index] + 255 * glow);
          png.data[index + 1] = Math.min(255, png.data[index + 1] + 175 * glow);
          png.data[index + 2] = Math.min(255, png.data[index + 2] + 145 * glow);
        } else {
          png.data[index] = Math.min(255, png.data[index] + 230 * glow);
          png.data[index + 1] = Math.min(255, png.data[index + 1] + 230 * glow);
          png.data[index + 2] = Math.min(255, png.data[index + 2] + 220 * glow);
        }
      }
    }
  }
  writeFileSync(`${output}/${name}.png`, PNG.sync.write(png));
  console.log(`wrote ${output}/${name}.png`);
}
