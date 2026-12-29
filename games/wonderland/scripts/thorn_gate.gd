extends StaticBody2D
## The thorn-vine gate of the Bloomstone Path (visuals/06-puzzle-embers.png):
## a bramble wall that blocks the way until a fireball burns it away — the
## vines char and fade, then the path is clear. Mirrors scripts/gate.gd's
## collision-disable pattern (overlap-safe via set_deferred).

signal burned

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/thorn_gate.png"

var is_burned := false
var _painted: Texture2D
var _paint_checked := false

@onready var _collision: CollisionShape2D = $CollisionShape2D


func burn() -> void:
	if is_burned:
		return
	is_burned = true
	burned.emit()
	_collision.set_deferred(&"disabled", true)
	Audio.play_flame()
	var tw := create_tween()
	tw.tween_property(self, "modulate:a", 0.0, 0.4)
	tw.tween_callback(func() -> void: visible = false)


func _draw() -> void:
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	# Three twisted vine strands, sinuous like overgrown brambles.
	for strand in range(3):
		var x0 := -12.0 + strand * 12.0
		var points := PackedVector2Array()
		for i in range(9):
			var t := float(i) / 8.0
			var y := -50.0 + t * 100.0
			points.append(Vector2(x0 + sin(t * TAU + strand * 2.1) * 4.0, y))
		draw_polyline(points, Palette.BOOT_BROWN, 4.0)
	# Dark thorn spikes along both sides — deep fern, not ink.
	for i in range(7):
		var y := -45.0 + float(i) / 6.0 * 90.0
		draw_line(Vector2(-15.0, y), Vector2(-9.0, y - 4.0), Palette.FERN_DEEP, 2.0)
		draw_line(Vector2(15.0, y), Vector2(9.0, y - 4.0), Palette.FERN_DEEP, 2.0)
	# Sparse ember dots hint that this bramble burns.
	for i in range(4):
		var angle := TAU * i / 4.0 + 0.6
		var dot := Vector2(cos(angle) * 9.0, -30.0 + i * 20.0)
		draw_circle(dot, 1.2, Color(Palette.EMBER_ORANGE, 0.5))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
