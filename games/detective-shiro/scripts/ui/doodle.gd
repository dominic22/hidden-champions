class_name Doodle
## Shared _draw() recipes for the UI pass (design/ui/design.md §8) — the
## hand-drawn language's primitive vocabulary, ported from mockup.html's
## canvas helpers. Everything is deterministic: wobble phases come from the
## map design's hash idiom, never engine RNG. Every helper takes the
## CanvasItem it draws on behalf of, so any _draw() can compose them.


## The map design's hash idiom (design/map/design.md §4.2) — the UI's only
## source of "randomness".
static func hash01(i: float, j: float) -> float:
	return fposmod(sin(i * 12.9898 + j * 78.233) * 43758.5453, 1.0)


## The four derived tones (design §2) — computed in code, not palette
## constants: a hair-deeper paper for right leaf + name plate, the 4.7:1
## map-label blue, the clock tape's plaid stripe, the world dim wash.
static func page_shade() -> Color:
	return Palette.PARCHMENT.lerp(Palette.INK, 0.025)


static func label_blue() -> Color:
	return Palette.SKY_BLUE.lerp(Palette.INK, 0.5)


static func plaid_stripe() -> Color:
	return Palette.TAPE_BLUE.lerp(Palette.SKY_BLUE, 0.45)


static func dim() -> Color:
	return Color(Palette.INK, 0.35)


## A rounded-rect boundary wound top-left → right → down → left (mockup
## `wob`), sampled every ~`step` px so straight edges wobble too.
static func rounded_rect_path(rect: Rect2, radius: float, step := 13.0) -> PackedVector2Array:
	var r: float = minf(radius, minf(rect.size.x, rect.size.y) * 0.5)
	var pts := PackedVector2Array()
	var tl := rect.position
	var br := rect.end
	_edge(pts, Vector2(tl.x + r, tl.y), Vector2(br.x - r, tl.y), step)
	_arc(pts, Vector2(br.x - r, tl.y + r), r, -PI / 2.0, 0.0, step)
	_edge(pts, Vector2(br.x, tl.y + r), Vector2(br.x, br.y - r), step)
	_arc(pts, Vector2(br.x - r, br.y - r), r, 0.0, PI / 2.0, step)
	_edge(pts, Vector2(br.x - r, br.y), Vector2(tl.x + r, br.y), step)
	_arc(pts, Vector2(tl.x + r, br.y - r), r, PI / 2.0, PI, step)
	_edge(pts, Vector2(tl.x, br.y - r), Vector2(tl.x, tl.y + r), step)
	_arc(pts, Vector2(tl.x + r, tl.y + r), r, PI, PI * 1.5, step)
	return pts


## The wobbly outline path (design §8.1): the base path displaced along the
## outward normal by amp * sin(dist * TAU / wavelength + phase), where dist
## is the arc length walked from the first sample.
static func wobbly_rounded_rect(
	rect: Rect2, radius: float, amp := 2.0, wavelength := 90.0, phase := 0.0, step := 13.0
) -> PackedVector2Array:
	var base := rounded_rect_path(rect, radius, step)
	var pts := PackedVector2Array()
	var dist := 0.0
	var n := base.size()
	for i in n:
		var prev: Vector2 = base[wrapi(i - 1, 0, n)]
		var nxt: Vector2 = base[wrapi(i + 1, 0, n)]
		var tangent := nxt - prev
		if tangent.length() < 0.0001:
			continue
		if i > 0:
			dist += base[i - 1].distance_to(base[i])
		var normal := Vector2(tangent.y, -tangent.x).normalized()
		_push(pts, base[i] + normal * amp * sin(dist * TAU / wavelength + phase))
	return pts


## Crisp rounded rect (checkbox, plaza, shadow steps) — fill and/or border.
static func crisp_rounded_rect(
	ci: CanvasItem, rect: Rect2, radius: float, fill: Color, border: Color, border_w := 0.0
) -> void:
	var path := rounded_rect_path(rect, radius)
	if fill.a > 0.0:
		ci.draw_colored_polygon(path, fill)
	if border_w > 0.0:
		ci.draw_polyline(path + PackedVector2Array([path[0]]), border, border_w, true)


## Paper (mockup `paper`): crisp rounded-rect fill + wobbly ink outline,
## the wobble phase hashed from the rect's position.
static func paper(
	ci: CanvasItem, rect: Rect2, radius: float, fill: Color, amp := 2.0, border_w := 3.0
) -> void:
	var phase := hash01(roundf(rect.position.x), roundf(rect.position.y)) * TAU
	crisp_rounded_rect(ci, rect, radius, fill, Color(0, 0, 0, 0), 0.0)
	var outline := wobbly_rounded_rect(rect, radius, amp, 90.0, phase)
	ci.draw_polyline(outline + PackedVector2Array([outline[0]]), Palette.INK, border_w, true)


