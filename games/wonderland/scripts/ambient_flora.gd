extends Node2D
## Ambient forest floor flora (visuals/01-gameplay.png): mushroom caps,
## stone clusters and bush clumps along the walk, roughly every 90px —
## offset from the grass tufts' 140px rhythm so the floor never reads
## striped. Size cascades and position-locked phases; no collision —
## ground dressing drawn behind the gameplay. Round 6: a clump whose
## base x falls inside a TerrainProfile gap is skipped — no flora sits
## over a pit mouth (is_gap_at is flat-false with no profile node, so
## synthetic scenes plant everything).

@export var start_x := -100.0
@export var end_x := 6000.0
@export var clump_spacing := 90.0

var _time := 0.0


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	var count := int((end_x - start_x) / clump_spacing)
	for i in range(count):
		var base_x := start_x + float(i) * clump_spacing + sin(i * 5.3) * 28.0
		if TerrainProfile.is_gap_at(base_x + global_position.x):
			continue
		var phase := base_x * 0.037
		var kind := int(_hash(phase * 2.7) * 3.0)
		if kind == 0:
			_draw_mushrooms(base_x, phase)
		elif kind == 1:
			_draw_stones(base_x, phase)
		else:
			_draw_bush(base_x, phase)


func _draw_mushrooms(base_x: float, phase: float) -> void:
	# A cream-stemmed, blush-capped cluster with golden specks — the
	# size cascade tips from one big cap to two small ones.
	var bigness := 1.0 - _hash(phase * 1.9) * 0.35
	for m in range(3):
		var r := (5.5 - float(m) * 1.6) * bigness
		var mx := base_x + float(m) * 7.0 * bigness - 4.0
		var stem_h := r * 2.2
		draw_line(Vector2(mx, 0.0), Vector2(mx, -stem_h), Palette.TUNIC_CREAM, 2.4)
		draw_circle(Vector2(mx, -stem_h - r * 0.3), r, Palette.BLUSH_PINK)
		draw_circle(Vector2(mx - r * 0.3, -stem_h - r * 0.55), r * 0.35, Palette.BERET_YELLOW)


func _draw_stones(base_x: float, phase: float) -> void:
	# A grey stone cluster — rounded rocks with a light crown and an ink
	# speck, half-sunk into the ground line.
	var stones := 2 + int(_hash(phase * 3.3) * 2.0)
	for s in range(stones):
		var r := 4.5 - float(s) * 1.3 + _hash(phase + s * 7.1) * 1.5
		var sx := base_x + float(s) * 9.0 + sin(phase + s * 4.3) * 3.0
		var sy := -r * 0.55
		draw_circle(Vector2(sx, sy), r, Palette.STONE_GREY)
		draw_circle(
			Vector2(sx - r * 0.25, sy - r * 0.3), r * 0.45, Color(Palette.TUNIC_CREAM, 0.45)
		)
		draw_circle(Vector2(sx + r * 0.3, sy + r * 0.25), 0.8, Palette.STONE_GREY.darkened(0.45))


func _draw_bush(base_x: float, phase: float) -> void:
	# A sage bush clump — overlapping blobs with blade tips and the odd
	# golden sprig, the grass band's palette continued at ground level.
	var w := 1.0 - _hash(phase * 1.1) * 0.3
	for b in range(4):
		var r := (7.0 - float(b) * 1.1) * w
		var bx := base_x + (float(b) - 1.5) * 5.5 * w + sin(phase + b * 2.9) * 2.0
		var by := -r * 0.62 - float(b % 2) * 1.5
		var col := Palette.SAGE_GREEN if b % 2 == 0 else Palette.TUFT_YELLOW
		draw_circle(Vector2(bx, by), r, col)
	for t in range(3):
		var tx := base_x - 6.0 * w + float(t) * 6.0 * w
		var tall := 6.0 + _hash(phase + t * 5.9) * 5.0
		var sway := sin(_time * 1.6 + phase + t * 0.7) * 1.8
		var col := Palette.SAGE_DEEP
		if _hash(phase * 3.1 + t * 2.7) > 0.62:
			col = Palette.TUFT_YELLOW
		draw_line(Vector2(tx, -2.0), Vector2(tx + sway, -tall), col, 1.4)


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))
