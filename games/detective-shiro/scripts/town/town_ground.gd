class_name TownGround
extends Node2D
## The painted Soramachi ground (design/map/design.md §4): one static
## `_draw()` pass over the cobble Shōtengai lane, the flagstone plaza, the
## grass shoulders, the back-lot strip, the rim cliff and the distance-haze
## band — plus the uniform contact AO under every solid prop (§6). It is
## painted once at ready: every placement decision is a pure function of the
## §4.1 exports and the 2D cell hash (the determinism house rule — no
## engine RNG, no per-frame redraw), so headless suites pin the computed
## layout exactly via `layout_data()`.

## §4.1 placement exports — the design's exact values; the scene sets them
## verbatim so the contract is grep-able there too.
@export var world_rect := Rect2(-870, -830, 2320, 1560)
@export var lane_points := PackedVector2Array(
	[
		Vector2(-870, -14),
		Vector2(-520, 4),
		Vector2(-180, 22),
		Vector2(160, -4),
		Vector2(500, 16),
		Vector2(810, 62),
	]
)
@export var lane_half_width := 140.0
@export var plaza_rect := Rect2(810, 30, 540, 520)
@export var rim_rect := Rect2(-870, 560, 2320, 170)
@export var haze_rect := Rect2(-870, 650, 2320, 240)
@export var cell := 128.0

## §4.2 derived geometry: the painted plaza edge runs on the grow(-24)
## inset with ~40 px rounded corners; the rim splits into sub-bands at
## rim_rect.position.y + 50 (grass→cliff) and +100 (cliff→haze).
const PLAZA_EDGE_INSET := 24.0
const PAINTED_CORNER := 40.0
## §5 row 21 (keep): the fountain anchors the plaza's sunlit center (§4.2).
const FOUNTAIN_CENTER := Vector2(1050.0, 250.0)
## §6: golden-hour light from the upper left — the AO ellipses' offset.
const AO_OFFSET := Vector2(3.0, 3.0)
## The lane's west painted edge is skipped for these y, so the cobble
## flows into the flagstone at the plaza mouth (§4.2).
const LANE_MOUTH := Rect2(-870, -80, 2320, 270)

## Record kinds of the computed layout (`_draw()` switches on these).
enum Kind { RECT, CIRCLE, ELLIPSE, LINE, POLYLINE, POLYGON, ARC, AO }

var _layout: Array[Dictionary] = []


func _ready() -> void:
	_layout = _build_layout()
	queue_redraw()


## The deterministic computed layout (plan task 4's determinism pin): the
## ordered primitive records `_draw()` paints — a pure function of the
## exports and the prop list, identical across fresh instances.
func layout_data() -> Array[Dictionary]:
	if _layout.is_empty():
		_layout = _build_layout()
	return _layout


func _draw() -> void:
	for p: Dictionary in _layout:
		match p["k"]:
			Kind.RECT:
				draw_rect(p["rect"], p["c"])
			Kind.CIRCLE:
				draw_circle(p["pos"], p["r"], p["c"])
			Kind.ELLIPSE, Kind.AO:
				draw_set_transform(p["pos"], 0.0, Vector2(1.0, p["ry"] / p["rx"]))
				draw_circle(Vector2.ZERO, p["rx"], p["c"])
				draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
			Kind.LINE:
				draw_line(p["from"], p["to"], p["c"], p["w"])
			Kind.POLYLINE:
				draw_polyline(p["pts"], p["c"], p["w"])
			Kind.POLYGON:
				draw_colored_polygon(p["pts"], p["c"])
			Kind.ARC:
				draw_arc(p["pos"], p["r"], p["a"], p["to"], 16, p["c"], p["w"])


