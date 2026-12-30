extends Node2D
## Painterly terrain (visuals/01-gameplay.png's ground band): an organic
## undulating grass lip with tufts hanging over the edge, an earth body with
## moss patches, stone specks and depth shading — no flat rects. All detail
## is phase-locked to the platform's world position, so every instance looks
## hand-placed while staying deterministic (and stable in headless runs).
## Round 5 adds the SLOPE mode (the approved
## .opencode/design/round-5-hills/ pass): a hill parent — terrain group
## plus a real profile — is painted as one continuous ribbon, the same
## strip, earth and lip language bent along the profile, with moss
## cascades on steep flanks and the slick chute read along the fall line.
## Round 6 carves pits: a hill with `gaps` paints ONE ribbon per
## sub-span (never across a gap mouth — paint ≡ collision), the grass
## drape hanging over the gap lips (the overhang idiom), and the 90°
## lip faces get the saturated flank treatment plus EARTH_SHADOW depth
## strata below them (plan-gate Q7, resolved in-language).
## Every flat user answers the gate null and keeps this script's exact
## established look.

const LIP := 6.0  # grass band thickness
const BLADE_SPACING := 14.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const GRASS_PATH := "res://assets/terrain/grass_strip.png"
const EARTH_PATH := "res://assets/terrain/earth_tile.png"
const GRASS_OVERHANG := 12.0
const SEAM_OVERLAP := 14.0
# ── Slope mode (design round-5-hills §3.10) — ribbon, runs and bands ──
const SLOPE_STEP := 6.0  # ribbon sampling density along the profile
const RUN_LEN := 128.0  # strip/earth run slice width
const RUN_OVERLAP := 16.0  # adjacent-run overlap along the surface
const ROW_TUCK := 14.0  # earth-row overlap down the normal
const FOOT_EXTEND := 24.0  # the first/last runs drape past the feet
const DROOP := 0.25  # tuft tip bend toward the fall line, full at 33°
const DROOP_FULL := 33.0  # the steepest walkable face — droop saturates
const FLANK_START := 35.0  # degrees — the moss-cascade + speck band
const FLANK_FULL := 55.0  # degrees — the flank lip fully thinned
const CHUTE_TUFT_SPACING := 8.0  # the combed chute tuft rhythm
const STREAK_SPACING := 26.0  # the chute fall-line streak rhythm
const CREST_RAMP_START := 8.0  # degrees — crest light fades in here on
const CREST_RAMP_FULL := 16.0  # convex crowns, staying on past it
const CURV_CREST := 0.006  # convex (skyline-tuft) curvature threshold
const CURV_VALLEY := -0.006  # concave (sheltered-tuft) threshold
const VALLEY_CURV_MAX := 0.012  # the valley shade pool's full-strength dip
const PIT_STRATA := 4  # EARTH_SHADOW depth strata below a gap lip
const PIT_WALL_STONE_H := 14.0  # the first wall stone's depth below the lip
const RUN_STEP := RUN_LEN - RUN_OVERLAP  # run cadence along the surface
const RUN_HALF := RUN_LEN * 0.5
const ROW_H := 64.0  # texture slice height (the strip + one earth row)
const ROW_STEP := ROW_H - ROW_TUCK  # earth-row cadence down the normal
const FEATHER := 12.0  # tone-thread fade past each foot
const SRC_WRAP_X := 512.0 - RUN_LEN  # src-x phase wrap (512-wide tiles)
const EARTH_TILE_H := 512.0  # the earth tile's height (art contract §Terrain)
const PHASE_X := 0.05  # the world-x phase constant (the _hash doctrine)
const CASCADE_SPACING := 60.0  # flank moss-cascade cadence
const MOSS_SPACING := 90.0  # round moss patch cadence (today's rule)
const STONE_SPACING := 130.0  # flat stone speck cadence (today's rule)
const FLANK_STONE_SPACING := 70.0  # worn flank stone cadence
const CODE_WASHES := [[0.25, 0.45], [0.55, 0.45], [0.80, 0.55]]
# The code mode's earth companions — today's in-script values, unchanged.
const EARTH_BODY := Color(0.36, 0.26, 0.17)
const EARTH_DEEP := Color(0.30, 0.215, 0.14)
const EARTH_SHADOW := Color(0.20, 0.15, 0.09)


## One SLOPE_STEP station on the surface ribbon — the slope model's atom
## (design §2.2). All positions are local; every phase input is world x.
class RibbonSample:
	var pos := Vector2.ZERO  # on the profile line
	var world_x := 0.0  # the station's world x — the phase anchor
	var tangent := Vector2.RIGHT  # unit tangent, pointing east
	var normal := Vector2.UP  # out of the hill — flat reads (0, -1)
	var angle := 0.0  # atan2(tangent.y, tangent.x)
	var steep := 0.0  # |angle| in degrees
	var fall := Vector2.DOWN  # the tangent sign-flipped so fall.y > 0
	var curv := 0.0  # angle(x+12) - angle(x-12): + crest, - valley
	var chute := false  # inside a chute span — is_chute semantics
	var arc := 0.0  # arc length from the west foot


