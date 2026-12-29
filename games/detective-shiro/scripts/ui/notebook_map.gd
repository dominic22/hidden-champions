extends Node2D
## NotebookMap — the right page's doodled projection of the real world
## (design/ui/design.md §5): the town drawn as a kid's pencil map. The live
## Shiro pin and the landmark doodles share one transform (`project`), so
## the pin is honest. Everything projects from world coordinates; the
## case tacks read GameState live. The open notebook always renders both
## leaves, so this draws whenever the spread is shown — `content_alpha`
## carries only the page-turn's cosmetic fade.
##
## Headless note: `_draw()` does not run under the dummy driver, so
## `project()` is public — the suite pins the projection math directly.

const GameStateScript := preload("res://scripts/game_state.gd")

# §5 geometry — grep-pinned verbatim.
const MAP_SRC_RECT := Rect2(-900, -660, 2400, 1460)
const MAP_DST_RECT := Rect2(708, 190, 428, 260)
const MAP_RECT := Rect2(700, 124, 444, 440)
const MAP_SCALE := 0.1783
const FRAME_RADIUS := 14.0
const ISLAND_RADIUS := 46.0
## The world lane polyline (the slice's TownGround contract, §4.1).
const LANE: Array[Vector2] = [
	Vector2(-870, -14),
	Vector2(-520, 4),
	Vector2(-180, 22),
	Vector2(160, -4),
	Vector2(500, 16),
	Vector2(810, 62)
]
## Case-location pins in WORLD coordinates — CaseRecord carries no location
## data, so the design dict is the source (§5); unmapped cases draw no pin.
const CASE_PINS := {&"missing-ground": Vector2(700, 540)}
const REDUCED_MOTION := false

## The notebook pushes these every frame it is shown (no cached copies —
## the render contract re-reads live state, §4.4).
var content_alpha := 1.0
var player_world := Vector2.ZERO
var player_known := false
var _time := 0.0


func _process(delta: float) -> void:
	if visible:
		_time += delta


## map = DST.pos + (world − SRC.pos) × 0.1783 (§5).
func project(world: Vector2) -> Vector2:
	return MAP_DST_RECT.position + (world - MAP_SRC_RECT.position) * MAP_SCALE


func _draw() -> void:
	var font := ThemeDB.fallback_font
	var sepia := Color(Palette.SEPIA, content_alpha)
	_title(font)
	_frame()
	_island()
	_cliff_band(sepia)
	_lane()
	_plaza()
	_falls()
	_landmarks(sepia)
	_clouds()
	_labels(font)
	_case_pins(font)
	_player_pin()
	_sticky_note()
	_footer(font)


func _title(font: Font) -> void:
	draw_string(
		font,
		Vector2(696, 96),
		"Our Town",
		HORIZONTAL_ALIGNMENT_LEFT,
		-1,
		28,
		Color(Doodle.label_blue(), content_alpha)
	)
	Doodle.wavy_line(
		self, Vector2(696, 106), Vector2(830, 106), Color(Palette.SKY_BLUE, content_alpha), 3.0
	)


func _frame() -> void:
	# The map's pencil frame (§5): 2 px sepia wobbly rounded border.
	var path := Doodle.wobbly_rounded_rect(
		MAP_RECT, FRAME_RADIUS, 1.5, 90.0, Doodle.hash01(7.0, 3.0) * TAU
	)
	draw_polyline(
		path + PackedVector2Array([path[0]]), Color(Palette.SEPIA, 0.9 * content_alpha), 2.0, true
	)


func _island() -> void:
	# The projected world island body (x −870..1450, y −660..730), grass
	# fill + 3 px ink wobbly outline (§5).
	var pos := project(Vector2(-870, -660))
	var size := Vector2(2320, 1390) * MAP_SCALE
	var path := Doodle.wobbly_rounded_rect(
		Rect2(pos, size), ISLAND_RADIUS, 3.0, 90.0, Doodle.hash01(2.0, 9.0) * TAU
	)
	draw_colored_polygon(path, Color(Palette.GRASS, content_alpha))
	draw_polyline(
		path + PackedVector2Array([path[0]]), Color(Palette.INK, content_alpha), 3.0, true
	)


func _cliff_band(sepia: Color) -> void:
	# Cliff band along the projected south rim (world y 560..660) with rail
	# ticks every ~110 world-px (§5).
	var pos := project(Vector2(-870, 560))
	var size := Vector2(2320, 100) * MAP_SCALE
	draw_rect(Rect2(pos + Vector2(4, 0), size - Vector2(8, 0)), Color(Palette.CLIFF, content_alpha))
	var tick := Color(Palette.SEPIA, 0.8 * content_alpha)
	var x := -860.0
	while x < 1450.0:
		draw_line(project(Vector2(x, 566)), project(Vector2(x, 552)), tick, 1.5)
		x += 110.0