func _build_layout() -> Array[Dictionary]:
	var prims: Array[Dictionary] = []
	var i0 := floori(world_rect.position.x / cell)
	var i1 := ceili(world_rect.end.x / cell)
	var j0 := floori(world_rect.position.y / cell)
	var j1 := ceili(world_rect.end.y / cell)
	# 1. Grass base over the whole painted canvas — the shoulders' ground.
	prims.append(_rect(world_rect, Palette.GRASS))
	# 2. Grass wash blobs + static tufts per cell, skipping the lane band,
	# the plaza and the rim's lower (cliff/haze) cells.
	for i in range(i0, i1 + 1):
		for j in range(j0, j1 + 1):
			var center := Vector2(float(i) * cell + cell * 0.5, float(j) * cell + cell * 0.5)
			if _lane_distance(center) < lane_half_width + 40.0:
				continue
			if plaza_rect.grow(20.0).has_point(center) or center.y > 606.0:
				continue
			_grass_cell(prims, i, j, center)
	# 3. Back-lot service strip behind the shops: shade wash with a
	# hash-jagged top edge + sparse dirt patches. Walkable (no collision).
	var jag := PackedVector2Array([Vector2(world_rect.position.x, -90.0)])
	for k in range(ceili(world_rect.size.x / cell) + 1):
		var x := world_rect.position.x + float(k) * cell
		jag.append(Vector2(x, -230.0 + (_hash(k, 99.0) - 0.5) * 44.0))
	jag.append(Vector2(world_rect.end.x, -90.0))
	prims.append(_polygon(jag, Color(Palette.PAVING_SHADE, 0.35)))
	for k in range(ceili(world_rect.size.x / cell) + 1):
		if _hash(k, 55.0) < 0.3:
			var h1 := _hash(k, 56.0)
			var h2 := _hash(k, 57.0)
			prims.append(
				_ellipse(
					Vector2(world_rect.position.x + (float(k) + h1) * cell, -210.0 + h2 * 100.0),
					8.0 + h1 * 12.0,
					6.0 + h2 * 8.0,
					Color(Palette.PAVING_SHADE, 0.5)
				)
			)
	# 4. Cobble lane base: a thick round-jointed stroke, width 2×half — the
	# vertex circles give the round joins and caps.
	prims.append(_polyline(lane_points, Palette.PAVING, lane_half_width * 2.0))
	for p: Vector2 in lane_points:
		prims.append(_circle(p, lane_half_width, Palette.PAVING))
	# 5. Lane cells: one wash tinting the cell, then 3×4 squashed cobbles.
	for i in range(i0, i1 + 1):
		for j in range(j0, j1 + 1):
			var center := Vector2(float(i) * cell + cell * 0.5, float(j) * cell + cell * 0.5)
			if _lane_distance(center) < lane_half_width:
				_lane_cell(prims, i, j)
	# 6. Painted lane edges (shade line + inset light line, both sides) and
	# the grass tufts overhanging the south edge every ~140 px.
	for side in [1, -1]:
		var off := lane_half_width * float(side)
		prims.append(_polyline(_offset_polyline(off), Color(Palette.PAVING_SHADE, 0.9), 5.0))
		prims.append(
			_polyline(
				_offset_polyline(off - float(side) * 4.0), Color(Palette.PAVING_LIGHT, 0.8), 2.5
			)
		)
	var south := _offset_polyline(lane_half_width)
	var south_len := _polyline_length(south)
	var t := 1
	while true:
		var dist := 140.0 * float(t) + _hash(t, 12.0) * 70.0
		if dist >= south_len:
			break
		_tuft(prims, _point_along(south, dist), _hash(t, 13.0))
		t += 1
	# 7–10. Plaza, rim, haze, then the contact AO on top.
	_plaza(prims)
	_rim(prims)
	_haze(prims)
	_contact_ao(prims)
	return prims