## The hill as one continuous surface — both paint modes render from
## this one model, so the painted strip and the code fallback read as
## twins on the same hill (design §2.2). Round 6 splits a gapped hill
## into one ribbon per sub-span; each answers its own feet, bury line
## and lip flags (design round-6 decision 1).
class SlopeRibbon:
	var samples: Array[RibbonSample] = []
	var anchor_x := 0.0  # the parent's world x
	var west := 0.0  # the local profile bounds — the feet
	var east := 0.0
	var bottom := 0.0  # lowest top + base_depth — the bury line
	var total := 0.0  # the ribbon's arc length
	var phase := 0.0  # the west foot's world-x phase
	var west_lip := false  # a gap abuts the west end — the 90° pit face
	var east_lip := false  # a gap abuts the east end — the 90° pit face


@export var size := Vector2(200.0, 40.0)

var _grass: Texture2D
var _earth: Texture2D
var _paint_checked := false
var _slope: Node2D


func _ready() -> void:
	texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED
	_slope = _slope_parent()


func _draw() -> void:
	if _slope != null:
		_draw_slope()
		return
	if _painted_terrain():
		return
	var half := Vector2(size.x / 2.0, size.y / 2.0)
	var phase := global_position.x * 0.05
	var depth := clampf(size.y / 40.0, 0.6, 1.0)

	# Earth body, darkening toward the base like the painted ground.
	draw_rect(Rect2(-half, size), Color(0.36, 0.26, 0.17))
	draw_rect(
		Rect2(Vector2(-half.x, half.y - size.y * 0.25), Vector2(size.x, size.y * 0.25)),
		Color(0.30, 0.215, 0.14)
	)

	# Moss patches and stone specks scattered by position-locked phases.
	var moss_count := int(size.x / 90.0) + 1
	for i in range(moss_count):
		var mx := _hash(phase + i * 3.7) * (size.x - 30.0) - half.x + 15.0
		var my := -half.y + LIP + 6.0 + _hash(phase * 1.3 + i * 5.1) * (size.y - LIP - 16.0)
		var mr := 3.0 + _hash(phase + i * 9.2) * 4.0
		draw_circle(Vector2(mx, my), mr, Color(Palette.SAGE_GREEN, 0.35))
	var stone_count := int(size.x / 130.0) + 1
	for i in range(stone_count):
		var sx := _hash(phase * 2.1 + i * 7.3) * (size.x - 20.0) - half.x + 10.0
		var sy := -half.y + LIP + 8.0 + _hash(phase * 0.7 + i * 4.9) * (size.y - LIP - 18.0)
		draw_circle(Vector2(sx, sy), 2.0 + _hash(phase + i * 2.6) * 1.5, Palette.STONE_GREY)

	# Organic grass lip: an undulating sage band capping the earth.
	var lip_points := PackedVector2Array()
	var edge_points := PackedVector2Array()
	var steps := clampi(int(size.x / 16.0), 8, 200)
	for i in range(steps + 1):
		var x := -half.x + size.x * float(i) / float(steps)
		var wave := sin(phase + x * 0.11) * 1.6 + sin(phase * 1.7 + x * 0.043) * 1.4
		lip_points.append(Vector2(x, -half.y + wave))
		edge_points.append(Vector2(x, -half.y + LIP + wave * 0.6))
	for i in range(steps, -1, -1):
		lip_points.append(edge_points[i])
	draw_colored_polygon(lip_points, Palette.SAGE_GREEN)
	# Tone layering instead of an underline stroke: a translucent deep
	# band melting under the lip's bottom edge — value contrast, no rim.
	var band_points := PackedVector2Array()
	for i in range(steps + 1):
		band_points.append(Vector2(edge_points[i].x, edge_points[i].y + 3.0))
	for i in range(steps, -1, -1):
		band_points.append(edge_points[i])
	draw_colored_polygon(band_points, Color(Palette.SAGE_DEEP, 0.45))

	# Grass tufts hanging over the lip, with occasional golden highlights.
	var tufts := int(size.x / BLADE_SPACING)
	for i in range(tufts):
		var bx := -half.x + (float(i) + 0.5) * BLADE_SPACING
		var tall := 3.0 + _hash(phase + i * 1.618) * 4.0
		var sway := (sin(phase * 2.3 + i)) * 1.5
		var col: Color = Palette.SAGE_DEEP
		if _hash(phase * 3.1 + i * 2.7) > 0.62:
			col = Palette.TUFT_YELLOW
		for blade in range(3):
			var dx := float(blade - 1) * 1.8
			draw_line(
				Vector2(bx + dx, -half.y + 2.0),
				Vector2(bx + dx + sway, -half.y - tall + blade),
				col,
				1.4
			)
	# A soft shadow along the lip's base grounds the grass into the earth.
	draw_line(
		Vector2(-half.x + 1.0, -half.y + LIP + 1.0),
		Vector2(half.x - 1.0, -half.y + LIP + 1.0),
		Color(0.20, 0.15, 0.09, 0.35 * depth),
		2.0
	)


