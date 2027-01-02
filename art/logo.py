# The logo of Shadowtoll as a model: solid letters, a bell that hangs in the O, and the gear of a ninja behind them.
#   blender --background --factory-startup --python art/logo.py -- <folder for the pictures> [pixels for one unit] [--save]
#   python art/logo_ink.py <the same folder> <folder for the finished pictures>
# With --save the model is kept as logo.blend, to look at and to play with. The game uses 1.5 pixels for one unit.
# The letters come from art/letters.ts. Everything is measured in units of a picture of 752 x 462, x to the right and y down.
# Blender renders every layer on its own. Ink lines, shadows and the order of the layers are added at the end, below.
import bpy, json, math, os, random, re, sys
import numpy as np
from mathutils import Matrix, Vector

ARGS = sys.argv[sys.argv.index("--") + 1:]
HERE, OUT = os.path.dirname(os.path.abspath(__file__)), os.path.abspath(ARGS[0])
PX = float(ARGS[1]) if len(ARGS) > 1 else 1.5
SS = 2                          # rendered twice as large, so that the ink lines come out smooth
W, H = 752, 462
INK, RED, GOLD = "#2b1628", "#d8402a", "#f2b33d"
LETTERS = {k: (int(w), d) for k, w, d in re.findall(r'  ([A-Z]): \[(\d+), "([^"]+)"\]', open(os.path.join(HERE, "letters.ts"), encoding="utf8").read())}

# ───────────── Colours ─────────────

def rgb(h): return [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
def linear(h): return [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb(h)] + [1]
LIGHT = Vector((-0.5, 0.72, 0.48)).normalized()

class Paint:
    """A material that gives off its own colour: painted light, the same in every render."""
    def __init__(self, name):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree; self.t.nodes.clear()
    def node(self, kind, values=(), **settings):
        n = self.t.nodes.new("ShaderNode" + kind)
        for k, v in settings.items(): setattr(n, k, v)
        for i, v in dict(values).items():
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n
    def math(self, op, a, b=0.0, c=0.0): return self.node("Math", {0: a, 1: b, 2: c}, operation=op).outputs[0]
    def ramp(self, f, stops, hard=True):
        n = self.node("ValToRGB", {0: f}); e = n.color_ramp.elements; n.color_ramp.interpolation = "CONSTANT" if hard else "LINEAR"
        for i, (at, color) in enumerate(stops): s = e[i] if i < 2 else e.new(at); s.position, s.color = at, linear(color)
        return n.outputs[0]
    def mix(self, f, a, b, how="MIX"):
        n = self.node("Mix", data_type="RGBA", blend_type=how); slots = [s for s in n.inputs if s.type == "RGBA"]
        for s, v in ((n.inputs[0], f), (slots[0], a), (slots[1], b)):
            if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, s)
            else: s.default_value = linear(v) if isinstance(v, str) else v
        return [s for s in n.outputs if s.type == "RGBA"][0]
    def facing(self, turned=True):
        """How far a face looks into the light, 0 to 1."""
        n = self.node("NewGeometry").outputs["Normal"] if turned else self.node("TexCoord").outputs["Normal"]
        return self.math("MULTIPLY_ADD", self.node("VectorMath", {0: n, 1: LIGHT}, operation="DOT_PRODUCT").outputs["Value"], 0.5, 0.5)
    def place(self): return self.node("TexCoord").outputs["Object"]
    def split(self, v): return self.node("SeparateXYZ", {0: v}).outputs
    def strokes(self, scale, turn, stretch=(1, 7), seed=0.0, detail=3.0):
        """Streaks of a broad, dry brush."""
        along = self.node("Mapping", {0: self.place(), 2: (0, 0, math.radians(turn))}).outputs[0]; m = self.node("Mapping", {0: along, 1: (seed, seed * 2, 0), 3: (scale * stretch[0], scale * stretch[1], 0)})
        return self.node("TexNoise", {"Vector": m.outputs[0], "Scale": 1.0, "Detail": detail, "Roughness": 0.55, "Distortion": 0.35}).outputs[0]
    def done(self, color):
        g = self.node("Emission", {0: color if isinstance(color, bpy.types.NodeSocket) else linear(color)}); o = self.node("OutputMaterial"); self.t.links.new(g.outputs[0], o.inputs[0]); return self.m

