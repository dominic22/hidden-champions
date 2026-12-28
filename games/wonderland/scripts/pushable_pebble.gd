extends RigidBody2D
## A pushable pebble (visuals/01-gameplay.png): a warm-grey river stone
## with a moss fleck — set dressing with the lightest interaction there
## is. The solver's automatic character push alone proves too weak to
## read, so a walked-into contact adds one small fixed impulse away from
## the walker — the stone scoots aside and settles; a light linear damp
## keeps each shove local, so it reads heavy, never a hockey puck.
## Nothing in the level depends on where it ends up: painted, never
## pinned, never a platform.

const SHOVE_IMPULSE := 60.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/pebble.png"

var _painted: Texture2D
var _paint_checked := false


func _ready() -> void:
	contact_monitor = true
	max_contacts_reported = 4
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node2D) -> void:
	# One small shove away from the walker per contact — deterministic,
	# no randomness. Only the player shoves; critters keep their beat.
	# The impulse must defer: contact callbacks run inside the physics
	# flush, where a direct impulse is silently dropped.
	if not body.is_in_group("player"):
		return
	var dir := signf(global_position.x - body.global_position.x)
	call_deferred("apply_central_impulse", Vector2(dir * SHOVE_IMPULSE, 0.0))


func _draw() -> void:
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	# A warm-grey river stone with a cream crown, a shade speck and the
	# moss fleck on its shoulder.
	draw_circle(Vector2.ZERO, 5.0, Color(0.52, 0.47, 0.41))
	draw_circle(Vector2(-1.5, -1.6), 2.2, Color(Palette.TUNIC_CREAM, 0.4))
	draw_circle(Vector2(2.0, 1.2), 0.6, Color(0.52, 0.47, 0.41).darkened(0.45))
	draw_circle(Vector2(1.8, -2.4), 1.1, Palette.SAGE_GREEN)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
