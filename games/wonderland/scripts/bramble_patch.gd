extends Area2D
## A bramble patch — round 3's ground hazard: a permanent, ground-hugging
## tangle of thorned brambles. Touching it costs a heart (i-frames make
## standing in it cost one heart per window, by design); the jump-over is
## always available. Not burnable — fireballs fly straight through (no
## `thorns` group membership) and the patch never fades or regrows.

const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/bramble_patch.png"

@export var patch_width := 60.0

var _painted: Texture2D
var _paint_checked := false

@onready var _shape: CollisionShape2D = $CollisionShape2D


func _ready() -> void:
	add_to_group(&"hazard")
	# Scene shapes are shared resources between instances — duplicate
	# before resizing so every patch owns its own width.
	var rect := (_shape.shape as RectangleShape2D).duplicate()
	rect.size = Vector2(patch_width, 20.0)
	_shape.shape = rect


func _physics_process(_delta: float) -> void:
	for body in get_overlapping_bodies():
		if body.is_in_group("player"):
			# The patch center is the damage source, so the knockback
			# always pushes away from the tangle.
			body.take_damage(global_position.x)


func _draw() -> void:
	var half := patch_width * 0.5
	if _paint() != null:
		var tile_h := float(_painted.get_height())
		draw_texture_rect(_painted, Rect2(-half, -tile_h * 0.5, patch_width, tile_h), true)
		var strands := int(patch_width / 12.0)
		for i in range(strands):
			if i % 2 != 0:
				continue
			var t := (i + 0.5) / float(strands)
			var x := -half + t * patch_width
			draw_circle(Vector2(x, -4.0), 1.2, Palette.EMBER_RED)
		return
	# A painterly tangle phase-locked to the node's x — the layout is
	# deterministic per placement and never animates.
	var base_x := global_position.x
	var strands := int(patch_width / 12.0)
	for i in range(strands):
		var t := (i + 0.5) / float(strands)
		var x := -half + t * patch_width + sin(base_x * 12.9898 + i * 78.233) * 2.0
		# Dark bramble arcs hugging the ground.
		draw_arc(Vector2(x, 4.0), 5.0, PI, TAU, 8, Palette.BOOT_BROWN, 2.0)
		draw_arc(Vector2(x, 6.0), 4.0, PI * 1.2, TAU - 0.4, 8, Palette.SAGE_DEEP, 2.0)
		# Thorn spikes poking up — deep fern, dark vegetation not ink.
		draw_line(Vector2(x - 2.0, -2.0), Vector2(x - 3.0, -9.0), Palette.FERN_DEEP, 1.5)
		draw_line(Vector2(x + 2.0, -1.0), Vector2(x + 4.0, -8.0), Palette.FERN_DEEP, 1.5)
		# Ember dots — the danger read.
		if i % 2 == 0:
			draw_circle(Vector2(x, -4.0), 1.2, Palette.EMBER_RED)
		# A few sage leaves caught in the tangle.
		if i % 3 == 0:
			draw_circle(Vector2(x + 3.0, 2.0), 2.0, Palette.SAGE_GREEN)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