def toned(name, stops, hard=True):
    p = Paint(name); return p.done(p.ramp(p.facing(), stops, hard))
def flat(name, color): return Paint(name).done(color)

def lettering(name, top, edges, side, streaks, cut):
    """The face of a letter: a gradient from top to bottom, brush strokes, one cut through the whole word, and bevels that catch the light."""
    p = Paint(name); x, y, _ = p.split(p.place()); n = p.node("TexCoord").outputs["Normal"]; nz = p.split(n)[2]
    high = p.math("DIVIDE", p.math("MULTIPLY", y, -1.0), cut[2])
    wavy = p.math("ADD", high, p.math("MULTIPLY", p.math("SUBTRACT", p.strokes(0.014, -52, (1, 4), 3.1, 1.5), 0.5), 0.5))
    face = p.ramp(wavy, top, False)
    # Dry strokes, lighter above and darker below
    dry = p.math("GREATER_THAN", p.strokes(0.011, -52, (1, 6), 1.7, 2.2), 0.59); face = p.mix(p.math("MULTIPLY", dry, 0.5), face, streaks[0])
    wet = p.math("GREATER_THAN", p.strokes(0.012, -52, (1, 6), 8.3, 2.2), 0.6); face = p.mix(p.math("MULTIPLY", wet, 0.42), face, streaks[1])
    # The cut: below it the letters lie in the shade
    line = p.math("ADD", p.math("MULTIPLY", y, -1.0), p.math("MULTIPLY", x, cut[0])); below = p.math("GREATER_THAN", line, cut[1]); face = p.mix(p.math("MULTIPLY", below, 0.5), face, streaks[1], "MULTIPLY")
    bright = p.math("MULTIPLY", p.math("LESS_THAN", p.math("ABSOLUTE", p.math("SUBTRACT", line, cut[1])), 1.5), 0.85); face = p.mix(bright, face, "#ffffff")
    bevel = p.ramp(p.facing(False), edges); flatness = p.math("GREATER_THAN", nz, 0.97); deep = p.math("LESS_THAN", nz, 0.3)
    color = p.mix(flatness, bevel, face); return p.done(p.mix(deep, color, p.ramp(p.facing(False), side)))

# ───────────── Shapes ─────────────

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene; layers = {}
def put(o, layer):
    if layer not in layers: layers[layer] = bpy.data.collections.new(layer); scene.collection.children.link(layers[layer])
    layers[layer].objects.link(o); return o
def mesh(name, verts, faces, mat, layer, smooth=False):
    d = bpy.data.meshes.new(name); d.from_pydata([tuple(v) for v in verts], [], faces); d.materials.append(mat); d.update()
    if smooth: d.polygons.foreach_set("use_smooth", [True] * len(d.polygons))
    return put(bpy.data.objects.new(name, d), layer)
ink = flat("ink", INK); ink.use_backface_culling = True
def outlined(o, wide=2.2):
    """A shell turned inside out: only what sticks out around the thing is seen, as an ink line."""
    o.data.materials.append(ink); s = o.modifiers.new("line", "SOLIDIFY"); s.thickness, s.offset, s.use_flip_normals, s.material_offset, s.use_rim = wide, 1, True, len(o.data.materials) - 1, False; s.use_quality_normals = True; return o
def rings(d):
    """The outlines of a letter. Only M, L and Z are used."""
    return [[tuple(map(float, p)) for p in re.findall(r"(-?[\d.]+)[ ,](-?[\d.]+)", part)] for part in d.split("M") if part.strip()]
