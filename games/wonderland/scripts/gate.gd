extends StaticBody2D
## The vine gate (visuals/05-puzzle-strength.png): a woven lattice of living
## strands with leaf clusters at the crossings — no flat fill. Slides up and
## disables collision once the plinth is solved.

const FRAME := Rect2(-15.0, -50.0, 30.0, 100.0)
const STRANDS := 4
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/vine_gate.png"

var is_open := false
var _painted: Texture2D
var _paint_checked := false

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
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	var olive := Palette.CLOAK_OLIVE
	var olive_dark := Color(0.27, 0.36, 0.19)
	# Vertical strands, slightly wavy — the warp of the weave.
	for i in range(STRANDS):
		var x := -10.0 + float(i) * (20.0 / float(STRANDS - 1))
		var sway := sin(i * 2.1) * 1.5
		var col := olive if i % 2 == 0 else olive_dark
		draw_line(
			Vector2(x + sway, FRAME.position.y),
			Vector2(x - sway, FRAME.position.y + FRAME.size.y),
			col,
			3.0
		)
	# Horizontal crossings — the weft, woven over and under.
	for j in range(7):
		var y := FRAME.position.y + 8.0 + float(j) * 14.0
		var bulge := sin(j * 1.7) * 1.5
		draw_line(
			Vector2(FRAME.position.x + 1.0, y + bulge),
			Vector2(FRAME.position.x + FRAME.size.x - 1.0, y - bulge),
			olive_dark if j % 2 == 0 else olive,
			2.0
		)
	# Leaf clusters at the crossings, sage size cascade.
	for j in range(7):
		var y := FRAME.position.y + 8.0 + float(j) * 14.0
		for i in range(STRANDS):
			if absf(sin(i * 3.3 + j * 2.7)) < 0.55:
				continue
			var x := -10.0 + float(i) * (20.0 / float(STRANDS - 1))
			var leaf := Palette.SAGE_GREEN if (i + j) % 2 == 0 else Color(0.36, 0.50, 0.34)
			draw_circle(Vector2(x, y), 2.6, leaf)
			draw_circle(Vector2(x + 2.0, y - 1.5), 1.8, leaf)
	# A couple of golden blossoms — the gate's living touch.
	draw_circle(Vector2(-6.0, -34.0), 2.2, Palette.BERET_YELLOW)
	draw_circle(Vector2(7.0, 6.0), 1.8, Palette.BERET_YELLOW)
	# The frame's wooden rails, top and bottom.
	draw_rect(Rect2(-15.0, -52.0, 30.0, 4.0), Palette.BOOT_BROWN)
	draw_rect(Rect2(-15.0, 48.0, 30.0, 4.0), Palette.BOOT_BROWN)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
