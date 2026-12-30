extends Node2D
## Ambient forest treeline (visuals/01-gameplay.png): a gnarled tree roughly
## every 450px, rooted at the ground line behind the gameplay — tapering
## kinked trunks with root flares and bark streaks, an asymmetric
## multi-lobe canopy in three tone layers (deep base, sage mid, a lit
## sun-side crown) with golden glints, and a slow canopy sway. The
## treeline breaks the painted horizon. Every detail is phase-locked to
## the tree's world position — no randomness, stable in headless runs.
## Round 6: a tree whose base x falls inside a TerrainProfile gap is
## skipped — nothing grows out of a pit mouth (is_gap_at is flat-false
## with no profile node, so synthetic scenes plant everything).

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/tree.png"
const PAINTED_HEIGHT := 190.0

@export var start_x := -100.0
@export var end_x := 6000.0
@export var tree_spacing := 450.0

var _time := 0.0
var _painted: Texture2D
var _paint_checked := false


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	var count := int((end_x - start_x) / tree_spacing)
	for i in range(count):
		var base_x := start_x + float(i) * tree_spacing + sin(i * 7.7) * 90.0
		if TerrainProfile.is_gap_at(base_x + global_position.x):
			continue
		var phase := base_x * 0.021
		var scale := 0.85 + _hash(phase * 1.3) * 0.45
		var sway := sin(_time * 0.6 + phase) * 2.0
		if _paint() != null:
			var draw_h := PAINTED_HEIGHT * scale
			var draw_w := draw_h * float(_painted.get_width()) / float(_painted.get_height())
			draw_texture_rect(
				_painted, Rect2(base_x - draw_w * 0.5 + sway, -draw_h, draw_w, draw_h), false
			)
			continue
		var trunk_h := 150.0 * scale

		# Gnarled trunk: a tapering quad-strip polygon with hash-driven
		# kinks (never the near-zero leans a bare sin() lands for some
		# trees), a root flare, a moss collar, a warm bark streak and a
		# knot — tone on tone, no outlines.
		var foot := Vector2(base_x, 0.0)
		var lean_a := (_hash(phase + 11.7) - 0.5) * 30.0
		var lean_b := (_hash(phase + 23.1) - 0.5) * 34.0
		var lean_c := (_hash(phase + 37.9) - 0.5) * 26.0 + sway
		var kink_a := foot + Vector2(lean_a, -trunk_h * 0.38)
		var kink_b := kink_a + Vector2(lean_b, -trunk_h * 0.34)
		var crown := kink_b + Vector2(lean_c, -trunk_h * 0.28)
		_draw_tapered_trunk([foot, kink_a, kink_b, crown], [10.0, 7.0, 5.0, 3.0], scale)
		# Root flare — two short angled lines and a foot knob.
		var flare := 0.4 + _hash(phase + 3.3) * 0.5
		draw_line(foot, foot + Vector2(-9.0 * scale * flare, 1.5), Palette.BOOT_BROWN, 4.5 * scale)
		draw_line(
			foot, foot + Vector2(10.0 * scale * (1.1 - flare), 1.5), Palette.BOOT_BROWN, 4.0 * scale
		)
		draw_circle(foot, 5.0 * scale, Palette.BOOT_BROWN)
		draw_circle(foot + Vector2(-3.0, -2.0), 3.0, Palette.SAGE_GREEN)
		# Warm sun-side bark streak hugging the middle segment's edge, and
		# a light knot below the lower kink — the gnarl reads in-game.
		var ab_normal := (kink_b - kink_a).normalized().orthogonal()
		draw_line(
			kink_a + ab_normal * 2.0 * scale,
			kink_b + ab_normal * 1.5 * scale,
			Palette.BOOT_BROWN.lightened(0.22),
			2.4 * scale
		)
		draw_circle(
			kink_a + Vector2(2.0 * scale, trunk_h * 0.09),
			1.8 * scale,
			Palette.BOOT_BROWN.lightened(0.3)
		)
		# A crooked branch stub.
		var stub_side := 1.0 if sin(i * 9.1) >= 0.0 else -1.0
		var stub := kink_b + Vector2(stub_side * 16.0 * scale, -7.0 * scale)
		draw_line(kink_b, stub, Palette.BOOT_BROWN, 3.5 * scale)
		draw_circle(stub, 4.0 * scale, Palette.SAGE_GREEN)

		# Organic canopy: five to seven lobes on a hash-scattered,
		# deliberately asymmetric dome. Three tone layers in the
		# reference's language — the mid green forms the silhouette, the
		# deep tone reads as underside shadow (drawn first, peeking
		# below), the bright tone is a sun-side crown on top. No dark rim:
		# no layer is larger than the mid silhouette.
		var lobes := 5 + int(_hash(phase * 5.1) * 2.99)
		var canopy_c := Vector2(crown.x, crown.y - 16.0 * scale)
		for layer in range(3):
			var col := Palette.SAGE_GREEN
			var reach := 1.0
			var lean := Vector2.ZERO
			if layer == 0:
				# Deep underside shadow — slightly smaller, leaned down and
				# away from the sun so its shaded belly reads clearly under
				# the mid silhouette without ever ringing the top.
				col = Palette.SAGE_DEEP
				reach = 0.94
				lean = Vector2(5.0, 10.0) * scale
			elif layer == 2:
				# The lit crown leans to the sun side, well inside the
				# silhouette so no bright ring shows either.
				col = Palette.EMERALD_BRIGHT
				reach = 0.58
				lean = Vector2(-9.0, -5.0) * scale
			for k in range(lobes):
				var ang := PI + PI * ((float(k) + _hash(phase + k * 1.7)) / float(lobes))
				var ring_r := (26.0 + _hash(phase + k * 3.1) * 16.0) * scale * reach
				var lobe := (7.0 + _hash(phase + k * 5.3) * 5.0) * scale * reach
				var offset := Vector2(cos(ang) * ring_r * 1.25, sin(ang) * ring_r * 0.75) + lean
				draw_circle(canopy_c + offset, lobe, col)
			# A translucent sun-wash on the canopy's sun side — the reference's
			# directional light, tone on tone.
			if layer == 1:
				draw_circle(
					canopy_c + Vector2(-16.0 * scale, -10.0 * scale),
					30.0 * scale,
					Color(Palette.TUFT_YELLOW, 0.28)
				)

		# Golden highlight dots on the canopy's sun side.
		for glint in range(3):
			var glint_x := crown.x - 18.0 * scale + float(glint) * 9.0 * scale
			var glint_y := crown.y - 26.0 * scale + sin(phase * 2.9 + glint) * 8.0 * scale
			var glint_col := Palette.BERET_YELLOW if glint == 1 else Palette.TUFT_YELLOW
			draw_circle(Vector2(glint_x, glint_y), 2.2, glint_col)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted


func _draw_tapered_trunk(joints: Array, widths: Array, scale: float) -> void:
	# A filled quad strip through the joints, half-widths per joint — the
	# trunk tapers continuously instead of stepping through line widths.
	var left := PackedVector2Array()
	var right := PackedVector2Array()
	for j in range(joints.size()):
		var p: Vector2 = joints[j]
		var w: float = widths[j] * scale * 0.5
		var d := Vector2.ZERO
		if j == 0:
			d = (joints[1] - joints[0]).normalized()
		else:
			d = (joints[j] - joints[j - 1]).normalized()
		var n := Vector2(-d.y, d.x)
		left.append(p + n * w)
		right.append(p - n * w)
	var poly := PackedVector2Array()
	for j in range(left.size()):
		poly.append(left[j])
	for j in range(right.size() - 1, -1, -1):
		poly.append(right[j])
	draw_colored_polygon(poly, Palette.BOOT_BROWN)


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))
