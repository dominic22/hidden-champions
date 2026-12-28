extends Area2D
## A spinning vinyl record collectible (visuals/09-night-lofi.png):
## lofi music is the treasure of this world.

const SPARKLE_BURST := preload("res://scripts/pickup_sparkle.gd")

var _time := 0.0
var _base_y := 0.0


func _ready() -> void:
	_base_y = position.y
	body_entered.connect(_on_body_entered)


func _process(delta: float) -> void:
	_time += delta
	position.y = _base_y + sin(_time * 2.0) * 4.0
	rotation = _time * 1.5


func _draw() -> void:
	draw_circle(Vector2.ZERO, 9.0, Palette.INK_DARK)
	draw_circle(Vector2.ZERO, 6.0, Color(0.16, 0.15, 0.14, 1.0))
	draw_circle(Vector2.ZERO, 2.8, Palette.BERET_YELLOW)
	draw_circle(Vector2(0.0, -8.0), 0.8, Color(1.0, 1.0, 1.0, 0.25))


func _on_body_entered(body: Node2D) -> void:
	if body.is_in_group("player"):
		GameState.collect_record()
		Audio.play_pickup()
		var burst: Node2D = SPARKLE_BURST.new()
		get_parent().add_child(burst)
		burst.global_position = global_position
		queue_free()