def word(name, text, x, y, height, gap, mat, layer, depth=17, bevel=3.4, wild=(), skip=""):
    """Letters in a row, as one curve, so that gradient and brush strokes run through the whole word. Returns the middle of every letter."""
    k = height / 100; c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"; c.extrude, c.bevel_depth, c.offset, c.bevel_resolution = depth, bevel, -bevel * 0.6, 0; c.materials.append(mat); at, middles = 0, []
    for i, ch in enumerate(text):
        if ch == " ": at += 44 * k; continue
        w, d = LETTERS[ch]; size, turn, lift = wild[i] if i < len(wild) else (1, 0, 0); wide = (w + (56 if ch in skip else 0)) * size; mid = (at + wide * k / 2, 50 * k); middles.append((x + mid[0], y + mid[1] + lift))
        if ch not in skip:
            for ring in rings(d):
                s = c.splines.new("POLY"); s.points.add(len(ring) - 1); s.use_cyclic_u = True
                for q, (px, py) in zip(s.points, ring):
                    u, v = (px - w / 2) * k * size, (py - 50) * k * size; a = math.radians(turn); q.co = (mid[0] + u * math.cos(a) - v * math.sin(a), -(mid[1] + lift + u * math.sin(a) + v * math.cos(a)), 0, 1)
        at += (wide + gap) * k
    o = put(bpy.data.objects.new(name, c), layer); o.location = (x, -y, 0); return o, middles
def lathe(name, profile, mat, layer, parts=64, line=2.2):
    """Turned around the upright axis, from pairs of radius and height."""
    n = len(profile); v = [(r * math.cos(a), h, r * math.sin(a)) for r, h in profile for a in [math.tau * i / parts for i in range(parts)]]
    o = mesh(name, v, [(j * parts + i, j * parts + (i + 1) % parts, (j + 1) * parts + (i + 1) % parts, (j + 1) * parts + i) for j in range(n - 1) for i in range(parts)], mat, layer, True)
    return outlined(o, line) if line else o
def set_at(o, x, y, z=0, turn=(0, 0, 0), size=1):
    """Turned first, then moved. Angles in degrees around the axes of the picture."""
    o.matrix_world = Matrix.Translation((x, -y, z)) @ Matrix.Rotation(math.radians(turn[2]), 4, "Z") @ Matrix.Rotation(math.radians(turn[0]), 4, "X") @ Matrix.Rotation(math.radians(turn[1]), 4, "Y") @ Matrix.Scale(size, 4); return o

# ───────────── Words ─────────────

MOON = lettering("moon", [(0, "#ffffff"), (0.38, "#fff1d6"), (0.72, "#e3c6ee"), (1, "#9a78cf")], [(0, "#4a2c7a"), (0.42, "#8f6cc4"), (0.66, "#fff8ea"), (0.8, "#ffffff")], [(0, "#25103f"), (0.35, "#4b2c84"), (0.62, "#7d5bbd")], ("#ffffff", "#b79be0"), (0.22, 88, 122))
FIRE = lettering("fire", [(0, "#fff7a8"), (0.3, "#ffd23c"), (0.6, "#ff8f1f"), (1, "#d92a1c")], [(0, "#8f1420"), (0.42, "#d8481c"), (0.66, "#ffe98a"), (0.8, "#fffbe0")], [(0, "#4d0a1c"), (0.35, "#8f1622"), (0.62, "#cf3a20")], ("#fff3a0", "#f0641c"), (0.22, 106, 142))
LEAN = (-17, 5, 4)
def lean(o, px, py):
    """Both words lean back as one, around the middle of the picture, and rise a little to the right."""
    m = Matrix.Translation((W / 2, -H / 2, 0)) @ Matrix.Rotation(math.radians(LEAN[2]), 4, "Z") @ Matrix.Rotation(math.radians(LEAN[0]), 4, "X") @ Matrix.Rotation(math.radians(LEAN[1]), 4, "Y") @ Matrix.Translation((-W / 2, H / 2, 0)); o.matrix_world = m @ o.matrix_world; return o