func _grass_cell(prims: Array[Dictionary], i: int, j: int, center: Vector2) -> void:
	# 1–2 GRASS_DEEP wash blobs per cell (§4.2: α 0.12, r 45–95).
	var blobs := 1 + (1 if _hash(i + 5, j + 9) < 0.35 else 0)
	for b in range(blobs):
		var h1 := _hash(i + b * 3, j + b * 11)
		var h2 := _hash(i + b * 13, j + b * 5)
		prims.append(
			_ellipse(
				center + Vector2((h1 - 0.5) * 70.0, (h2 - 0.5) * 70.0),
				45.0 + h2 * 50.0,
				30.0 + h1 * 40.0,
				Color(Palette.GRASS_DEEP, 0.12)
			)
		)
	# Static 3-blade tufts: ~1 per 96 px on the verge, ~1 per 256 px inside.
	var verge := (
		_lane_distance(center) < lane_half_width + 160.0 or plaza_rect.grow(160.0).has_point(center)
	)
	var tufts := 0
	if verge:
		tufts = 1 + (1 if _hash(i + 7, j + 13) < 0.4 else 0)
	elif _hash(i, j) < 0.5:
		tufts = 1
	for t in range(tufts):
		var h1 := _hash(i + t, j * 3 + t)
		var h2 := _hash(i * 5 + t, j + t)
		var pos := center + Vector2((h1 - 0.5) * cell, (h2 - 0.5) * cell)
		if _lane_distance(pos) < lane_half_width + 6.0 or plaza_rect.grow(6.0).has_point(pos):
			continue
		_tuft(prims, pos, _hash(i + t * 7, j + t * 3))


func _tuft(prims: Array[Dictionary], pos: Vector2, phase: float) -> void:
	# Two GRASS blades + one lit blade lerped toward PAVING_LIGHT (§4.2) —
	# static strokes with a per-tuft hash lean, never a sway.
	var height := 8.0 + _hash(phase, 1.0) * 5.0
	var lean := (_hash(phase, 2.0) - 0.5) * 3.0
	var lit := Palette.GRASS.lerp(Palette.PAVING_LIGHT, 0.4)
	prims.append(
		_line(pos + Vector2(-3.0, 0.0), pos + Vector2(-3.0 + lean, -height), Palette.GRASS, 1.6)
	)
	prims.append(
		_line(pos + Vector2(3.0, 0.0), pos + Vector2(3.0 + lean, -height * 0.8), Palette.GRASS, 1.6)
	)
	prims.append(_line(pos, pos + Vector2(lean, -height * 1.2), lit, 1.6))


func _lane_cell(prims: Array[Dictionary], i: int, j: int) -> void:
	# One wash rect tinting the cell toward light or shade by hash (≤12%
	# lerp, §4.2), then 3 rows × 4 cols of squashed cobbles on a 32×42
	# lattice, each stone lerped toward PAVING_LIGHT (hash ≤ 0.45) or
	# PAVING_SHADE (hash ≤ 0.35), with a bottom-right crescent on ~1 in 3.
	var h2 := _hash(i + 7, j + 13)
	var base := Palette.PAVING.lerp(
		Palette.PAVING_LIGHT if h2 < 0.5 else Palette.PAVING_SHADE, h2 * 0.12
	)
	prims.append(_rect(Rect2(float(i) * cell, float(j) * cell, cell, cell), Color(base, 0.55)))
	for row in range(3):
		for col in range(4):
			var stone := Vector2(
				float(i) * cell + col * 32.0 + 16.0 + (_hash(i * 4 + col, j + row) - 0.5) * 14.0,
				float(j) * cell + row * 42.0 + 21.0 + (_hash(i + col, j * 3 + row) - 0.5) * 14.0
			)
			if _lane_distance(stone) > lane_half_width - 12.0:
				continue
			var h3 := _hash(i * 7 + col * 3 + row, j)
			var h4 := _hash(i, j * 11 + col + row * 5)
			var tone := base.lerp(
				Palette.PAVING_LIGHT if h3 < 0.5 else Palette.PAVING_SHADE,
				h4 * (0.45 if h3 < 0.5 else 0.35)
			)
			prims.append(_ellipse(stone, 15.0, 10.5, tone))
			if h4 < 0.33:
				prims.append(
					_arc(
						stone + Vector2(2.0, 2.0),
						12.0,
						0.2,
						1.4,
						Color(Palette.PAVING_SHADE, 0.5),
						1.2
					)
				)