## Wobbly panel with an explicit phase (map island, sticky notes, prompt).
static func panel(
	ci: CanvasItem,
	rect: Rect2,
	radius: float,
	fill: Color,
	border: Color,
	border_w := 3.0,
	amp := 2.0,
	wavelength := 90.0,
	phase := 0.0
) -> void:
	var path := wobbly_rounded_rect(rect, radius, amp, wavelength, phase)
	if fill.a > 0.0:
		ci.draw_colored_polygon(path, fill)
	ci.draw_polyline(path + PackedVector2Array([path[0]]), border, border_w, true)


## Rotated translucent washi tape (mockup `tape`): α 0.92 body, 1.5 px darker
## border (lerp toward ink), optional two-per-direction 45° plaid stripes.
static func tape(
	ci: CanvasItem,
	center: Vector2,
	w: float,
	h: float,
	rot_deg: float,
	color: Color,
	plaid := false
) -> void:
	var a := deg_to_rad(rot_deg)
	var cs := cos(a)
	var sn := sin(a)
	var corners := PackedVector2Array()
	var local: Array[Vector2] = [
		Vector2(-w / 2.0, -h / 2.0),
		Vector2(w / 2.0, -h / 2.0),
		Vector2(w / 2.0, h / 2.0),
		Vector2(-w / 2.0, h / 2.0),
	]
	for corner: Vector2 in local:
		corners.append(
			center + Vector2(corner.x * cs - corner.y * sn, corner.x * sn + corner.y * cs)
		)
	ci.draw_colored_polygon(corners, Color(color, 0.92))
	var border := color.lerp(Palette.INK, 0.25)
	ci.draw_polyline(corners + PackedVector2Array([corners[0]]), Color(border, 0.8), 1.5, true)
	if plaid:
		var stripe := Color(plaid_stripe(), 0.8)
		for k in 3:
			# Three crossing positions, both diagonal directions, each stripe
			# spanning the tape's height at 45° (mockup lattice, kept inside).
			var x0 := -w / 2.0 + (w - h) * k / 3.0
			var p0 := _xf(Vector2(x0, -h / 2.0), center, cs, sn)
			var p1 := _xf(Vector2(x0 + h, h / 2.0), center, cs, sn)
			var q0 := _xf(Vector2(x0 + h, -h / 2.0), center, cs, sn)
			var q1 := _xf(Vector2(x0, h / 2.0), center, cs, sn)
			ci.draw_line(p0, p1, stripe, 3.0)
			ci.draw_line(q0, q1, stripe, 3.0)


static func _xf(p: Vector2, center: Vector2, cs: float, sn: float) -> Vector2:
	return center + Vector2(p.x * cs - p.y * sn, p.x * sn + p.y * cs)


## 5-point star polygon (inner radius = r * 0.45, mockup `star`).
static func star_points(cx: float, cy: float, r: float) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for k in 10:
		var a := -PI / 2.0 + k * PI / 5.0
		var rr := r if k % 2 == 0 else r * 0.45
		pts.append(Vector2(cx + cos(a) * rr, cy + sin(a) * rr))
	return pts


static func star(
	ci: CanvasItem,
	cx: float,
	cy: float,
	r: float,
	fill: Color,
	outline := Color(0, 0, 0, 0),
	outline_w := 1.5
) -> void:
	var pts := star_points(cx, cy, r)
	ci.draw_colored_polygon(pts, fill)
	if outline.a > 0.0:
		ci.draw_polyline(pts + PackedVector2Array([pts[0]]), outline, outline_w, true)


## The solved-check polyline (box-local), 3.5 px round caps + joints.
static func check(ci: CanvasItem, x: float, y: float) -> void:
	var pts := PackedVector2Array(
		[Vector2(x + 6, y + 13), Vector2(x + 11, y + 19), Vector2(x + 21, y + 5)]
	)
	ci.draw_polyline(pts, Palette.RED_ACCENT, 3.5, true)
	for p: Vector2 in pts:
		ci.draw_circle(p, 1.75, Palette.RED_ACCENT)


