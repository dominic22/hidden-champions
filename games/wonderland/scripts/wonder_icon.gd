extends Control
## The wonder badge's motif (design §3.3): one 22x22 code-drawn icon per
## wonder — the golden boulder (Strength), the flame (Embers), the
## snowflake (Frost), the gust (Breeze). Frost and breeze ride palette-
## honest STONE_GREY / SAGE_GREEN (no new constants). The halo is the
## badge-entrance glow, fading out in the kind's color.

const ICON_CENTER := Vector2(11.0, 11.0)
const DISC_RADIUS := 7.5
const FACET_LERP := 0.25
const FLAME_SWAY_HZ := 3.0
const FLAME_SWAY_PX := 1.0
const BREEZE_SWAY_HZ := 1.8
const BREEZE_SWAY_PX := 0.6
const HALO_TIME := 0.6
const FALLBACK_KIND := &"strength"

var reduced_motion := false

var wonder: StringName = FALLBACK_KIND
var halo_color := Color(1.0, 1.0, 1.0, 0.0)
var halo_amount := 0.0

var _time := 0.0
var _halo_tween: Tween


func _process(delta: float) -> void:
	# The flame sway and halo breathing are idle loops — frozen at phase 0
	# under reduced motion (design §5).
	if not reduced_motion:
		_time += delta
	queue_redraw()


func play_halo(glow: Color) -> void:
	# The badge-entrance halo: the kind's glow fading out over 0.6 s.
	halo_color = glow
	if _halo_tween != null and _halo_tween.is_valid():
		_halo_tween.kill()
	halo_amount = 1.0
	_halo_tween = create_tween()
	_halo_tween.tween_property(self, "halo_amount", 0.0, HALO_TIME)


func _draw() -> void:
	if halo_amount > 0.0:
		draw_circle(ICON_CENTER, 11.0, Color(halo_color, 0.30 * halo_amount))
		draw_circle(ICON_CENTER, 7.0, Color(halo_color, 0.35 * halo_amount))
	draw_set_transform(ICON_CENTER, 0.0, Vector2.ONE)
	match wonder:
		&"strength":
			_draw_strength()
		&"embers":
			_draw_embers()
		&"frost":
			_draw_frost()
		&"breeze":
			_draw_breeze()
		_:
			_draw_strength()
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _draw_strength() -> void:
	# The golden boulder: a BERET_YELLOW disc, two darkened facet arcs, and
	# three FLAME_GOLD power ticks radiating from the upper-left.
	draw_circle(Vector2(0.0, 0.4), DISC_RADIUS, Palette.BERET_YELLOW)
	var facet := Palette.BERET_YELLOW.lerp(Palette.INK_DARK, FACET_LERP)
	draw_arc(Vector2(-2.4, 1.6), 4.6, 0.4, 1.5, 12, facet, 1.4)
	draw_arc(Vector2(2.8, -0.6), 3.6, 3.5, 4.6, 12, facet, 1.4)
	for angle in [-2.62, -2.36, -2.10]:
		var dir := Vector2(cos(angle), sin(angle))
		draw_line(
			dir * 9.6 + Vector2(0.0, 0.4),
			dir * 12.6 + Vector2(0.0, 0.4),
			Palette.FLAME_GOLD,
			1.7,
			true
		)


func _draw_embers() -> void:
	# The flame: a red teardrop, a gold inner teardrop, an orange core,
	# swaying ±1 px at 3 Hz — the torch flame's flicker language.
	var sway := 0.0
	if not reduced_motion:
		sway = sin(_time * FLAME_SWAY_HZ) * FLAME_SWAY_PX
	var offset := Vector2(sway, 0.0)
	_draw_flame(1.0, 0.6, offset, Palette.EMBER_RED)
	_draw_flame(0.56, 2.2, offset, Palette.FLAME_GOLD)
	draw_circle(offset + Vector2(0.0, 2.8), 1.6, Palette.EMBER_ORANGE)


func _draw_frost() -> void:
	# The snowflake: six STONE_GREY spokes with tick pairs at r 5, and a
	# TUNIC_CREAM centre dot.
	for i in range(6):
		var angle := TAU * i / 6.0
		var dir := Vector2(cos(angle), sin(angle))
		draw_line(Vector2.ZERO, dir * 8.0, Palette.STONE_GREY, 1.6, true)
		for side in [-0.6, 0.6]:
			var tick := Vector2(cos(angle + side), sin(angle + side))
			draw_line(dir * 5.0, dir * 5.0 + tick * 2.6, Palette.STONE_GREY, 1.6, true)
	draw_circle(Vector2.ZERO, 1.5, Palette.TUNIC_CREAM)


func _draw_breeze() -> void:
	# The gust: three SAGE_GREEN arcs (lengths 14/10/6) trailing a
	# TUFT_YELLOW leaf dot, drifting gently.
	var drift := 0.0
	if not reduced_motion:
		drift = sin(_time * BREEZE_SWAY_HZ) * BREEZE_SWAY_PX
	_draw_gust(7.0, -4.0, 3.4, drift)
	_draw_gust(5.4, 0.4, 2.6, drift)
	_draw_gust(3.4, 4.6, 1.8, drift)
	draw_circle(Vector2(6.4, -4.6 + drift), 2.1, Palette.TUFT_YELLOW)


func _draw_flame(scale: float, dy: float, offset: Vector2, color: Color) -> void:
	# A two-lobe teardrop sampled from the mockup's cubic sides.
	var tip := offset + Vector2(0.0, -8.6 * scale + dy)
	var base := offset + Vector2(0.0, 6.6 * scale + dy)
	var right_c1 := offset + Vector2(5.6 * scale, -3.4 * scale + dy)
	var right_c2 := offset + Vector2(5.0 * scale, 3.0 * scale + dy)
	var left_c1 := offset + Vector2(-5.0 * scale, 3.0 * scale + dy)
	var left_c2 := offset + Vector2(-5.6 * scale, -3.4 * scale + dy)
	var pts := PackedVector2Array()
	pts.append(tip)
	for i in range(1, 9):
		pts.append(_bezier(tip, right_c1, right_c2, base, i / 8.0))
	for i in range(1, 8):
		pts.append(_bezier(base, left_c1, left_c2, tip, i / 8.0))
	draw_colored_polygon(pts, color)


func _draw_gust(half_len: float, y: float, lift: float, drift: float) -> void:
	var start := Vector2(-half_len, y + drift)
	var end := Vector2(half_len, y + drift)
	var c1 := Vector2(-half_len * 0.4, y - lift + drift)
	var c2 := Vector2(half_len * 0.4, y - lift + drift)
	var pts := PackedVector2Array()
	for i in range(9):
		pts.append(_bezier(start, c1, c2, end, i / 8.0))
	draw_polyline(pts, Palette.SAGE_GREEN, 1.7, true)


func _bezier(p0: Vector2, c1: Vector2, c2: Vector2, p1: Vector2, t: float) -> Vector2:
	var u := 1.0 - t
	return p0 * u * u * u + c1 * 3.0 * u * u * t + c2 * 3.0 * u * t * t + p1 * t * t * t