func _lane() -> void:
	# The world lane polyline projected, paving stroke width 280 × 0.1783.
	var pts := PackedVector2Array()
	for i in LANE.size():
		pts.append(project(LANE[i]))
	draw_polyline(pts, Color(Palette.PAVING, content_alpha), 50.0)
	draw_circle(pts[0], 25.0, Color(Palette.PAVING, content_alpha))
	draw_circle(pts[pts.size() - 1], 25.0, Color(Palette.PAVING, content_alpha))


func _plaza() -> void:
	var pos := project(Vector2(810, 30))
	var size := Vector2(540, 520) * MAP_SCALE
	Doodle.crisp_rounded_rect(
		self,
		Rect2(pos, size),
		18.0,
		Color(Palette.PLAZA_STONE, content_alpha),
		Color(0, 0, 0, 0),
		0.0
	)


func _falls() -> void:
	# Two water squiggles spilling off the rim down to map y 448 + the
	# splash ellipse at 452 (the locked design §5 text).
	var water := Color(Palette.WATER, content_alpha)
	for o2: float in [-3.0, 3.0]:
		var pts := PackedVector2Array()
		for k in 6:
			var yy := 408.0 + k * 8.0
			var xx := 1036.0 + o2 + (sin(k * 1.9 + o2) * 3.0 if k > 0 else 0.0)
			pts.append(Vector2(xx, yy))
		draw_polyline(pts, water, 2.5, true)
	draw_set_transform(Vector2(1036, 452), 0.0, Vector2(1.0, 3.5 / 9.0))
	draw_circle(Vector2.ZERO, 9.0, Color(Palette.WATER, 0.8 * content_alpha))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _landmarks(sepia: Color) -> void:
	# Sepia pencil doodles at projected world positions (§5).
	Doodle.house(self, project(Vector2(-520, -80)), 18.0, 14.0, sepia)
	draw_line(project(Vector2(-504, -94)), project(Vector2(-504, -78)), sepia, 1.8)
	for x in [-180.0, 160.0, 520.0]:
		_shop(project(Vector2(x, -84)), sepia)
	draw_arc(project(Vector2(1050, 250)), 7.0, 0.0, TAU, 24, sepia, 1.8, true)
	draw_circle(project(Vector2(1050, 250)), 1.8, sepia)
	var board := project(Vector2(841, 52))
	draw_rect(Rect2(board, Vector2(9, 9)), sepia, false, 1.8)
	draw_line(project(Vector2(845.5, 61)), project(Vector2(845.5, 70)), sepia, 1.8)
	for x in [930.0, 1170.0]:
		draw_circle(project(Vector2(x, 430)), 2.6, sepia)
	Doodle.house(self, project(Vector2(-350, 392)), 14.0, 10.0, sepia)
	Doodle.house(self, project(Vector2(290, 392)), 14.0, 10.0, sepia)
	_bridge_arc(
		project(Vector2(650, 646)), project(Vector2(700, 620)), project(Vector2(750, 646)), sepia
	)


func _shop(center: Vector2, sepia: Color) -> void:
	# Rect + awning zigzags (mockup `shopDoodle`).
	draw_rect(Rect2(center + Vector2(-7, -11), Vector2(14, 11)), sepia, false, 1.8)
	for k in 3:
		draw_line(
			center + Vector2(-6 + k * 5.0, -12), center + Vector2(-3.5 + k * 5.0, -16), sepia, 1.8
		)


func _bridge_arc(a: Vector2, ctrl: Vector2, b: Vector2, sepia: Color) -> void:
	var pts := PackedVector2Array()
	for k in 7:
		var t := float(k) / 6.0
		var q := a.lerp(ctrl, t).lerp(ctrl.lerp(b, t), t)
		pts.append(q)
	draw_polyline(pts, sepia, 1.8, true)


func _clouds() -> void:
	# Four floating puffs around the island, projected from world coords.
	Doodle.cloud(self, project(Vector2(-500, 860)), 20.0)
	Doodle.cloud(self, project(Vector2(1250, 820)), 18.0)
	Doodle.cloud(self, project(Vector2(-700, -760)), 16.0)
	Doodle.cloud(self, project(Vector2(1300, -760)), 14.0)