func _painted_terrain() -> bool:
	if not _ensure_textures():
		return false
	var half := Vector2(size.x / 2.0, size.y / 2.0)
	var top := -half.y
	var earth_top := top + GRASS_OVERHANG
	var earth_h := size.y - GRASS_OVERHANG
	if earth_h > 0.0:
		# Tuck the earth under the grass so the join is not a bare tile edge.
		draw_texture_rect(
			_earth, Rect2(-half.x, earth_top - SEAM_OVERLAP, size.x, earth_h + SEAM_OVERLAP), true
		)
	var strip_h := float(_grass.get_height())
	draw_texture_rect(_grass, Rect2(-half.x, earth_top - strip_h, size.x, strip_h), true)
	return true


func _ensure_textures() -> bool:
	# The painted path's lazy load, shared by the flat and slope modes —
	# a missing PNG leaves the caller on its code-drawn look.
	if not _paint_checked:
		_paint_checked = true
		_grass = PAINTED.load_texture(GRASS_PATH)
		_earth = PAINTED.load_texture(EARTH_PATH)
	return _grass != null and _earth != null


func _slope_parent() -> Node2D:
	# The doubly-safe gate (design §2.1): slope mode answers only a
	# terrain-group parent that carries a real profile. Every flat ground
	# and platform answers null and keeps this script's exact flat look.
	var p := get_parent()
	if p is Node2D and p.is_in_group(&"terrain") and "profile" in p:
		if (p.get("profile") as PackedVector2Array).size() >= 2:
			return p
	return null


func _draw_slope() -> void:
	# The slope paint (design §3 + round-6 decision 1): one ribbon per
	# sub-span first, then either paint mode from the same model —
	# rotated strip runs when the user's PNGs are in, the code-drawn
	# ribbon otherwise. A hill without gaps answers exactly one ribbon,
	# the round-5 look unchanged. Fully static, no redraws.
	var ribbons := _build_ribbons(_slope)
	if ribbons.is_empty():
		return
	var painted := _ensure_textures()
	for ribbon in ribbons:
		if painted:
			_draw_slope_painted(ribbon)
		else:
			_draw_slope_code(ribbon)


func _build_ribbons(parent: Node2D) -> Array[SlopeRibbon]:
	# One ribbon per sub-span: the parent's top_spans seam answers each
	# sub-span's sample run, and each run becomes its own ribbon — the
	# same per-station model as round 5 (tangent, normal, fall line,
	# curvature, arc length), but per sub-span, so no ribbon is ever
	# built across a gap mouth: paint ≡ collision by construction. An
	# end with a gap just outside it (the parent's is_gap) is a lip —
	# the pit-wall treatment's flag; a foot keeps the drape.
	var ribbons: Array[SlopeRibbon] = []
	var runs: Array = parent.call("top_spans", SLOPE_STEP)
	for run in runs:
		var tops := run as PackedVector2Array
		if tops == null or tops.size() < 2:
			continue
		var ribbon := SlopeRibbon.new()
		ribbon.west = tops[0].x
		ribbon.east = tops[tops.size() - 1].x
		if ribbon.east <= ribbon.west:
			continue
		ribbon.anchor_x = parent.global_position.x
		ribbon.phase = (ribbon.anchor_x + ribbon.west) * PHASE_X
		var samples: Array[RibbonSample] = []
		for i in range(tops.size()):
			var s := RibbonSample.new()
			s.pos = tops[i]
			s.world_x = ribbon.anchor_x + tops[i].x
			samples.append(s)
		var last_i := samples.size() - 1
		for i in range(samples.size()):
			# Clamped one-sided tangents at the feet, so a chute face's ends
			# never flatten — the same edge handling the mockup's ribbon uses.
			var a: RibbonSample = samples[maxi(0, i - 1)]
			var b: RibbonSample = samples[mini(last_i, i + 1)]
			var s: RibbonSample = samples[i]
			var t := b.pos - a.pos
			t = t.normalized() if t.length() > 0.000001 else Vector2.RIGHT
			s.tangent = t
			s.normal = Vector2(t.y, -t.x)
			s.angle = atan2(t.y, t.x)
			s.steep = rad_to_deg(absf(s.angle))
			if t.y > 0.000001:
				s.fall = t
			elif t.y < -0.000001:
				s.fall = -t
			else:
				s.fall = Vector2.DOWN
			s.chute = bool(parent.call("is_chute", s.world_x))
		for i in range(samples.size()):
			# Curvature: the angle change across ±2 stations (+ crest, - valley).
			var a0: RibbonSample = samples[maxi(0, i - 2)]
			var a2: RibbonSample = samples[mini(last_i, i + 2)]
			samples[i].curv = a2.angle - a0.angle
		var acc := 0.0
		samples[0].arc = 0.0
		for i in range(1, samples.size()):
			acc += samples[i].pos.distance_to(samples[i - 1].pos)
			samples[i].arc = acc
		ribbon.total = acc
		var lowest := -INF
		for s in samples:
			lowest = maxf(lowest, s.pos.y)
		var base_depth := 60.0
		if "base_depth" in parent:
			base_depth = float(parent.get("base_depth"))
		ribbon.bottom = lowest + base_depth
		ribbon.samples = samples
		ribbon.west_lip = bool(parent.call("is_gap", ribbon.anchor_x + ribbon.west - 0.5))
		ribbon.east_lip = bool(parent.call("is_gap", ribbon.anchor_x + ribbon.east + 0.5))
		ribbons.append(ribbon)
	return ribbons


