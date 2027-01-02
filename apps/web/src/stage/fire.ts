import { BufferImageSource, Mesh, MeshGeometry, Shader, UniformGroup } from "pixi.js";
import { FLOW, SIDE, table } from "../art/fire.ts";

// Living fire. The graphics card asks for every point how hot it is there and gives it one of four colours, so the flames
// are as flat and clear as everything else in the game, but flow like real ones. art/fire.ts does the same for pictures that
// stand still: whoever changes the one changes the other. Places are on the grid of the characters, with the feet at 0, 0.

const VERTEX = `#version 300 es
in vec2 aPosition; out vec2 vAt;
uniform mat3 uProjectionMatrix, uWorldTransformMatrix, uTransformMatrix;
uniform float uTop, uLean;
void main() {
  // The sheet is only as high as the flames, and bends with the wind
  float h = aPosition.y > 0.0 ? aPosition.y * uTop : aPosition.y; vAt = vec2(aPosition.x, h);
  float lean = uLean * pow(max(0.0, h) / 6.0, 1.4);
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3((aPosition.x + lean) * 100.0, h * -100.0, 1.0)).xy, 0.0, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt; out vec4 color;
uniform sampler2D uTable;
uniform vec4 uColor, uWorldColorAlpha;
uniform vec3 uFlow;
uniform float uPower, uFront, uSpark;
vec2 hill(vec2 p) { return texture(uTable, p).rg - 0.5; }
// Sharp at the top, and so every tongue ends in a point
float crest(float v) { return 1.0 - min(1.0, sqrt(v * v + 0.0009) * 4.0); }
// Around the whole body, and a good deal higher than the head
float body(vec2 p) {
  float k = clamp(p.y / (6.5 + 2.5 * uPower), 0.0, 1.25);
  vec2 a = hill(vec2(p.x * 0.05 + 0.37, p.y * 0.04 - uFlow.x));
  vec2 b = hill(vec2(p.x * 0.13 + 0.1, p.y * 0.045 - uFlow.y) + a * 0.14);
  vec2 c = hill(vec2(p.x * 0.27, p.y * 0.075 - uFlow.z) + b * 0.12);
  float x = p.x + a.x * (0.1 + 1.4 * k) + b.x * (0.15 + 0.9 * k);
  float wide = (0.95 + 1.3 * sin(3.14 * min(1.0, k * 0.92 + 0.13))) * (1.0 - 0.66 * smoothstep(0.4, 1.05, k)) * (0.82 + 0.18 * uPower);
  float d = 1.0 - abs(x) / wide;
  return min(d, 0.42 + 0.3 * d) + (crest(b.y) - 0.58) * (0.3 + 0.8 * k) + (crest(c.y) - 0.55) * (0.16 + 0.24 * k) + a.y * 0.4 * k - 0.85 * k * k * k;
}
// A low ring in front of the feet
float ring(vec2 p) {
  float side = p.x / (1.75 + 0.15 * uPower), k = (p.y + 0.3 * sqrt(max(0.0, 1.0 - side * side))) / (0.42 + 0.7 * uPower) / (0.55 + 0.6 * side * side);
  vec2 b = hill(vec2(p.x * 0.2 + 0.6, p.y * 0.11 - uFlow.y * 2.0)), c = hill(vec2(p.x * 0.42, p.y * 0.2 - uFlow.z * 2.0) + b * 0.15);
  return 0.34 * (1.0 - side * side * side * side) + (crest(b.y) - 0.5) * 0.62 + (crest(c.y) - 0.55) * 0.34 - 0.62 * k - 6.0 * max(0.0, -k) - 3.0 * max(0.0, abs(side) - 0.92);
}
// Sparks fly up in winding lines. The air is a grid that rises, and some of its cells have one
float spark(vec2 p) {
  vec2 g = vec2(p.x * 1.05 + 0.3 * sin(p.y * 1.1) + 0.5, p.y * 0.5 - uSpark), cell = floor(g); cell.y = mod(cell.y, 32.0);
  vec3 r = fract(sin(vec3(dot(cell, vec2(12.9, 78.2)), dot(cell, vec2(39.3, 11.1)), dot(cell, vec2(73.1, 52.2)))) * 43758.5);
  vec2 d = (fract(g) - 0.3 - 0.4 * r.xy) / vec2(1.05, 0.5); float size = (0.05 + 0.05 * r.x) * (1.0 - smoothstep(4.0, 8.5 + uPower, p.y)) * smoothstep(0.0, 0.8, p.y);
  return r.z < 0.3 + 0.16 * uPower ? size - abs(d.x) - abs(d.y) * 0.36 : -1.0;
}
void main() {
  bool front = uFront > 0.5;
  float f = front ? ring(vAt) : body(vAt), s = max(1e-4, fwidth(f) * 0.75);
  float rim = smoothstep(-s, s, f), orange = smoothstep(0.1 - s, 0.1 + s, f), yellow = smoothstep(0.27 - s, 0.27 + s, f), inner = smoothstep(0.5 - s, 0.5 + s, f);
  float there = rim * (front ? 1.0 : smoothstep(-0.25, 0.25, vAt.y)), quiet = front ? 0.0 : clamp(1.6 - uPower, 0.0, 1.0);
  vec3 rgb = mix(mix(mix(vec3(0.80, 0.18, 0.11), vec3(1.0, 0.41, 0.13), orange), vec3(1.0, 0.69, 0.22), yellow), vec3(1.0, 0.92, 0.62), inner);
  // While it burns quietly one can see through the middle of it, and what one sees there is lit
  rgb = mix(rgb, vec3(1.0, 0.56, 0.17), quiet * (0.35 * yellow + 0.5 * inner));
  vec3 light = rgb * there * (1.0 - quiet * (0.1 * yellow + 0.3 * inner)); float cover = there * (1.0 - quiet * (0.3 * yellow + 0.45 * inner));
  // The air around it, and the ground in front of it
  vec2 q = front ? vec2(vAt.x / 2.5, (vAt.y + 0.05) / (vAt.y < -0.05 ? 0.75 : 1.9)) : vec2(vAt.x / 2.9, (vAt.y - 2.9) / (3.6 + uPower));
  float near = max(0.0, 1.0 - dot(q, q)); light += vec3(1.0, 0.42, 0.1) * near * near * (front ? 0.24 : 0.2) * min(1.3, uPower) * (1.0 - there);
  if (!front) {
    float e = spark(vAt), w = max(1e-4, fwidth(vAt.x)); float glow = smoothstep(-0.06, 0.02, e) * 0.5, bit = smoothstep(-w, w, e);
    light = mix(light + vec3(1.0, 0.4, 0.1) * glow * (1.0 - cover), mix(vec3(1.0, 0.72, 0.25), vec3(1.0, 0.96, 0.79), smoothstep(0.02, 0.02 + w, e)), bit); cover = max(cover, bit);
  }
  color = vec4(light, cover) * uColor.a * uWorldColorAlpha.a;
}`;
/** Rows of the sheet, in units above the ground or as parts of its height. */
const BODY = [-0.3, 0, 0.15, 0.3, 0.45, 0.6, 0.8, 1], RING = [-0.85, 0, 1];

