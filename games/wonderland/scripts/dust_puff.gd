extends Node2D
## A landing dust puff: soft cream circles bursting outward along the ground
## and fading. Self-frees when done.

const LIFE := 0.4

var _time := 0.0


func _ready() -> void:
	rotation = randf() * TAU


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()
	if _time >= LIFE:
		queue_free()


func _draw() -> void:
	var t := _time / LIFE
	var fade := 1.0 - t
	for i in range(5):
		var angle := TAU * i / 5.0
		var dist := 4.0 + t * 14.0
		# Squashed vertically so the puff hugs the ground.
		var pos := Vector2(cos(angle), sin(angle) * 0.45) * dist
		var radius := (2.5 + t * 3.0) * (1.0 - t * 0.5)
		draw_circle(pos, radius, Color(Palette.TUNIC_CREAM, 0.55 * fade))