func _arc_point(ribbon: SlopeRibbon, a: float) -> RibbonSample:
	# The station at arc length `a`: an interpolated position framed by
	# its nearest station; past either foot it extends along the end
	# tangent — where the FOOT_EXTEND drape runs lie.
	var samples: Array[RibbonSample] = ribbon.samples
	var last_i := samples.size() - 1
	var near: RibbonSample
	var p := RibbonSample.new()
	if a < 0.0:
		near = samples[0]
		p.pos = near.pos + near.tangent * a
	elif a > ribbon.total:
		near = samples[last_i]
		p.pos = near.pos + near.tangent * (a - ribbon.total)
	else:
		var i := 1
		while i < last_i and samples[i].arc < a:
			i += 1
		var a0: RibbonSample = samples[i - 1]
		var b: RibbonSample = samples[i]
		var t := (a - a0.arc) / maxf(0.000001, b.arc - a0.arc)
		p.pos = a0.pos.lerp(b.pos, t)
		near = a0 if t < 0.5 else b
	p.world_x = ribbon.anchor_x + p.pos.x
	p.tangent = near.tangent
	p.normal = near.normal
	p.angle = near.angle
	p.steep = near.steep
	p.fall = near.fall
	p.curv = near.curv
	p.chute = near.chute
	return p


func _arc_slots(
	ribbon: SlopeRibbon, spacing: float, extend: float, phase: float
) -> Array[RibbonSample]:
	# Deterministic detail slots every `spacing` of arc length, the grid
	# offset by a const phase — position-locked, no randomness anywhere.
	var slots: Array[RibbonSample] = []
	var a := -extend + phase * spacing
	while a <= ribbon.total + extend:
		slots.append(_arc_point(ribbon, a))
		a += spacing
	return slots


func _run_slots(ribbon: SlopeRibbon) -> Array[RibbonSample]:
	# Run centers every RUN_STEP of arc length, START-anchored (a run
	# covers c ± RUN_HALF): keep adding runs while a run's start sits
	# before the needed coverage end, so the last run overshoots past
	# the foot extension and drapes over the flat neighbour's strip.
	# The grass strip walk: at a gap lip the FOOT_EXTEND drape hangs
	# over the mouth deliberately — the grass-overhang idiom (round-6
	# decision 1). The earth walk is _earth_runs, which stops at lips.
	var slots: Array[RibbonSample] = []
	var c := -FOOT_EXTEND + RUN_HALF
	while c - RUN_HALF < ribbon.total + FOOT_EXTEND:
		slots.append(_arc_point(ribbon, c))
		c += RUN_STEP
	return slots


func _earth_runs(ribbon: SlopeRibbon) -> Array:
	# The earth rows' run walk: the same RUN_STEP cadence, but a gap lip
	# is a hard stop — each run's slice crops to the mouth's edge so no
	# earth curtains over the pit (the open mouth is the point of a
	# gap). A foot keeps the FOOT_EXTEND over-bury exactly as round 5.
	# Answers [sample, left_crop, right_crop] triples, the crops in
	# run-local px along the tangent.
	var out: Array = []
	var west_limit := 0.0 if ribbon.west_lip else -FOOT_EXTEND
	var east_limit := ribbon.total if ribbon.east_lip else ribbon.total + FOOT_EXTEND
	var c := west_limit + RUN_HALF
	while c - RUN_HALF < east_limit:
		var left := maxf(0.0, west_limit - (c - RUN_HALF)) if ribbon.west_lip else 0.0
		var right := maxf(0.0, (c + RUN_HALF) - east_limit) if ribbon.east_lip else 0.0
		if RUN_LEN - left - right > 0.5:
			out.append([_arc_point(ribbon, c), left, right])
		c += RUN_STEP
	return out


func _lip_eff(s: RibbonSample) -> float:
	# The chute's tight tidy edge and the flank's draped thin (design
	# §3.6/§3.7). The painted strip keeps its full plush thickness — the
	# drape read — so thinning only shapes the code-mode lip band and
	# the garnish offsets.
	if s.chute:
		return LIP * 0.75
	if s.steep >= FLANK_START:
		return LIP * (1.0 - 0.45 * smoothstep(FLANK_START, FLANK_FULL, s.steep))
	return LIP


