extends Node2D
## Swaying grass tufts along the ground band (visuals/01-gameplay.png):
## three-blade tufts every ~140px, each swaying on a phase derived from its
## x, so the wind reads as a wave rolling along the meadow. Round 6: a
## tuft whose base x falls inside a TerrainProfile gap is skipped — no
## grass grows over a pit mouth (the is_gap_at seam is flat-false with no
## profile node, so synthetic scenes plant everything).

@export var start_x := -100.0
@export var end_x := 3600.0
@export var tuft_spacing := 140.0

var _time := 0.0


func _process(delta: float) -> void:
	_time += delta
	queue_redraw()


func _draw() -> void:
	var count := int((end_x - start_x) / tuft_spacing)
	for i in range(count):
		var base_x := start_x + float(i) * tuft_spacing + sin(i * 7.3) * 24.0
		if TerrainProfile.is_gap_at(base_x + global_position.x):
			continue
		var phase := base_x * 0.013
		for blade in range(3):
			var sway := sin(_time * 1.6 + phase + blade * 0.7) * 2.4
			var bx := base_x + float(blade - 1) * 3.0
			var h := 9.0 + sin(i * 3.1 + blade * 2.3) * 4.0
			draw_line(Vector2(bx, 0.0), Vector2(bx + sway, -h), Palette.SAGE_GREEN, 1.6)