## Sine-wavy stroke between two points (mockup `wavy`): amplitude 2.
static func wavy_line(
	ci: CanvasItem,
	a: Vector2,
	b: Vector2,
	color: Color,
	width := 3.0,
	amp := 2.0,
	wavelength := 57.0,
	phase := 0.0
) -> void:
	var delta := b - a
	var len := delta.length()
	if len < 0.5:
		return
	var dir := delta / len
	var normal := Vector2(-dir.y, dir.x)
	var steps := maxi(2, int(len / 6.0))
	var pts := PackedVector2Array()
	for i in steps + 1:
		var d := len * float(i) / float(steps)
		pts.append(a + dir * d + normal * amp * sin(d * TAU / wavelength + phase))
	ci.draw_polyline(pts, color, width, true)


## One paw print (mockup `paw`): pad ellipse + three toes, rotated to the
## travel direction.
static func paw(ci: CanvasItem, pos: Vector2, rot_deg: float, color: Color) -> void:
	var rot := deg_to_rad(rot_deg)
	ci.draw_set_transform(pos, rot, Vector2(4.5, 3.2))
	ci.draw_circle(Vector2(0, 2), 1.0, color)
	ci.draw_set_transform(pos, rot, Vector2.ONE)
	var toes: Array[Vector2] = [Vector2(-4, -3), Vector2(0, -4.5), Vector2(4, -3)]
	for toe: Vector2 in toes:
		ci.draw_circle(toe, 1.8, color)
	ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


## Wall-clock doodle (mockup `clockDoodle`): white face, ink ring, 12/3/6/9
## ticks, and hands that are a pure function of `minutes` — frozen while the
## notebook holds the clock paused (hour len 14, minute len 20).
static func clock_face(ci: CanvasItem, cx: float, cy: float, r: float, minutes: float) -> void:
	ci.draw_circle(Vector2(cx, cy), r, Color(1.0, 1.0, 1.0, 0.75))
	var phase := hash01(roundf(cx), roundf(cy)) * TAU
	var ring := PackedVector2Array()
	var n := 48
	for i in n:
		var ang := TAU * float(i) / float(n)
		var rr := r + 1.0 * sin(TAU * float(i) / float(n) * r / 14.0 + phase)
		ring.append(Vector2(cx + cos(ang) * rr, cy + sin(ang) * rr))
	ci.draw_polyline(ring + PackedVector2Array([ring[0]]), Palette.INK, 2.0, true)
	for k in 4:
		var ang := -PI / 2.0 + k * PI / 2.0
		var dir := Vector2(cos(ang), sin(ang))
		ci.draw_line(
			Vector2(cx, cy) + dir * (r - 5.0), Vector2(cx, cy) + dir * (r - 1.5), Palette.INK, 2.0
		)
	var hour_a := fposmod(minutes / 60.0, 12.0) / 12.0 * TAU - PI / 2.0
	var minute_a := fposmod(minutes, 60.0) / 60.0 * TAU - PI / 2.0
	ci.draw_line(
		Vector2(cx, cy),
		Vector2(cx, cy) + Vector2(cos(hour_a), sin(hour_a)) * 14.0,
		Palette.INK,
		3.0
	)
	ci.draw_line(
		Vector2(cx, cy),
		Vector2(cx, cy) + Vector2(cos(minute_a), sin(minute_a)) * 20.0,
		Palette.INK,
		2.0
	)
	ci.draw_circle(Vector2(cx, cy), 2.5, Palette.INK)


