extends Area2D
## A sketchbook-page collectible: a cream sheet with a folded corner and a
## small garden sketch. Lumi gathers these as she wanders. The page bobs
## and sways; it does not spin.

const SPARKLE_BURST := preload("res://scripts/pickup_sparkle.gd")
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/sketch_page.png"

var _time := 0.0
var _base_y := 0.0
var _painted: Texture2D
var _paint_checked := false


func _ready() -> void:
	_base_y = position.y
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_time += delta
	position.y = _base_y + sin(_time * 2.0) * 4.0
	rotation = sin(_time * 1.4) * 0.18
	queue_redraw()


func _draw() -> void:
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	_draw_page()


func _draw_page() -> void:
	# Cream sheet, warm edge, folded corner, and a pencil flower.
	var sheet := PackedVector2Array(
		[
			Vector2(-7.0, -9.0),
			Vector2(7.0, -9.0),
			Vector2(7.0, 5.0),
			Vector2(3.0, 9.0),
			Vector2(-7.0, 9.0),
		]
	)
	draw_colored_polygon(sheet, Palette.TUNIC_CREAM)
	var fold := PackedVector2Array([Vector2(7.0, 5.0), Vector2(3.0, 9.0), Vector2(7.0, 9.0)])
	draw_colored_polygon(fold, Color(0.86, 0.78, 0.62))
	draw_line(Vector2(-4.5, -5.5), Vector2(4.5, -5.5), Color(Palette.BOOT_BROWN, 0.35), 0.7)
	draw_line(Vector2(-4.5, -3.2), Vector2(2.5, -3.2), Color(Palette.BOOT_BROWN, 0.28), 0.7)
	draw_circle(Vector2(-0.4, 2.2), 2.3, Color(Palette.BERET_YELLOW, 0.9))
	draw_circle(Vector2(-0.4, 2.2), 0.8, Palette.BOOT_BROWN)
	draw_circle(Vector2(-2.6, 1.2), 1.3, Color(Palette.SAGE_GREEN, 0.85))
	draw_circle(Vector2(1.8, 1.4), 1.2, Color(Palette.SAGE_GREEN, 0.8))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		GameState.collect_record()
		Audio.play_pickup()
		var burst: Node2D = SPARKLE_BURST.new()
		get_parent().add_child(burst)
		burst.global_position = global_position
		queue_free()
