extends RigidBody2D
## The mossy Seed Sphere of the Garden Gatekeeper puzzle
## (visuals/05-puzzle-strength.png): warm earth-toned stone with a lit
## crescent, weathering cracks and mossy patches. Golden aura while
## Strength is active.

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/boulder.png"

var _aura_on := false
var _painted: Texture2D
var _paint_checked := false


func _process(_delta: float) -> void:
	var strong := GameState.active_wonder == &"strength"
	if strong != _aura_on:
		_aura_on = strong
		queue_redraw()


func _draw() -> void:
	if _aura_on:
		draw_circle(Vector2.ZERO, 22.0, Color(0.95, 0.85, 0.35, 0.16))
		draw_circle(Vector2.ZERO, 19.0, Color(0.95, 0.85, 0.35, 0.22))
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	# Stone body — warm earth tone sampled from the puzzle reference.
	draw_circle(Vector2.ZERO, 16.0, Color(0.62, 0.486, 0.329, 1.0))  # 9E7C54
	# Depth: a darker band along the lower edge of the sphere.
	draw_arc(
		Vector2.ZERO, 13.5, deg_to_rad(30.0), deg_to_rad(150.0), 16, Color(0.42, 0.31, 0.20), 4.0
	)
	# Light: a soft crescent hugging the upper-left, the painter's lit side.
	draw_arc(
		Vector2.ZERO,
		12.0,
		deg_to_rad(200.0),
		deg_to_rad(320.0),
		16,
		Color(0.80, 0.66, 0.43, 0.6),
		3.5
	)
	# Weathering cracks radiating from a dimple.
	draw_line(Vector2(-3.0, 1.0), Vector2(-9.0, -4.0), Color(0.42, 0.31, 0.20), 1.2)
	draw_line(Vector2(-3.0, 1.0), Vector2(2.0, 9.0), Color(0.42, 0.31, 0.20), 1.0)
	draw_line(Vector2(-3.0, 1.0), Vector2(-7.0, 8.0), Color(0.45, 0.34, 0.22), 0.8)
	# Mossy patches — a size cascade of the world greens hugging the top curve.
	draw_circle(Vector2(-5.0, -7.0), 4.6, Color(Palette.SAGE_GREEN, 0.95))
	draw_circle(Vector2(6.0, 2.0), 3.4, Palette.SAGE_DEEP)
	draw_circle(Vector2(-2.0, 9.0), 2.6, Color(Palette.SAGE_DEEP, 0.9))
	draw_circle(Vector2(8.0, -6.0), 2.0, Color(Palette.SAGE_GREEN, 0.8))
	draw_circle(Vector2(-9.0, 0.0), 1.6, Color(Palette.SAGE_DEEP, 0.75))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
