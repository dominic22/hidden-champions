extends StaticBody2D
## The vine gate: slides up and disables collision once the plinth is solved.

var is_open := false

@onready var _collision: CollisionShape2D = $CollisionShape2D


func open() -> void:
	if is_open:
		return
	is_open = true
	Audio.play_creak()
	_collision.set_deferred(&"disabled", true)
	var tw := create_tween()
	tw.tween_property(self, "position:y", position.y - 90.0, 0.8)


func _draw() -> void:
	draw_rect(Rect2(-15.0, -50.0, 30.0, 100.0), Palette.CLOAK_OLIVE)
	draw_circle(Vector2(-6.0, -30.0), 3.0, Palette.SAGE_GREEN)
	draw_circle(Vector2(5.0, -10.0), 3.0, Palette.SAGE_GREEN)
	draw_circle(Vector2(-4.0, 15.0), 3.0, Palette.SAGE_GREEN)
	draw_circle(Vector2(0.0, -42.0), 2.5, Palette.BERET_YELLOW)