export class Fire {
  readonly sheet: Mesh<MeshGeometry, Shader>;
  private readonly front: boolean;
  private readonly values: UniformGroup<{ uFlow: { value: Float32Array; type: "vec3<f32>" }; uPower: { value: number; type: "f32" }; uFront: { value: number; type: "f32" }; uSpark: { value: number; type: "f32" }; uTop: { value: number; type: "f32" }; uLean: { value: number; type: "f32" } }>;
  private readonly source = new BufferImageSource({ resource: table(), width: SIDE, height: SIDE, format: "rgba8unorm", addressMode: "repeat", scaleMode: "linear", alphaMode: "no-premultiply-alpha" });
  /** `front` is the low ring before the feet, and otherwise it is what burns behind the body. */
  constructor(front: boolean) {
    this.front = front;
    this.values = new UniformGroup({ uFlow: { value: new Float32Array(3), type: "vec3<f32>" }, uPower: { value: 0, type: "f32" }, uFront: { value: front ? 1 : 0, type: "f32" }, uSpark: { value: 0, type: "f32" }, uTop: { value: 1, type: "f32" }, uLean: { value: 0, type: "f32" } });
    const rows = front ? RING : BODY, half = front ? 2.5 : 2.95, shader = Shader.from({ gl: { vertex: VERTEX, fragment: FRAGMENT, name: "fire" }, resources: { uTable: this.source, fire: this.values } });
    const geometry = new MeshGeometry({ positions: new Float32Array(rows.flatMap((y) => [-half, y, half, y])), uvs: new Float32Array(rows.length * 4), indices: new Uint32Array(rows.slice(1).flatMap((_, i) => [0, 1, 2, 1, 3, 2].map((n) => n + i * 2))) });
    this.sheet = new Mesh({ geometry, shader }) as Mesh<MeshGeometry, Shader>;
  }
  /** `time` is how much has burnt, `power` how strongly it burns, and `lean` how far the wind takes the flames at the height of the head. */
  burn(time: number, power: number, lean: number): void {
    const u = this.values.uniforms;
    // The table repeats, so small numbers do, and they stay exact on every phone
    FLOW.forEach((speed, i) => { u.uFlow[i] = (time * speed) % 1; });
    u.uSpark = (time * 1.5) % 32; u.uPower = power; u.uLean = lean; u.uTop = this.front ? 1.9 : 7.6 + 3 * power; this.values.update();
  }
  destroy(): void { const { geometry, shader } = this.sheet; this.sheet.destroy(); geometry.destroy(true); shader?.destroy(); this.source.destroy(); }
}
