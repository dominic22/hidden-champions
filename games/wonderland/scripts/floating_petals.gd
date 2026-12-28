extends Node2D
## Floating petals drifting down through the meadow air
## (visuals/01-gameplay.png): blush-pink dots that sway as they fall and
## wrap back to the top of the band. The band's center and half-width are
## exported so the level can stretch the drift east (round 2) — the
## defaults keep the original meadow band byte-for-byte.

@export var petal_count := 30
@export var band_top := 60.0
@export var band_height := 720.0
@export var band_center := 1700.0
@export var band_half_width := 1600.0

var _time := 0.0


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	for i in range(petal_count):
		var fall_speed := 16.0 + sin(i * 3.7) * 8.0
		var y := band_top + fmod(sin(i * 53.1) * 300.0 + _time * fall_speed, band_height)
		var x := sin(i * 17.9) * band_half_width + band_center + sin(_time * 0.9 + i) * 30.0
		draw_circle(Vector2(x, y), 1.6, Color(Palette.BLUSH_PINK, 0.75))