func _lip_wave(ribbon: SlopeRibbon, world_x: float) -> float:
	# Today's undulating-lip formula, verbatim, on the sample's world x —
	# at 0° the slope lip is exactly the flat lip.
	return (
		sin(ribbon.phase + world_x * 0.11) * 1.6 + sin(ribbon.phase * 1.7 + world_x * 0.043) * 1.4
	)


func _draw_slope_painted(ribbon: SlopeRibbon) -> void:
	# Rotated sub-region placement (design §3.2): the strip and the earth
	# tile walk the ribbon in RUN_LEN runs, each slice rotated to its
	# station's tangent, src regions phase-locked to world x in two
	# decorrelated streams (+211 apart) so strip and earth never repeat
	# in lockstep. The strip's grass-band baseline — 12 px above its
	# bottom edge — rides the profile line, blades overhanging up-slope
	# exactly as the flat strip overhangs a platform edge. No engine-
	# drawn stones or tufts here: the baked tile pebbles and blades
	# carry them; the garnish alone rides on top.
	for triple in _earth_runs(ribbon):
		# Earth rows step ROW_STEP down the normal, the first tucked +2
		# above the profile under the strip's buried bottom, over-buried
		# one row past the body bottom — never a bare tile edge. At a
		# gap lip the slice crops flush to the mouth (round-6 decision 1):
		# the earth ends at the pit wall, never curtains the opening.
		var run: RibbonSample = triple[0]
		var left_crop: float = triple[1]
		var right_crop: float = triple[2]
		var slice_w := RUN_LEN - left_crop - right_crop
		var rows := ceili((ribbon.bottom - run.pos.y + 2.0 + ROW_TUCK) / ROW_STEP)
		for r in range(rows):
			var off := 2.0 - ROW_STEP * float(r)
			draw_set_transform(run.pos + run.normal * off, run.angle, Vector2.ONE)
			draw_texture_rect_region(
				_earth,
				Rect2(-RUN_HALF + left_crop, 0.0, slice_w, ROW_H),
				Rect2(
					posmod(run.world_x * 0.7, SRC_WRAP_X) + left_crop,
					posmod(float(r) * ROW_H, EARTH_TILE_H),
					slice_w,
					ROW_H
				)
			)
	for run in _run_slots(ribbon):
		draw_set_transform(run.pos - run.normal * GRASS_OVERHANG, run.angle, Vector2.ONE)
		draw_texture_rect_region(
			_grass,
			Rect2(-RUN_HALF, -ROW_H, RUN_LEN, ROW_H),
			Rect2(posmod(run.world_x * 0.7 + 211.0, SRC_WRAP_X), 0.0, RUN_LEN, ROW_H)
		)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_pit_walls(ribbon, true)
	_draw_slope_garnish(ribbon, true)


