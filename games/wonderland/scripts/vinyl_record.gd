extends Area2D
## A spinning vinyl record collectible (visuals/09-night-lofi.png): grooved
## warm-black disc, gold label with a cream ring, a painted shine that stays
## fixed in the world while the record spins — the classic specular highlight.
## Lofi music is the treasure of this world.

const SPARKLE_BURST := preload("res://scripts/pickup_sparkle.gd")
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/vinyl.png"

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
	rotation = _time * 1.5
	queue_redraw()


func _draw() -> void:
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		_draw_shine()
		return
	# Warm-black disc body — the night-lofi tone.
	draw_circle(Vector2.ZERO, 9.0, Color(0.15, 0.13, 0.11, 1.0))
	# Grooves: concentric rings at reading depth, cream at low alpha.
	for r in [4.4, 5.4, 6.3, 7.2, 8.1]:
		draw_arc(Vector2.ZERO, r, 0.0, TAU, 28, Color(0.96, 0.94, 0.89, 0.13), 0.7)
	# The label: gold with a cream ring and a spindle hole.
	draw_circle(Vector2.ZERO, 3.2, Palette.BERET_YELLOW)
	draw_arc(Vector2.ZERO, 3.2, 0.0, TAU, 20, Palette.TUNIC_CREAM, 0.8)
	draw_circle(Vector2.ZERO, 0.8, Color(0.12, 0.11, 0.10))
	# A print mark on the label — the detail that reads the spin.
	draw_circle(Vector2(2.0, 0.0), 0.5, Color(0.80, 0.60, 0.0))
	_draw_shine()


func _draw_shine() -> void:
	# The painted shine: drawn at the world-fixed angle by compensating for
	# this node's rotation, so it gleams from the top-left while the disc
	# spins under it.
	var shine_angle := deg_to_rad(225.0) - rotation
	var shine := Vector2(cos(shine_angle), sin(shine_angle)) * 7.2
	draw_arc(
		Vector2.ZERO, 7.2, shine_angle - 0.5, shine_angle + 0.5, 6, Color(1.0, 1.0, 0.95, 0.5), 1.6
	)
	draw_circle(shine, 0.8, Color(1.0, 1.0, 0.95, 0.35))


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
