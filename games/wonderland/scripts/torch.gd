extends Area2D
## A torch stand of the Bloomstone Path and the Lantern Hollow
## (visuals/06-puzzle-embers.png): a mossy stone pedestal with a lantern
## cup. One fireball lights it and it stays lit — idempotent like the
## thorn gate. The flame is the origin, so the collision circle (r 14)
## centers where fireballs fly. Chained stands (order_index > 0) draw
## their gold order pips and can be snuffed by the hollow when a flame
## catches out of order; unchained stands stay bare.

signal lit

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/torch.png"
const CUP_ANCHOR := Vector2(24.0, 50.0)

@export var order_index := 0

var is_lit := false

var _time := 0.0
var _painted: Texture2D
var _paint_checked := false


func light() -> void:
	if is_lit:
		return
	is_lit = true
	lit.emit()
	Audio.play_flame()
	queue_redraw()


func snuff() -> void:
	# The hollow's order-chain gutter — the cue reuses the flame crackle
	# (the round-2 cue-reuse precedent).
	if not is_lit:
		return
	is_lit = false
	queue_redraw()
	Audio.play_flame()


func _process(delta: float) -> void:
	_time += delta
	if is_lit:
		queue_redraw()  # flame flicker wobble


func _draw() -> void:
	if _paint() != null:
		# Cup mouth sits on the node origin so the live flame stays in the cup.
		draw_texture(_painted, -CUP_ANCHOR)
	else:
		# Stone stand from the cup down to the ground contact (30 px below).
		draw_line(Vector2(0.0, 4.0), Vector2(0.0, 24.0), Palette.BOOT_BROWN, 5.0)
		draw_circle(Vector2(0.0, 24.0), 6.0, Palette.BOOT_BROWN)
		draw_circle(Vector2(-2.5, 22.0), 2.0, Palette.SAGE_GREEN)
		draw_circle(Vector2(2.5, 23.5), 1.5, Palette.SAGE_GREEN)
		# The lantern cup around the flame (the flame is the origin).
		draw_circle(Vector2(0.0, 3.0), 5.0, Palette.BOOT_BROWN)
		draw_circle(Vector2(0.0, 4.0), 3.5, Palette.BOOT_BROWN.darkened(0.55))
	# The chain order, gold pips on the pedestal — the readable order cue
	# (unchained stands, order_index 0, stay bare).
	for i in range(order_index):
		var pip_x := (float(i) - float(order_index - 1) / 2.0) * 5.0
		draw_circle(Vector2(pip_x, 17.0), 1.5, Palette.FLAME_GOLD)
	if is_lit:
		draw_circle(Vector2.ZERO, 11.0, Color(Palette.EMBER_ORANGE, 0.35))
		var flame := 4.5 + sin(_time * 18.0) * 0.8
		draw_circle(Vector2.ZERO, flame, Palette.FLAME_GOLD)
		draw_circle(Vector2(0.0, 1.5), 2.0, Palette.EMBER_ORANGE)
	else:
		draw_circle(Vector2(0.0, 1.5), 2.0, Palette.BOOT_BROWN.darkened(0.6))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