func _draw_slope_code(ribbon: SlopeRibbon) -> void:
	# The same ribbon in _draw primitives (design §3.3) — tone layering,
	# never an outline stroke.
	var samples: Array[RibbonSample] = ribbon.samples

	# 1 · earth body: the profile closed down to the body bottom.
	var body := PackedVector2Array()
	for s in samples:
		body.append(s.pos)
	body.append(Vector2(ribbon.east, ribbon.bottom))
	body.append(Vector2(ribbon.west, ribbon.bottom))
	draw_colored_polygon(body, EARTH_BODY)

	# 2 · depth washes follow the surface — the flat mode's darkening
	# sheared onto the slope (the painted_hills wash-stack idiom).
	for wash in CODE_WASHES:
		var wash_frac := float(wash[0])
		var poly := PackedVector2Array()
		for s in samples:
			var d := (ribbon.bottom - s.pos.y) * wash_frac
			poly.append(s.pos - s.normal * d)
		poly.append(Vector2(ribbon.east, ribbon.bottom))
		poly.append(Vector2(ribbon.west, ribbon.bottom))
		draw_colored_polygon(poly, Color(EARTH_DEEP, float(wash[1])))

	# 2b · the 90° faces a gap carves: the saturated flank treatment plus
	# EARTH_SHADOW depth strata below the lips (round-6 decision 1).
	_draw_pit_walls(ribbon, false)

	# 3 · moss: today's round patches below the flank band; chute faces
	# are worn smooth and skip them.
	for s in _arc_slots(ribbon, MOSS_SPACING, 0.0, 0.31):
		if s.steep < FLANK_START and not s.chute:
			var d := ribbon.bottom - s.pos.y
			var off := -(LIP + 6.0 + _hash(s.world_x * 1.3) * maxf(4.0, d - LIP - 16.0))
			draw_circle(
				s.pos + s.normal * off,
				3.0 + _hash(s.world_x * 9.2) * 4.0,
				Color(Palette.SAGE_GREEN, 0.35)
			)

	# 4 · stones: the flat rule per STONE_SPACING; the worn flank rule per
	# FLANK_STONE_SPACING, each speck grounded by its shadow crescent.
	for s in _arc_slots(ribbon, STONE_SPACING, 0.0, 0.53):
		if s.steep < FLANK_START and not s.chute:
			var d := ribbon.bottom - s.pos.y
			var off := -(LIP + 8.0 + _hash(s.world_x * 0.7) * maxf(4.0, d - LIP - 18.0))
			_stone(s.pos + s.normal * off, 2.0 + _hash(s.world_x * 2.6) * 1.5, false)
	for s in _arc_slots(ribbon, FLANK_STONE_SPACING, 0.0, 0.29):
		if s.steep >= FLANK_START:
			var off := -(LIP + 6.0 + _hash(s.world_x * 1.9) * 40.0)
			_stone(s.pos + s.normal * off, 2.0 + _hash(s.world_x * 4.4) * 1.5, true)

	# 5 · the lip band: top edge at normal·wave, bottom edge a constant
	# along-normal thickness below it — constant visual thickness on a
	# slope. 6 · the deep-sage tone band melts under the lip's bottom.
	var top := PackedVector2Array()
	var bot := PackedVector2Array()
	for s in samples:
		var wave := _lip_wave(ribbon, s.world_x)
		top.append(s.pos + s.normal * wave)
		bot.append(s.pos + s.normal * (wave - _lip_eff(s)))
	var lip_band := PackedVector2Array()
	lip_band.append_array(top)
	for i in range(samples.size() - 1, -1, -1):
		lip_band.append(bot[i])
	draw_colored_polygon(lip_band, Palette.SAGE_GREEN)
	var tone_band := PackedVector2Array()
	for i in range(samples.size()):
		tone_band.append(bot[i])
	for i in range(samples.size() - 1, -1, -1):
		tone_band.append(bot[i] - samples[i].normal * 3.0)
	draw_colored_polygon(tone_band, Color(Palette.SAGE_DEEP, 0.45))

	# 7 · the valley shade pool — a whisper of settled shade under the lip,
	# widest at the dip's lowest sample (design §3.4).
	for i in range(samples.size() - 1):
		var s: RibbonSample = samples[i]
		var k := clampf(-s.curv / VALLEY_CURV_MAX, 0.0, 1.0)
		if k > 0.05:
			var width := 4.0 + 10.0 * k
			var off := -(_lip_eff(s) + width * 0.4)
			draw_line(
				s.pos + s.normal * off,
				samples[i + 1].pos + samples[i + 1].normal * off,
				Color(Palette.FERN_DEEP, 0.18 * k),
				width
			)

	_draw_slope_garnish(ribbon, false)
	_draw_slope_tufts(ribbon)

	# 8 · the lip grounding line — today's soft shadow, following the lip
	# base along the ribbon.
	for i in range(samples.size() - 1):
		var s: RibbonSample = samples[i]
		var off := -(_lip_eff(s) + 1.0)
		var depth := minf(1.0, (ribbon.bottom - s.pos.y) / 40.0)
		var alpha := 0.35 * depth * (0.7 if s.chute else 1.0)
		draw_line(
			s.pos + s.normal * off,
			samples[i + 1].pos + samples[i + 1].normal * off,
			Color(EARTH_SHADOW, alpha),
			2.0
		)