func _plaza(prims: Array[Dictionary]) -> void:
	# Base fill with rounded painted corners, then one 128-px flag per
	# plaza cell (jittered ±6, clipped to the plaza), gap lines on two
	# hash-chosen sides, the sunlit center under the fountain, and the
	# painted edge with the west side open where the lane enters.
	prims.append(_polygon(_rounded_rect(plaza_rect, PAINTED_CORNER), Palette.PLAZA_STONE))
	for i in range(floori(plaza_rect.position.x / cell), ceili(plaza_rect.end.x / cell) + 1):
		for j in range(floori(plaza_rect.position.y / cell), ceili(plaza_rect.end.y / cell) + 1):
			var cell_rect := Rect2(float(i) * cell, float(j) * cell, cell, cell)
			if cell_rect.intersects(plaza_rect):
				_flagstone(prims, i, j, cell_rect.intersection(plaza_rect))
	for wash in [[150.0, 0.10], [230.0, 0.08], [310.0, 0.06]]:
		prims.append(
			_ellipse(
				FOUNTAIN_CENTER,
				float(wash[0]),
				float(wash[0]) * 0.7,
				Color(Palette.PAVING_LIGHT, float(wash[1]))
			)
		)
	var inner := plaza_rect.grow(-PLAZA_EDGE_INSET)
	var r := PAINTED_CORNER
	var x0 := inner.position.x
	var y0 := inner.position.y
	var x1 := inner.end.x
	var y1 := inner.end.y
	# Walk the rounded edge clockwise from the west opening (y 190, the
	# mouth's south end) around to the top-left corner: everything west of
	# the opening is skipped so cobble flows into flagstone.
	var edge := PackedVector2Array(
		[
			Vector2(x0, maxf(LANE_MOUTH.end.y, y0 + r)),
			Vector2(x0, y1 - r),
			Vector2(x0 + r, y1),
			Vector2(x1 - r, y1),
			Vector2(x1, y1 - r),
			Vector2(x1, y0 + r),
			Vector2(x1 - r, y0),
			Vector2(x0 + r, y0),
		]
	)
	prims.append(_polyline(edge, Color(Palette.PAVING_SHADE, 0.9), 5.0))


func _flagstone(prims: Array[Dictionary], i: int, j: int, clip: Rect2) -> void:
	var h1 := _hash(i + 3, j + 5)
	var h2 := _hash(i, j + 9)
	var h3 := _hash(i + 1, j + 2)
	var flag := (
		Rect2(
			float(i) * cell + 4.0 + (h1 - 0.5) * 12.0,
			float(j) * cell + 4.0 + (h2 - 0.5) * 12.0,
			cell - 10.0,
			cell - 10.0
		)
		. intersection(clip)
	)
	if flag.size.x < 8.0 or flag.size.y < 8.0:
		return
	var tone := Palette.PLAZA_STONE.lerp(
		Palette.PAVING_SHADE if h1 < 0.5 else Palette.PAVING_LIGHT, h3 * 0.18
	)
	# Slightly rounded: two overlapped rects (§4.2).
	prims.append(
		_rect(Rect2(flag.position, Vector2(flag.size.x, flag.size.y - 4.0)), Color(tone, 0.85))
	)
	prims.append(
		_rect(
			Rect2(flag.position + Vector2(2.0, 0.0), Vector2(flag.size.x - 4.0, flag.size.y)),
			Color(tone, 0.85)
		)
	)
	# 1.5 px gap lines on two hash-chosen sides per flag.
	var gap := Color(Palette.PAVING_SHADE, 0.4)
	if h1 < 0.5:
		prims.append(
			_line(flag.position + Vector2(0.0, flag.size.y), flag.position + flag.size, gap, 1.5)
		)
	else:
		prims.append(_line(flag.position, flag.position + Vector2(flag.size.x, 0.0), gap, 1.5))
	if h2 < 0.5:
		prims.append(
			_line(flag.position + Vector2(flag.size.x, 0.0), flag.position + flag.size, gap, 1.5)
		)
	else:
		prims.append(_line(flag.position, flag.position + Vector2(0.0, flag.size.y), gap, 1.5))


