extends Node2D
## Code-drawn placeholder Lumi, chibi proportions per visuals/02-hero.png:
## mustard beret with a leaf sprout, cream face, olive cloak with a wooden
## button, brown boots. Real painterly sprites replace this in a later pass.
## The player script drives this node's scale for facing flip + squash & stretch.


func _draw() -> void:
	# Boots (feet rest on y = 16, the capsule's bottom).
	draw_rect(Rect2(-7.0, 11.0, 5.0, 5.0), Palette.BOOT_BROWN)
	draw_rect(Rect2(2.0, 11.0, 5.0, 5.0), Palette.BOOT_BROWN)

	# Cloak: trapezoid from shoulders (y -4) to hem (y 12).
	draw_colored_polygon(
		PackedVector2Array([-6.0, -4.0, 6.0, -4.0, 9.0, 12.0, -9.0, 12.0]), Palette.CLOAK_OLIVE
	)
	# Wooden clover button.
	draw_circle(Vector2(0.0, 1.5), 1.6, Palette.BOOT_BROWN)

	# Face (chibi head: about a third of the body height).
	draw_circle(Vector2(0.0, -8.5), 5.5, Palette.TUNIC_CREAM)
	draw_circle(Vector2(-2.0, -8.0), 0.8, Palette.INK_DARK)
	draw_circle(Vector2(2.0, -8.0), 0.8, Palette.INK_DARK)
	draw_circle(Vector2(-3.6, -6.4), 0.9, Palette.BLUSH_PINK)
	draw_circle(Vector2(3.6, -6.4), 0.9, Palette.BLUSH_PINK)

	# Beret with a little leaf sprout on top.
	draw_circle(Vector2(0.0, -12.0), 5.8, Palette.BERET_YELLOW)
	draw_circle(Vector2(3.8, -12.8), 3.0, Palette.BERET_YELLOW)
	draw_circle(Vector2(1.4, -16.8), 1.0, Palette.SAGE_GREEN)
	draw_circle(Vector2(2.6, -17.8), 0.8, Palette.SAGE_GREEN)