bpy.context.view_layer.update()
top, _ = word("SHADOW", "SHADOW", 92, 62, 116, 7, MOON, "top", wild=[(1.16, -4, -6), (1, 1, 2), (1, -1, 0), (1, 1, 2), (1, -2, -1), (1.12, 3, -8)])
low, middles = word("TOLL", "TOLL", 180, 216, 138, 9, FIRE, "low", wild=[(1.06, -3, -3), (1, 0, 0), (1, 1, 1), (1.08, 3, -2)], skip="O")
bpy.context.view_layer.update(); lean(top, 0, 0); lean(low, 0, 0)
O = middles[1]

# ───────────── Ring and bell ─────────────

def broken_ring(x, y, r, thick, gap=(8, 62), parts=72):
    a0, a1 = math.radians(gap[1]), math.radians(360 + gap[0]); v, f = [], []; cut = [(-thick / 2, 0), (-thick * 0.28, 6), (thick * 0.28, 6), (thick / 2, 0), (thick / 2, -12), (-thick / 2, -12)]
    for i in range(parts + 1):
        a = a0 + (a1 - a0) * i / parts; thin = min(1, 0.25 + min(i, parts - i) / 7)
        v += [((r + c * thin) * math.cos(a), (r + c * thin) * math.sin(a), z) for c, z in cut]
    n = len(cut); f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(parts) for j in range(n)] + [tuple(range(n))[::-1], tuple(parts * n + j for j in range(n))]
    return set_at(mesh("ring", v, [q[::-1] for q in f], toned("lacquer", [(0, "#5e0d1e"), (0.36, "#a81f22"), (0.56, "#e2452a"), (0.8, "#ff9a5c")]), "ring"), x, y, 4)
broken_ring(O[0], O[1] + 1, 80, 23)
BRASS = toned("brass", [(0, "#5c1420"), (0.2, "#a63f16"), (0.36, "#e0861e"), (0.52, "#ffbf36"), (0.7, "#ffe27a"), (0.86, "#fffbe2"), (0.93, "#ffe27a")])
DARK_BRASS = toned("dark brass", [(0, "#4a1020"), (0.3, "#8a3016"), (0.55, "#c96a1a"), (0.78, "#ffc64a")])
bell = [(0, 62), (16, 61), (27, 56), (34, 47), (37.5, 34), (39, 16), (40.5, -4), (43, -22), (48, -38), (55, -50), (56, -56), (52, -59), (40, -57), (0, -52)]
parts = [lathe("bell", bell, BRASS, "bell", line=2.6)]
for h, r, t in ((40, 37.4, 2.4), (-16, 42.6, 2.6), (-24, 44.2, 2.0), (-50, 55.6, 3.4)):
    parts.append(lathe("band", [(r - 2, h + t), (r + 1.6, h + t * 0.7), (r + 1.6, h - t * 0.7), (r - 2, h - t)], DARK_BRASS, "bell", line=1.3))
# Small bosses in two rows, as on the great bells of temples
for row, h in enumerate((27, 11)):
    for i in range(10):
        a = math.tau * (i + 0.5 * row) / 10; r = 38.6 + row * 1.2; bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=3.6, location=(r * math.cos(a), h, r * math.sin(a))); o = bpy.context.object; o.name = "boss"; o.data.materials.append(BRASS)
        for c in o.users_collection: c.objects.unlink(o)
        for q in o.data.polygons: q.use_smooth = True
        parts.append(outlined(put(o, "bell"), 1.2))
def tube(name, path, r, mat, layer, line=2.0, closed=False):
    c = bpy.data.curves.new(name, "CURVE"); c.dimensions = "3D"; c.bevel_depth, c.bevel_resolution = r, 6; s = c.splines.new("BEZIER"); s.bezier_points.add(len(path) - 1); s.use_cyclic_u = closed; c.resolution_u = 16
    for q, at in zip(s.bezier_points, path): q.co = at; q.handle_left_type = q.handle_right_type = "AUTO"
    c.use_fill_caps = True; t = bpy.data.objects.new(name, c); d = bpy.data.meshes.new_from_object(t); d.materials.clear(); d.materials.append(mat); o = put(bpy.data.objects.new(name, d), layer)
    for q in d.polygons: q.use_smooth = True
    return outlined(o, line) if line else o
