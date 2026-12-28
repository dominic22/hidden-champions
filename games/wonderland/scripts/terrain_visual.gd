extends Node2D
## Code-drawn terrain: earth body with a grass top strip, palette colors.

@export var size := Vector2(200.0, 40.0)


func _draw() -> void:
	draw_rect(Rect2(-size * 0.5, size), Palette.BOOT_BROWN)
	draw_rect(Rect2(-size * 0.5, Vector2(size.x, 7.0)), Palette.SAGE_GREEN)
