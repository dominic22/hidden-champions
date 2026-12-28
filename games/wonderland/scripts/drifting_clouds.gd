extends Node2D
## Soft clouds drifting east across the sky band (visuals/01-gameplay.png):
## the parallax layer's mirroring repeats a 2000px band; each cloud wraps
## within it as it drifts.

@export var band_width := 2000.0
@export var cloud_count := 8

var _time := 0.0


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	for i in range(cloud_count):
		var speed := 8.0 + sin(i * 2.7) * 4.0
		var x := fmod(sin(i * 91.7) * 500.0 + _time * speed, band_width)
		if x < 0.0:
			x += band_width
		var y := 130.0 + sin(i * 5.9) * 70.0
		var s := 0.8 + sin(i * 4.3) * 0.35
		# Three overlapping blobs make a puffy cumulus.
		draw_circle(Vector2(x, y), 22.0 * s, Color(Palette.TUNIC_CREAM, 0.75))
		draw_circle(Vector2(x - 20.0 * s, y + 6.0 * s), 15.0 * s, Color(Palette.TUNIC_CREAM, 0.75))
		draw_circle(Vector2(x + 19.0 * s, y + 7.0 * s), 13.0 * s, Color(Palette.TUNIC_CREAM, 0.75))