parts.append(tube("loop", [(-13, 57, 0), (-15, 72, 0), (0, 84, 0), (15, 72, 0), (13, 57, 0)], 5.2, DARK_BRASS, "bell"))
bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=12.5, location=(0, -65, 0)); o = bpy.context.object
for c in o.users_collection: c.objects.unlink(o)
for q in o.data.polygons: q.use_smooth = True
o.data.materials.append(DARK_BRASS); parts.append(outlined(put(o, "bell"), 2.4))
hang = Matrix.Translation((O[0] + 2, -(O[1] + 5), 90)) @ Matrix.Rotation(math.radians(-9), 4, "Z") @ Matrix.Rotation(math.radians(-14), 4, "X") @ Matrix.Scale(0.97, 4)
bpy.context.view_layer.update()
for o in parts: o.matrix_world = hang @ o.matrix_world

# ───────────── Gear behind the words ─────────────

def star(x, y, r, turn):
    """Four blades, each ground to a ridge. The same star that turns while the game loads."""
    tip, arm, v, f = r, r * 0.33, [], []
    for i in range(4):
        a = math.radians(90 * i); b = a + math.radians(45); v += [(tip * math.cos(a + 0.05), tip * math.sin(a + 0.05), 0), (arm * math.cos(b), arm * math.sin(b), 0)]
    v.append((0, 0, 20)); f = [(8, (i + 0) % 8, (i + 1) % 8) for i in range(8)]
    steel = toned("steel", [(0, "#2f3560"), (0.5, "#5a658f"), (0.66, "#94a1c6"), (0.75, "#cdd6ec"), (0.84, "#f6f9ff")]); o = mesh("star", v, f, steel, "star"); set_at(o, x, y, 0, (0, 0, turn))
    for rr, mat, z in ((r * 0.2, toned("hub", [(0, "#232a50"), (0.6, "#7f8cb4"), (0.8, "#e8eefb")]), 21), (r * 0.135, flat("hole", "#1b0d1c"), 23)):
        set_at(mesh("hub", [(rr * math.cos(math.tau * i / 48), rr * math.sin(math.tau * i / 48), 0) for i in range(48)], [tuple(range(48))], mat, "star"), x, y, z)
star(672, 232, 70, 20)

def katana(x0, y0, x1, y1):
    """From the pommel to the point."""
    l = math.hypot(x1 - x0, y1 - y0); turn = -math.degrees(math.atan2(y1 - y0, x1 - x0)); grip, guard = l * 0.15, l * 0.16; bend = lambda t: -16 * t * t
    place = lambda o: set_at(o, x0, y0, -60, (0, 0, turn)); n = 24; v, f = [], []
    for i in range(n + 1):
        t = i / n; cx = guard + (l - guard) * t; w = 11 if t < 0.93 else 11 * (1 - (t - 0.93) / 0.07) ; cy = bend(t); tipx = 0
        v += [(cx, cy + 11, 0), (cx, cy + 11 - 7 * min(1, w / 9), 7 if w > 0.5 else 0), (cx + 0, cy + 11 - 2 * w, 0)]
    for i in range(n): a = i * 3; f += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    place(mesh("blade", v, [q[::-1] for q in f], toned("edge", [(0, "#39406e"), (0.55, "#6e7aa6"), (0.68, "#a9b5d6"), (0.76, "#eef3ff")]), "katana"))
    wrap = toned("wrap", [(0, "#3a1f5c"), (0.45, "#4f2d80"), (0.7, "#7450b4"), (0.86, "#a98be0")]); hide = toned("hide", [(0, "#9c6b2c"), (0.5, "#ffe2a0"), (0.8, "#fff8de")])
    g = lathe("grip", [(0, 0), (11, 0), (12, 4), (10.5, grip * 0.5), (11.5, grip), (0, grip)], hide, "katana", 32, 2); g.matrix_world = Matrix.Translation((x0, -y0, -60)) @ Matrix.Rotation(math.radians(turn - 90), 4, "Z")
    for i in range(7):
        # The cord crosses over itself and leaves diamonds of the pale hide
        for s in (-1, 1):
            a, b, m = 6 + (grip - 10) * i / 7, 6 + (grip - 10) * (i + 1) / 7, 5.2; curve = [(a + (b - a) * u, 12.4 * s * math.cos(math.pi * u), 3 + 11 * math.sin(math.pi * u)) for u in (0, 0.15, 0.3, 0.5, 0.7, 0.85, 1)]
            v = [q for c in curve for q in ((c[0] - m, c[1], c[2] + (s > 0)), (c[0] + m, c[1], c[2] + (s > 0)))]; place(mesh("cord", v, [(2 * j, 2 * j + 1, 2 * j + 3, 2 * j + 2)[::-s] for j in range(6)], wrap, "katana"))
    for at, r, t in ((guard - 3, 27, 7), (1, 14.5, 8)):
        o = lathe("guard", [(0, -t / 2), (r, -t / 2), (r + 1, 0), (r, t / 2), (0, t / 2)], BRASS, "katana", 48, 2.4); o.matrix_world = Matrix.Translation((x0, -y0, -58)) @ Matrix.Rotation(math.radians(turn), 4, "Z") @ Matrix.Translation((at, 0, 0)) @ Matrix.Rotation(math.radians(-90), 4, "Z") @ Matrix.Rotation(math.radians(24), 4, "X")
