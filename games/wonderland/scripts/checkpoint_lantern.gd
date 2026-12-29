extends Area2D
## A wayshrine checkpoint lantern (round 3): an unlit post lantern that
## blooms warm on touch. Every touch refills hearts; the first touch also
## lights the lantern and tells the level to move its respawn point here.
## The warm flicker follows the torch stand's pattern.

signal touched(respawn: Vector2)

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/checkpoint_lantern.png"

var is_lit := false

var _time := 0.0
var _painted: Texture2D
var _paint_checked := false

@onready var _respawn: Marker2D = $Respawn


func _ready() -> void:
	add_to_group("checkpoint")
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node2D) -> void:
	if not body.is_in_group("player"):
		return
	# Every touch refills hearts — lanterns are kind.
	GameState.restore_hearts()
	if is_lit:
		return
	is_lit = true
	Audio.play_checkpoint()
	touched.emit(_respawn.global_position)
	queue_redraw()


func _process(delta: float) -> void:
	_time += delta
	if is_lit:
		queue_redraw()  # warm glow flicker


func _draw() -> void:
	if _paint() != null:
		# Housing center sits on the origin so the live flame stays in the lamp.
		draw_texture(_painted, Vector2(-24.0, -42.0))
	else:
		# Post from the lantern head down to the ground (30 px below).
		draw_line(Vector2(0.0, 2.0), Vector2(0.0, 30.0), Palette.BOOT_BROWN, 4.0)
		draw_circle(Vector2(0.0, 30.0), 5.0, Palette.BOOT_BROWN)
		draw_circle(Vector2(-2.0, 28.0), 1.6, Palette.SAGE_GREEN)
		draw_circle(Vector2(2.5, 29.5), 1.2, Palette.SAGE_GREEN)
		# Hanging lantern head at the origin.
		draw_circle(Vector2.ZERO, 9.0, Palette.BOOT_BROWN)
		draw_circle(Vector2.ZERO, 6.5, Palette.BOOT_BROWN.darkened(0.55))
	if is_lit:
		var glow := 13.0 + sin(_time * 3.0) * 1.2
		draw_circle(Vector2.ZERO, glow, Color(Palette.FLAME_GOLD, 0.22))
		var flame := 4.5 + sin(_time * 18.0) * 0.7
		draw_circle(Vector2.ZERO, flame, Palette.FLAME_GOLD)
		draw_circle(Vector2(0.0, 1.5), 2.2, Palette.EMBER_ORANGE)
	else:
		draw_circle(Vector2(0.0, 1.5), 2.0, Palette.BOOT_BROWN.darkened(0.6))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
