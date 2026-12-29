extends Area2D
## The rune plinth: solves when the boulder comes to rest on it. Carved
## warm-grey stone (visuals/05-puzzle-strength.png) with a rune groove ring
## that fills with gold when solved.

signal solved

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/plinth.png"

var _solved := false
var _painted: Texture2D
var _paint_checked := false


func _physics_process(_delta: float) -> void:
	if _solved:
		return
	for body in get_overlapping_bodies():
		if body.is_in_group("boulder") and body.linear_velocity.length() < 30.0:
			_solved = true
			solved.emit()
			Audio.play_rune()
			queue_redraw()
			return


func _draw() -> void:
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		if _solved:
			draw_circle(Vector2(0.0, -1.5), 8.5, Color(1.0, 0.843, 0.0, 0.20))
			draw_arc(Vector2(0.0, -1.5), 7.0, 0.0, TAU, 24, Palette.FLAME_GOLD, 1.8)
		return
	# Stone body — warm grey sampled from the puzzle reference's stone.
	draw_circle(Vector2.ZERO, 13.0, Color(0.576, 0.561, 0.545, 1.0))  # 939E9E
	draw_circle(Vector2.ZERO, 13.0, Color(0.40, 0.39, 0.37, 0.35))
	# The lit top face, slightly smaller and offset up — a pedestal cap.
	draw_circle(Vector2(0.0, -1.5), 10.5, Color(0.66, 0.647, 0.62, 1.0))
	# Carved rune groove ring.
	draw_arc(Vector2(0.0, -1.5), 7.0, 0.0, TAU, 24, Color(0.35, 0.34, 0.32), 1.6)
	if _solved:
		# The groove fills with a soft golden glow.
		draw_circle(Vector2(0.0, -1.5), 8.5, Color(1.0, 0.843, 0.0, 0.20))
		draw_arc(Vector2(0.0, -1.5), 7.0, 0.0, TAU, 24, Palette.FLAME_GOLD, 1.8)
		draw_circle(Vector2(0.0, -1.5), 4.4, Palette.BERET_YELLOW)
		draw_circle(Vector2(0.0, -1.5), 2.0, Palette.FLAME_GOLD)
	else:
		# A dim, waiting rune circle.
		draw_circle(Vector2(0.0, -1.5), 4.4, Color(0.44, 0.43, 0.41))
		draw_arc(Vector2(0.0, -1.5), 4.4, 0.0, TAU, 20, Color(0.30, 0.29, 0.28), 1.0)
	# Faint stone speckle, position-locked.
	draw_circle(Vector2(-6.0, 5.0), 0.9, Color(0.72, 0.71, 0.68, 0.8))
	draw_circle(Vector2(7.0, 3.0), 0.7, Color(0.32, 0.31, 0.30, 0.8))
	draw_circle(Vector2(4.0, -7.0), 0.7, Color(0.72, 0.71, 0.68, 0.6))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