func _rim(prims: Array[Dictionary]) -> void:
	# The grass lip is the grass pass above; here the cliff lip gets its
	# fill, hash vertical streaks and the sunlit top edge. Below +100 the
	# haze takes over (§4.2).
	var cliff_y := rim_rect.position.y + 50.0
	prims.append(_rect(Rect2(rim_rect.position.x, cliff_y, rim_rect.size.x, 50.0), Palette.CLIFF))
	var x := rim_rect.position.x
	while x < rim_rect.end.x:
		var k := roundi(x / 64.0)
		prims.append(
			_rect(
				Rect2(
					x + (_hash(k, 8.0) - 0.5) * 30.0, cliff_y + 2.0, 8.0 + _hash(k, 3.0) * 6.0, 46.0
				),
				Color(Palette.CLIFF_SHADE, 0.55)
			)
		)
		x += 64.0
	prims.append(
		_line(
			Vector2(rim_rect.position.x, cliff_y + 1.0),
			Vector2(rim_rect.end.x, cliff_y + 1.0),
			Color(Palette.PAVING_LIGHT, 0.85),
			2.5
		)
	)


func _haze(prims: Array[Dictionary]) -> void:
	# The anti-diorama pass (§4.2): 7 stacked washes from the haze band's
	# top to its bottom, HAZE_CREAM lerp'd toward CLOUD_CREAM_LIGHT, each
	# with a sine-wiggled hash-phased top edge (the painted-hills wash
	# technique), plus two lit cloudbank lines hugging the midpoint.
	var band := haze_rect.size.y / 7.0
	for k in range(7):
		var top_y := haze_rect.position.y + band * float(k)
		var phase := _hash(k, 17.0) * TAU
		var poly := PackedVector2Array([Vector2(haze_rect.position.x, haze_rect.end.y)])
		var x := haze_rect.position.x
		while x <= haze_rect.end.x:
			poly.append(Vector2(x, top_y + sin(x * 0.008 + phase) * 10.0))
			x += 64.0
		poly.append(Vector2(haze_rect.end.x, haze_rect.end.y))
		var wash := Palette.HAZE_CREAM.lerp(Palette.CLOUD_CREAM_LIGHT, float(k) / 6.0)
		prims.append(_polygon(poly, Color(wash, 0.11)))
	for bank in [[740.0, 26.0], [800.0, 12.0]]:
		var phase := _hash(3.0, 7.0) * TAU
		var pts := PackedVector2Array()
		var x := haze_rect.position.x
		while x <= haze_rect.end.x:
			pts.append(Vector2(x, float(bank[0]) + sin(x * 0.006 + phase) * 12.0))
			x += 64.0
		prims.append(_polyline(pts, Color(Palette.CLOUD_CREAM_LIGHT, 0.10), float(bank[1])))


func _contact_ao(prims: Array[Dictionary]) -> void:
	# §6: uniform faint AO under every solid prop of this slice, in tree
	# order — wide pass at footprint × 1.3 (α 0.07), tight pass at × 1.05
	# (α 0.10), both offset (3, 3) for the upper-left golden-hour light.
	for prop: Node in _solid_props():
		var node := prop as Node2D
		var footprint: Vector2 = prop.get("footprint")
		var center := node.position + AO_OFFSET
		prims.append(
			_ao(
				center,
				footprint.x * 0.65 + 8.0,
				footprint.y * 0.65 + 4.0,
				Color(Palette.PAVING_SHADE, 0.07)
			)
		)
		prims.append(
			_ao(center, footprint.x * 0.55, footprint.y * 0.55, Color(Palette.PAVING_SHADE, 0.10))
		)


func _solid_props() -> Array[Node]:
	# Every solid prop of this slice (§6: found via the group at ready, tree
	# order) — a bare node outside a scene paints no AO.
	var out: Array[Node] = []
	if owner == null or get_tree() == null:
		return out
	for prop: Node in get_tree().get_nodes_in_group("prop"):
		if prop.owner == owner and bool(prop.get("solid")):
			out.append(prop)
	return out