func _draw_pit_walls(ribbon: SlopeRibbon, painted: bool) -> void:
	# The pit walls (round-6 decision 1, plan-gate Q7): a sub-span's end
	# that faces a gap is a 90° earth face from the lip down to the bury
	# line. It gets the established flank treatment saturated — the moss
	# cascades and worn flank stones of the steep faces at full strength,
	# running straight down the fall line — plus EARTH_SHADOW depth
	# strata stepping down below the lip, each deeper band darker: the
	# pit reads as carved depth, within the same terrain language. Every
	# phase is position-locked to the wall's world x — no randomness.
	if not ribbon.west_lip and not ribbon.east_lip:
		return
	var k_a := 0.7 if painted else 1.0
	var cascade_a := 0.22 if painted else 0.30
	var ends: Array = []
	if ribbon.west_lip:
		ends.append([true, ribbon.samples[0]])
	if ribbon.east_lip:
		ends.append([false, ribbon.samples[ribbon.samples.size() - 1]])
	for end in ends:
		var is_west: bool = end[0]
		var s: RibbonSample = end[1]
		var wall_x := s.pos.x
		var depth := ribbon.bottom - s.pos.y
		if depth <= 2.0:
			continue
		var into := 1.0 if is_west else -1.0  # the direction into the sub-span
		# Depth strata: EARTH_SHADOW bands hugging the wall face, each
		# step deeper and darker, reaching a hash-varied depth into the
		# wall — the visible geology of the cut.
		for j in range(PIT_STRATA):
			var y0 := s.pos.y + depth * float(j) / PIT_STRATA
			var reach := 7.0 + _hash(s.world_x + float(j) * 3.3) * 13.0
			var a := (0.16 + 0.30 * float(j + 1) / PIT_STRATA) * k_a
			draw_rect(
				Rect2(
					Vector2(wall_x + (0.0 if is_west else -reach), y0),
					Vector2(reach, depth / PIT_STRATA)
				),
				Color(EARTH_SHADOW, a)
			)
		# The saturated flank treatment: moss cascades at the flank
		# cadence straight down the fall line, outer SAGE_GREEN always,
		# the SAGE_DEEP core code-mode only — the same pair the steep
		# faces wear, unscaled.
		var y := s.pos.y + 6.0
		var k := 0
		while y < ribbon.bottom - 4.0:
			var cascade_len := 12.0 + _hash(s.world_x * 5.7 + float(k) * 2.1) * 30.0
			var cascade_w := 5.0 + _hash(s.world_x * 8.1 + float(k) * 4.7) * 4.0
			var anchor := Vector2(wall_x + into * 3.0, y)
			_cascade(
				anchor,
				PI * 0.5,
				Vector2(cascade_len * 0.5, cascade_w * 0.5),
				Vector2(0.45 / 0.5, 0.0),
				Color(Palette.SAGE_GREEN, cascade_a)
			)
			if not painted:
				_cascade(
					anchor,
					PI * 0.5,
					Vector2(cascade_len * 0.28, cascade_w * 0.25),
					Vector2(0.32 / 0.28, 0.0),  # the core at 0.32·len
					Color(Palette.SAGE_DEEP, 0.25)
				)
			y += CASCADE_SPACING
			k += 1
		# Worn flank stones embedded in the face, grounded by their
		# shadow crescents like the flank's own.
		y = s.pos.y + PIT_WALL_STONE_H + _hash(s.world_x * 1.9) * 10.0
		k = 0
		while y < ribbon.bottom - 6.0:
			var off := 3.0 + _hash(s.world_x * 1.9 + float(k) * 7.7) * 9.0
			_stone(
				Vector2(wall_x + into * off, y),
				2.0 + _hash(s.world_x * 4.4 + float(k) * 3.1) * 1.5,
				true
			)
			y += FLANK_STONE_SPACING
			k += 1


func _draw_slope_garnish(ribbon: SlopeRibbon, painted: bool) -> void:
	# The shared slope garnish (design §3.4–§3.6): tone thread, crest
	# light, moss cascades, then the chute read — sheen plus the
	# TUFT_YELLOW fall-line streaks. Alphas taper in painted mode: the
	# PNGs already carry most of the material.
	var samples: Array[RibbonSample] = ribbon.samples
	var k_a := 0.7 if painted else 1.0

	# Tone thread along the baseline — melts run joints; feathered to
	# nothing across FEATHER px before each foot (§3.4/§3.8).
	for i in range(samples.size() - 1):
		var s: RibbonSample = samples[i]
		var feet := minf(
			1.0, minf((s.pos.x - ribbon.west) / FEATHER, (ribbon.east - s.pos.x) / FEATHER)
		)
		if feet <= 0.0:
			continue
		var a := 0.28 * feet
		var next: RibbonSample = samples[i + 1]
		draw_line(
			s.pos - s.normal * 2.0, next.pos - next.normal * 2.0, Color(Palette.SAGE_DEEP, a), 6.0
		)
		draw_line(
			s.pos - s.normal * 3.0,
			next.pos - next.normal * 3.0,
			Color(Palette.SAGE_DEEP, a * 0.8),
			3.0
		)

	# Crest light — convex crowns past the 8–16° ramp, any steepness:
	# EMERALD_BRIGHT hugging the lip's top edge. Slope-gated, so no flat
	# platform ever gains a bright thread.
	for i in range(samples.size() - 1):
		var s: RibbonSample = samples[i]
		var w := (
			smoothstep(CREST_RAMP_START, CREST_RAMP_FULL, s.steep)
			* clampf(s.curv / CURV_CREST, 0.0, 1.0)
		)
		if w > 0.04:
			var o := _lip_wave(ribbon, s.world_x) + 1.5
			var next: RibbonSample = samples[i + 1]
			draw_line(
				s.pos + s.normal * o,
				next.pos + next.normal * o,
				Color(Palette.EMERALD_BRIGHT, 0.22 * w * k_a),
				5.0
			)

	# Moss cascades (§3.7): from the flank band the round patches stretch
	# into the fall line — outer SAGE_GREEN always, the SAGE_DEEP core
	# code-mode only (the painted tile already carries depth texture).
	for s in _arc_slots(ribbon, CASCADE_SPACING, 0.0, 0.13):
		if s.steep >= FLANK_START:
			var cascade_len := 14.0 + _hash(s.world_x * 5.7) * 34.0
			var cascade_w := 5.0 + _hash(s.world_x * 8.1) * 4.0
			var fall_angle := atan2(s.fall.y, s.fall.x)
			var anchor := s.pos - s.normal * 4.0
			_cascade(
				anchor,
				fall_angle,
				Vector2(cascade_len * 0.5, cascade_w * 0.5),
				Vector2(0.45 / 0.5, 0.0),
				Color(Palette.SAGE_GREEN, 0.22 if painted else 0.30)
			)
			if not painted:
				_cascade(
					anchor,
					fall_angle,
					Vector2(cascade_len * 0.28, cascade_w * 0.25),
					Vector2(0.32 / 0.28, 0.0),  # the core at 0.32·len
					Color(Palette.SAGE_DEEP, 0.25)
				)

	# The chute read (§3.6): an EMERALD_BRIGHT sheen hugging the lip along
	# the whole span, then the fall-line streaks — combed tufts ride in
	# _draw_slope_tufts.
	for i in range(samples.size() - 1):
		var s: RibbonSample = samples[i]
		if not s.chute:
			continue
		var off := -(_lip_eff(s) * 0.5 + 2.0)
		var next: RibbonSample = samples[i + 1]
		draw_line(
			s.pos + s.normal * off,
			next.pos + next.normal * off,
			Color(Palette.EMERALD_BRIGHT, 0.13),
			8.0
		)
	for s in _arc_slots(ribbon, STREAK_SPACING, 0.0, 0.27):
		if not s.chute:
			continue
		# The gentle teaching face makes a gentler promise (§3.6): streak
		# intensity ∝ slope, full at 24°, ×0.7 down at 14°.
		var teach := 1.0 - smoothstep(14.0, 24.0, s.steep)
		var streak_len := 18.0 + _hash(s.world_x * 3.3) * 18.0
		var a := 0.5 * k_a * (1.0 - 0.3 * teach)
		if _hash(s.world_x * 6.1) > 0.66:
			streak_len *= 1.6  # the hash-gated glint — strictly TUFT_YELLOW
			a += 0.1
		var base := s.pos - s.normal * (_lip_eff(s) + 2.0)
		draw_line(base, base + s.fall * streak_len, Color(Palette.TUFT_YELLOW, a), 2.5)


