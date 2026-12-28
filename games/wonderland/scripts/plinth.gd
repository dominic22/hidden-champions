extends Area2D
## The rune plinth: solves when the boulder comes to rest on it.

signal solved

var _solved := false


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
	draw_circle(Vector2.ZERO, 13.0, Color(0.62, 0.6, 0.56, 1.0))
	draw_circle(Vector2.ZERO, 9.0, Color(0.55, 0.53, 0.5, 1.0))
	if _solved:
		draw_circle(Vector2.ZERO, 5.0, Palette.BERET_YELLOW)
	else:
		draw_arc(Vector2.ZERO, 5.0, 0.0, TAU, 24, Color(0.4, 0.38, 0.35, 1.0), 1.0)
