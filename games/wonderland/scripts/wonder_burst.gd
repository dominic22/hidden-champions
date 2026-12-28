extends Node2D
## A wonder-pickup burst: petal sparks radiating from an expanding glow ring,
## tinted by the flower's kind. Self-frees when done.

const LIFE := 0.55

@export var burst_color := Palette.BERET_YELLOW

var _time := 0.0


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()
	if _time >= LIFE:
		queue_free()


func _draw() -> void:
	var t := _time / LIFE
	var fade := 1.0 - t
	# The glow ring expanding outward.
	draw_circle(Vector2.ZERO, 6.0 + t * 20.0, Color(burst_color, 0.35 * fade))
	draw_circle(Vector2.ZERO, 4.0 + t * 12.0, Color(Palette.FLAME_GOLD, 0.4 * fade))
	# Petal sparks flying out.
	for i in range(8):
		var angle := TAU * i / 8.0 + 0.3
		var dist := 8.0 + t * 26.0
		var pos := Vector2(cos(angle), sin(angle)) * dist
		draw_circle(pos, 2.2 * (1.0 - t * 0.6), Color(burst_color, fade))
