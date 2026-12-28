extends Node2D
## A record-pickup sparkle burst: golden sparks radiating out with a little
## upward joy, fading as they go. Self-frees when done.

const LIFE := 0.45

var _time := 0.0


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()
	if _time >= LIFE:
		queue_free()


func _draw() -> void:
	var t := _time / LIFE
	var fade := 1.0 - t
	for i in range(7):
		var angle := TAU * i / 7.0 + 0.4
		var dist := 3.0 + t * 16.0
		var pos := Vector2(cos(angle), sin(angle) * 0.7) * dist
		draw_circle(pos, 1.8 * (1.0 - t * 0.5), Color(Palette.BERET_YELLOW, fade))
	# A little gold glint at the heart, drifting up.
	draw_circle(Vector2(0.0, -t * 4.0), 2.0 * fade, Color(Palette.FLAME_GOLD, fade))
