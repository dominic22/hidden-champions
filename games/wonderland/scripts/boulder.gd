extends RigidBody2D
## The mossy Seed Sphere of the Garden Gatekeeper puzzle
## (visuals/05-puzzle-strength.png). Golden aura while Strength is active.

var _aura_on := false


func _process(_delta: float) -> void:
	var strong := GameState.active_wonder == &"strength"
	if strong != _aura_on:
		_aura_on = strong
		queue_redraw()


func _draw() -> void:
	if _aura_on:
		draw_circle(Vector2.ZERO, 21.0, Color(0.95, 0.85, 0.35, 0.3))
	draw_circle(Vector2.ZERO, 16.0, Color(0.55, 0.5, 0.45, 1.0))
	draw_circle(Vector2(-5.0, -6.0), 4.0, Palette.SAGE_GREEN)
	draw_circle(Vector2(6.0, 2.0), 3.4, Palette.SAGE_GREEN)
	draw_circle(Vector2(-2.0, 8.0), 2.8, Palette.SAGE_GREEN)