func _rounded_rect(rect: Rect2, r: float) -> PackedVector2Array:
	var x0 := rect.position.x
	var y0 := rect.position.y
	return PackedVector2Array(
		[
			Vector2(x0 + r, y0),
			Vector2(rect.end.x - r, y0),
			Vector2(rect.end.x, y0 + r),
			Vector2(rect.end.x, rect.end.y - r),
			Vector2(rect.end.x - r, rect.end.y),
			Vector2(x0 + r, rect.end.y),
			Vector2(x0, rect.end.y - r),
			Vector2(x0, y0 + r),
		]
	)


func _lane_distance(point: Vector2) -> float:
	var best := INF
	for k in range(lane_points.size() - 1):
		var a: Vector2 = lane_points[k]
		var d := lane_points[k + 1] - a
		var l2 := d.length_squared()
		var t := 0.0 if l2 <= 0.0 else clampf((point - a).dot(d) / l2, 0.0, 1.0)
		best = minf(best, (a + d * t).distance_to(point))
	return best


func _offset_polyline(offset: float) -> PackedVector2Array:
	# The lane polyline offset along per-vertex normals; the +offset side is
	# south for the west→east lane.
	var pts := PackedVector2Array()
	for k in range(lane_points.size()):
		var prev: Vector2 = lane_points[maxi(0, k - 1)]
		var next: Vector2 = lane_points[mini(lane_points.size() - 1, k + 1)]
		var d := (next - prev).normalized()
		pts.append(lane_points[k] + Vector2(-d.y, d.x) * offset)
	return pts


func _polyline_length(pts: PackedVector2Array) -> float:
	var total := 0.0
	for k in range(pts.size() - 1):
		total += pts[k].distance_to(pts[k + 1])
	return total


func _point_along(pts: PackedVector2Array, dist: float) -> Vector2:
	var remaining := dist
	for k in range(pts.size() - 1):
		var seg := pts[k].distance_to(pts[k + 1])
		if remaining <= seg:
			return pts[k] + (pts[k + 1] - pts[k]) * (remaining / maxf(seg, 0.001))
		remaining -= seg
	return pts[pts.size() - 1]


func _hash(i: float, j: float) -> float:
	# The wonderland hash idiom, 2D-flavored (§4): a pure cell hash — no
	# engine RNG anywhere in this painter.
	return fposmod(sin(i * 12.9898 + j * 78.233) * 43758.5453, 1.0)


func _rect(rect: Rect2, color: Color) -> Dictionary:
	return {"k": Kind.RECT, "rect": rect, "c": color}


func _circle(pos: Vector2, radius: float, color: Color) -> Dictionary:
	return {"k": Kind.CIRCLE, "pos": pos, "r": radius, "c": color}


func _ellipse(pos: Vector2, rx: float, ry: float, color: Color) -> Dictionary:
	return {"k": Kind.ELLIPSE, "pos": pos, "rx": rx, "ry": ry, "c": color}


## The §6 contact-shadow pass gets its own record kind (drawn as an
## ellipse) so suites can pin the AO pass separately from zone painting.
func _ao(pos: Vector2, rx: float, ry: float, color: Color) -> Dictionary:
	return {"k": Kind.AO, "pos": pos, "rx": rx, "ry": ry, "c": color}


func _line(from: Vector2, to: Vector2, color: Color, width: float) -> Dictionary:
	return {"k": Kind.LINE, "from": from, "to": to, "c": color, "w": width}


func _polyline(points: PackedVector2Array, color: Color, width: float) -> Dictionary:
	return {"k": Kind.POLYLINE, "pts": points, "c": color, "w": width}


func _polygon(points: PackedVector2Array, color: Color) -> Dictionary:
	return {"k": Kind.POLYGON, "pts": points, "c": color}


func _arc(
	pos: Vector2, radius: float, from_angle: float, to_angle: float, color: Color, width: float
) -> Dictionary:
	return {
		"k": Kind.ARC,
		"pos": pos,
		"r": radius,
		"a": from_angle,
		"to": to_angle,
		"c": color,
		"w": width
	}