func _labels(font: Font) -> void:
	# 13 px LABEL_BLUE with a 1 px parchment halo at projected world anchors.
	var halo := Color(Palette.PARCHMENT, 0.9 * content_alpha)
	var blue := Color(Doodle.label_blue(), content_alpha)
	for row: Array in [
		["bakery", Vector2(-520, -135)],
		["shotengai", Vector2(170, -135)],
		["plaza", Vector2(1080, 650)],
		["south rim", Vector2(420, 700)],
	]:
		var text: String = row[0]
		var anchor: Vector2 = project(row[1])
		var w := font.get_string_size(text, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
		var pos := Vector2(anchor.x - w / 2.0, anchor.y)
		for off: Vector2 in [
			Vector2(-1, 0),
			Vector2(1, 0),
			Vector2(0, -1),
			Vector2(0, 1),
			Vector2(-1, -1),
			Vector2(1, 1),
			Vector2(-1, 1),
			Vector2(1, -1),
		]:
			draw_string(font, pos + off, text, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, halo)
		draw_string(font, pos, text, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, blue)


func _case_pins(font: Font) -> void:
	# A red tack + "case!" for every open case the dict knows a location
	# for; unmapped cases draw nothing (graceful for future cases, §5).
	for id in GameState.cases():
		if not CASE_PINS.has(id):
			continue
		var pos: Vector2 = project(CASE_PINS[id])
		Doodle.tack(self, pos.x, pos.y)
		var label_w := font.get_string_size("case!", HORIZONTAL_ALIGNMENT_LEFT, -1, 12).x
		draw_string(
			font,
			Vector2(pos.x - label_w / 2.0, pos.y - 7.5),
			"case!",
			HORIZONTAL_ALIGNMENT_LEFT,
			-1,
			12,
			Color(Palette.INK, content_alpha)
		)


func _player_pin() -> void:
	# The live Shiro pin: gold star + ink outline + white cap dot, bobbing
	# ±2.5 px @ 0.8 Hz (§9). Null-safe when the notebook has no player.
	if not player_known:
		return
	var bob := 0.0 if REDUCED_MOTION else sin(_time * TAU * 0.8) * 2.5
	var pos := project(player_world) + Vector2(0, bob)
	Doodle.star(
		self,
		pos.x,
		pos.y,
		7.0,
		Color(Palette.GOLD_STAR, content_alpha),
		Color(Palette.INK, content_alpha),
		1.5
	)
	draw_circle(pos + Vector2(0, -1.5), 2.2, Color(1, 1, 1, content_alpha))


func _sticky_note() -> void:
	# Rose sticky note pinning the map's bottom-right corner (§4.3): 88×60,
	# rot 4°, empty doodle squiggle inside.
	var xf := Transform2D(deg_to_rad(4.0), Vector2(1084, 606))
	var path := Doodle.wobbly_rounded_rect(Rect2(-44, -30, 88, 60), 6.0, 1.5, 90.0, 0.4)
	var world := PackedVector2Array()
	for p: Vector2 in path:
		world.append(xf * p)
	draw_colored_polygon(world, Color(Palette.TAPE_ROSE, 0.95 * content_alpha))
	draw_polyline(
		world + PackedVector2Array([world[0]]), Color(Palette.INK, 0.8 * content_alpha), 2.0, true
	)
	var squiggle := PackedVector2Array()
	var ctrl: Array[Vector2] = [Vector2(-24, 4), Vector2(-10, -8), Vector2(6, 14), Vector2(24, 0)]
	for k in 8:
		var t := float(k) / 7.0
		var ab: Vector2 = ctrl[0].lerp(ctrl[1], t)
		var bc: Vector2 = ctrl[1].lerp(ctrl[2], t)
		var cd: Vector2 = ctrl[2].lerp(ctrl[3], t)
		squiggle.append(ab.lerp(bc, t).lerp(bc.lerp(cd, t), t))
	var world_squiggle := PackedVector2Array()
	for p: Vector2 in squiggle:
		world_squiggle.append(xf * p)
	draw_polyline(world_squiggle, Color(Palette.SEPIA, 0.6 * content_alpha), 1.5, true)


func _footer(font: Font) -> void:
	# Spread-wide keycap hints, centered at (640, 700) — shown on both
	# pages (§4.3): [<] [>] turn the page  [N] close.
	var sepia := Color(Palette.SEPIA, 0.8 * content_alpha)
	var t1 := " turn the page  "
	var t2 := " close"
	var w1 := font.get_string_size(t1, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
	var w2 := font.get_string_size(t2, HORIZONTAL_ALIGNMENT_LEFT, -1, 13).x
	var gap := 6.0
	var total := 20.0 + gap + 20.0 + gap + w1 + 20.0 + gap + w2
	var x := 640.0 - total / 2.0
	Doodle.keycap(self, x, 684.0, 20.0, "<")
	x += 20.0 + gap
	Doodle.keycap(self, x, 684.0, 20.0, ">")
	x += 20.0 + gap
	draw_string(font, Vector2(x, 700), t1, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, sepia)
	x += w1
	Doodle.keycap(self, x, 684.0, 20.0, "N")
	x += 20.0 + gap
	draw_string(font, Vector2(x, 700), t2, HORIZONTAL_ALIGNMENT_LEFT, -1, 13, sepia)