func _cascade(pos: Vector2, angle: float, size_2d: Vector2, center: Vector2, color: Color) -> void:
	# A soft rotated ellipse (a moss cascade) — a unit circle under a
	# scaled transform, tone layering with no outline.
	draw_set_transform(pos, angle, size_2d)
	draw_circle(center, 1.0, color)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _stone(pos: Vector2, r: float, crescent: bool) -> void:
	# A stone speck — plain today on flat ground; flanks ground it with a
	# tone-layered shadow crescent under its lower edge (design §3.7).
	if crescent:
		draw_arc(
			Vector2(pos.x, pos.y + 0.6),
			r + 0.4,
			PI * 0.15,
			PI * 0.85,
			8,
			Color(Palette.FERN_DEEP, 0.35),
			1.2
		)
	draw_circle(pos, r, Palette.STONE_GREY)


func _draw_slope_tufts(ribbon: SlopeRibbon) -> void:
	# Blades along the slope normal, tips bending toward the fall line by
	# a gravity fraction (design §3.5) — at 0° this is exactly today's
	# flat tuft code. Chute faces comb flat down the fall line, ×0.6
	# height at the 8 px rhythm.
	var i := 0
	var since := INF
	var a := 0.0
	while a <= ribbon.total:
		var s := _arc_point(ribbon, a)
		since += 2.0
		if since >= (CHUTE_TUFT_SPACING if s.chute else BLADE_SPACING):
			since = 0.0
			var ph := s.world_x * PHASE_X
			var tall := 3.0 + _hash(ph + float(i) * 1.618) * 4.0
			if s.curv > CURV_CREST:
				tall *= 1.5  # the crest skyline tufts mark where air begins
			elif s.curv < CURV_VALLEY:
				tall *= 1.3  # the sheltered valley tufts
			if s.steep >= FLANK_START:
				tall *= 0.75  # wind-stunted on the bare face
			var sway := sin(ph * 2.3 + float(i)) * 1.5
			var col := Palette.SAGE_DEEP
			if _hash(ph * 3.1 + float(i) * 2.7) > 0.62:
				col = Palette.TUFT_YELLOW
			var droop := tall * DROOP * minf(1.0, s.steep / DROOP_FULL)
			var dir := Vector2.ZERO
			if s.chute:
				tall *= 0.6
				dir = (s.normal * 0.35 + s.fall * 0.65).normalized()
			for blade in range(3):
				var dx := float(blade - 1) * 1.8
				# The base sits 2 px into the lip along -normal — today's
				# +2 offset generalized to the slope.
				var base := s.pos - s.normal * 2.0 + s.tangent * dx
				var tip := (
					base + s.normal * (tall - float(blade)) + s.tangent * sway + s.fall * droop
				)
				if s.chute:
					tip = base + dir * tall + s.tangent * (sway * 0.5)
				draw_line(base, tip, col, 1.4)
			i += 1
		a += 2.0


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))
