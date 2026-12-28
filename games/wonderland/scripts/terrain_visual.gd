extends Node2D
## Painterly terrain (visuals/01-gameplay.png's ground band): an organic
## undulating grass lip with tufts hanging over the edge, an earth body with
## moss patches, stone specks and depth shading — no flat rects. All detail
## is phase-locked to the platform's world position, so every instance looks
## hand-placed while staying deterministic (and stable in headless runs).

const LIP := 6.0  # grass band thickness
const BLADE_SPACING := 14.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const GRASS_PATH := "res://assets/terrain/grass_strip.png"
const EARTH_PATH := "res://assets/terrain/earth_tile.png"
const GRASS_OVERHANG := 12.0
const SEAM_OVERLAP := 14.0

@export var size := Vector2(200.0, 40.0)

var _grass: Texture2D
var _earth: Texture2D
var _paint_checked := false


func _ready() -> void:
	texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED


func _draw() -> void:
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
	if not _paint_checked:
		_paint_checked = true
		_grass = PAINTED.load_texture(GRASS_PATH)
		_earth = PAINTED.load_texture(EARTH_PATH)
	if _grass == null or _earth == null:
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


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))