katana(26, 400, 742, 10)

def scroll(x, y, length, r, turn, tip):
    """A rolled scroll with lacquered ends, tied with a cord."""
    p = Paint("paper"); _, yy, _ = p.split(p.place()); band = p.math("LESS_THAN", p.math("ABSOLUTE", p.math("SUBTRACT", p.math("ABSOLUTE", yy), length * 0.30)), length * 0.055); teeth = p.math("LESS_THAN", p.math("ABSOLUTE", p.math("SUBTRACT", p.math("ABSOLUTE", yy), length * 0.40)), 1.6)
    paper = p.ramp(p.facing(), [(0, "#8a5a4a"), (0.3, "#c9986a"), (0.5, "#f3dcae"), (0.74, "#fff8e0")]); green = p.ramp(p.facing(), [(0, "#123a44"), (0.3, "#1d5f68"), (0.5, "#2f8f92"), (0.74, "#8fd8cc")]); mat = p.done(p.mix(teeth, p.mix(band, paper, green), "#7a2a2c"))
    wood = toned("wood", [(0, "#4a0c1c"), (0.3, "#8f1c24"), (0.5, "#d23c2a"), (0.74, "#ff9468")]); h = length / 2
    made = [lathe("roll", [(0, h), (r, h), (r, -h), (0, -h)], mat, "scroll", 72, 0)]
    for s in (-1, 1):
        for a, b, wide in ((h - 1, h + 12, r + 6), (h + 12, h + 24, r * 0.5)): made.append(lathe("end", [(0, max(s * a, s * b)), (wide, max(s * a, s * b)), (wide, min(s * a, s * b)), (0, min(s * a, s * b))], wood, "scroll", 72, 0))
    rim = flat("rim", INK)
    for s in (-1, 1): made.append(lathe("seam", [(r + 6.6, s * (h - 1) + 1), (r + 6.6, s * (h - 1) - 1), (r, s * (h - 1) - 1)], rim, "scroll", 72, 0))
    for o in made: o.data.polygons.foreach_set("use_smooth", [abs(q.normal.y) < 0.8 for q in o.data.polygons]); set_at(o, x, y, -140, (tip, 0, turn))
scroll(622, 322, 196, 33, 50, 16)

# ───────────── Banner ─────────────