## Keycap (mockup `keycap`): parchment rounded box, 1.5 px ink border, 12 px
## centered letter — "<" and ">" draw chevrons, never glyph arrows.
static func keycap(ci: CanvasItem, x: float, y: float, size: float, label: String) -> void:
	crisp_rounded_rect(
		ci, Rect2(x, y, size, size), 5.0, Color(Palette.PARCHMENT, 0.95), Palette.INK, 1.5
	)
	var font := ThemeDB.fallback_font
	if label == "<" or label == ">":
		chevron(
			ci,
			Vector2(x + size / 2.0, y + size / 2.0),
			size * 0.5,
			90.0 if label == "<" else -90.0,
			Palette.INK,
			2.0
		)
		return
	var w := font.get_string_size(label, HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x
	ci.draw_string(
		font,
		Vector2(x + size / 2.0 - w / 2.0, y + size / 2.0 + 4.0),
		label,
		HORIZONTAL_ALIGNMENT_LEFT,
		-1,
		12,
		Palette.INK
	)


## Chevron polyline (mockup `chev`): a down-"V" rotated by rot_deg (+90°
## points left for "<", −90° right for ">"), round caps.
static func chevron(
	ci: CanvasItem, center: Vector2, s: float, rot_deg: float, color: Color, width := 3.0
) -> void:
	var pts := PackedVector2Array(
		[
			Vector2(-s / 2.0, -s / 3.0),
			Vector2(0, s * 0.4),
			Vector2(s / 2.0, -s / 3.0),
		]
	)
	var rot := deg_to_rad(rot_deg)
	for i in pts.size():
		pts[i] = center + pts[i].rotated(rot)
	for i in pts.size() - 1:
		ci.draw_line(pts[i], pts[i + 1], color, width)
		ci.draw_circle(pts[i], width / 2.0, color)
	ci.draw_circle(pts[pts.size() - 1], width / 2.0, color)


## Red map tack (mockup `tack`): r 5.5 head + ink outline + 8 px stem.
static func tack(ci: CanvasItem, x: float, y: float) -> void:
	ci.draw_line(Vector2(x, y + 4), Vector2(x, y + 12), Palette.INK, 1.5)
	ci.draw_circle(Vector2(x, y), 5.5, Palette.RED_ACCENT)
	ci.draw_arc(Vector2(x, y), 5.5, 0.0, TAU, 24, Palette.INK, 1.5, true)


## Cloud puff (mockup `cloud`): shaded underside ellipse + lit lobes.
static func cloud(ci: CanvasItem, center: Vector2, r: float) -> void:
	ci.draw_set_transform(center, 0.0, Vector2(1.2, 0.5))
	ci.draw_circle(Vector2(0, r * 0.35), r, Color(Palette.CLOUD_CREAM_SHADE, 0.9))
	ci.draw_set_transform(center, 0.0, Vector2.ONE)
	ci.draw_circle(Vector2(0, 0), r, Palette.CLOUD_CREAM_LIGHT)
	ci.draw_circle(Vector2(-r * 0.7, r * 0.25), r * 0.55, Palette.CLOUD_CREAM_LIGHT)
	ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


## Tiny pencil house (mockup `house`): sepia rect + roof polyline.
static func house(ci: CanvasItem, center: Vector2, w: float, h: float, color: Color) -> void:
	var left := center.x - w / 2.0
	var right := center.x + w / 2.0
	var top := center.y - h / 2.0
	var bottom := center.y + h / 2.0
	ci.draw_line(Vector2(left, top), Vector2(right, top), color, 1.8)
	ci.draw_line(Vector2(right, top), Vector2(right, bottom), color, 1.8)
	ci.draw_line(Vector2(right, bottom), Vector2(left, bottom), color, 1.8)
	ci.draw_line(Vector2(left, bottom), Vector2(left, top), color, 1.8)
	var roof := PackedVector2Array(
		[
			Vector2(left - 2, top),
			Vector2(center.x, top - 6),
			Vector2(right + 2, top),
		]
	)
	for i in roof.size() - 1:
		ci.draw_line(roof[i], roof[i + 1], color, 1.8)


## Greedy word wrap (mockup `wrap`) — the dialogue body's line breaker.
static func wrapped_lines(
	font: Font, text: String, max_width: float, font_size: int
) -> PackedStringArray:
	var lines := PackedStringArray()
	var line := ""
	for word: String in text.split(" "):
		var candidate := word if line == "" else line + " " + word
		var wide: bool = (
			font.get_string_size(candidate, HORIZONTAL_ALIGNMENT_LEFT, -1, font_size).x > max_width
		)
		if wide and line != "":
			lines.append(line)
			line = word
		else:
			line = candidate
	if line != "":
		lines.append(line)
	return lines


static func _edge(pts: PackedVector2Array, a: Vector2, b: Vector2, step: float) -> void:
	# Straight run from a (inclusive) to b (exclusive — the arc picks it up).
	var n := maxi(1, int(a.distance_to(b) / step))
	for i in n:
		_push(pts, a.lerp(b, float(i) / float(n)))


static func _arc(
	points: PackedVector2Array, c: Vector2, r: float, a0: float, a1: float, step: float
) -> void:
	var n := maxi(2, int(ceil(r * (a1 - a0) / step)))
	for i in n + 1:
		var a := a0 + (a1 - a0) * float(i) / float(n)
		_push(points, c + Vector2(cos(a) * r, sin(a) * r))


## Append skipping exact repeats: the base path's corner seams produce
## duplicate consecutive points (edge-exclusive meets arc-inclusive), and
## ear-clip triangulation fails on them — every hand-drawn path stays
## duplicate-free at the source.
static func _push(pts: PackedVector2Array, p: Vector2) -> void:
	if pts.is_empty() or pts[pts.size() - 1] != p:
		pts.append(p)