def banner(x0, x1, y, tall):
    wave = lambda x: 5 * math.sin((x - x0) / (x1 - x0) * math.tau * 0.9 + 0.5) - 0.035 * (x - x0); cloth = flat("cloth", "#d8352a"); back = flat("cloth back", "#8a1626"); n = 60
    def strip(a, b, z, mat, name):
        xs = [a + (b - a) * i / n for i in range(n + 1)]; v = [q for x in xs for q in ((x, -(y + wave(x) - tall / 2), z), (x, -(y + wave(x) + tall / 2), z))]; f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)]
        return mesh(name, v, f, mat, "banner")
    strip(x0, x1, 10, cloth, "front"); fold = flat("fold back", "#5a0d1e"); t = tall / 2
    for e, d in ((x0, 1), (x1, -1)):
        # The ends come back from behind, a little lower, and are cut like a swallow's tail
        w, out, into = wave(e) + y, e - 40 * d, e + 24 * d
        mesh("tail", [(out, -(w - t + 14), -10), (into, -(w - t + 12), -10), (into, -(w + t + 12), -10), (out, -(w + t + 14), -10), (out + 17 * d, -(w + 14), -10)], [(0, 1, 2, 3, 4)], back, "tails")
        mesh("fold", [(e, -(w + t - 1), -5), (into, -(w + t - 1), -5), (into, -(w + t + 12), -5)], [(0, 1, 2)], fold, "tails")
    lit, low = flat("hem", "#ff7a4a"), flat("fold", "#a81f26")
    for dy, mat in ((-tall / 2 + 4, lit), (tall / 2 - 4, low)):
        xs = [x0 + (x1 - x0) * i / n for i in range(n + 1)]; mesh("hem", [q for x in xs for q in ((x, -(y + wave(x) + dy - 1.3), 11), (x, -(y + wave(x) + dy + 1.3), 11))], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], mat, "banner")
    return wave
bx0, bx1, by = 226, 640, 408
wave = banner(bx0, bx1, by, 46)
line, _ = word("line", "NINJA CLAN WARS", 0, 0, 27, 17, flat("cream", "#fff4d8"), "line", depth=1, bevel=0)
pts = [q for s in line.data.splines for q in s.points]; wide = max(q.co.x for q in pts); k = 1.0
for q in pts: X = (bx0 + bx1) / 2 + (q.co.x - wide / 2) * k; q.co.x, q.co.y = X, -(by + wave(X) - 13.5) + q.co.y

# ───────────── Every layer on its own ─────────────

# Seen from the front nothing changes, but in a saved file everything stands in the order in which it is put together
for name, z in (("star", 130), ("tails", 120), ("banner", 125), ("line", 145)):
    for o in layers[name].objects: o.location.z += z

cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); scene.collection.objects.link(cam); scene.camera = cam
cam.data.type, cam.data.ortho_scale, cam.location, cam.data.clip_end = "ORTHO", W, (W / 2, -H / 2, 900), 3000
r = scene.render; r.engine = "BLENDER_EEVEE"; r.resolution_x, r.resolution_y = round(W * PX * SS), round(H * PX * SS); r.film_transparent = True; r.image_settings.file_format = "PNG"; r.image_settings.color_mode = "RGBA"; r.image_settings.color_depth = "8"
scene.view_settings.view_transform = "Standard"; scene.eevee.taa_render_samples = 8; r.dither_intensity = 0
os.makedirs(OUT, exist_ok=True); pictures = {}
if "--save" in ARGS: bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "logo.blend"), compress=True)
for name in layers:
    for other, c in layers.items(): c.hide_render = other != name
    r.filepath = os.path.join(OUT, "layer.png"); bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(r.filepath, check_existing=False); im.alpha_mode = "STRAIGHT"; a = np.empty(len(im.pixels), np.float32); im.pixels.foreach_get(a); pictures[name] = a.reshape(r.resolution_y, r.resolution_x, 4)[::-1].copy(); bpy.data.images.remove(im)
os.remove(r.filepath); np.savez(os.path.join(OUT, "layers.npz"), **pictures)
print("LAYERS", {k: round(float(v[..., 3].mean()), 3) for k, v in pictures.items()})
