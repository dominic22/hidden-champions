extends Area2D
## A squash mushroom (visuals/01-gameplay.png): a plump golden-capped
## prop with one light interaction — walk into it and the cap squashes
## flat with a boing, then regrows upright over half a second. Purely
## cosmetic: no bounce, no velocity change (a bounce pad would break
## every gate's unjumpable pin). The fireball passes it by — it is no
## torch — and critters leave it be: only the player squashes.

const SQUASH_TIME := 0.12
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/mushroom.png"

@export var regrow_time := 0.5

var _squash := 0.0
var _tween: Tween
var _painted: Texture2D
var _paint_checked := false


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func _on_body_entered(body: Node2D) -> void:
	if not body.is_in_group("player"):
		return
	Audio.play_boing()
	if is_instance_valid(_tween):
		_tween.kill()
	_tween = create_tween()
	_tween.tween_method(_set_squash, _squash, 1.0, SQUASH_TIME)
	_tween.tween_method(_set_squash, 1.0, 0.0, regrow_time)


func _set_squash(value: float) -> void:
	_squash = value
	queue_redraw()


func _draw() -> void:
	if _paint() != null:
		draw_set_transform(
			Vector2(0.0, 8.0), 0.0, Vector2(1.0 + _squash * 0.6, 1.0 - _squash * 0.7)
		)
		PAINTED.draw_centered(self, _painted, Vector2(0.0, -8.0))
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		return
	# The stem: a sage stalk from the ground line up toward the cap,
	# shortening as the cap flattens onto it.
	var stem_top := 7.0 - _squash * 5.0
	draw_line(Vector2(0.0, 16.0), Vector2(0.0, stem_top), Palette.SAGE_GREEN, 3.5)
	# The cap: a golden dome through a squash transform — it flattens
	# and spreads wide, staying one painterly piece.
	var cap_r := 9.5 - _squash * 3.5
	draw_set_transform(
		Vector2(0.0, stem_top - cap_r * 0.35),
		0.0,
		Vector2(1.0 + _squash * 0.6, 1.0 - _squash * 0.7)
	)
	draw_circle(Vector2(0.0, 2.0), cap_r, Palette.TUFT_YELLOW)
	# Sage specks on the dome — the golden cap's texture.
	draw_circle(Vector2(-3.5, -2.0), 1.1, Palette.SAGE_GREEN)
	draw_circle(Vector2(2.5, 0.5), 0.9, Palette.SAGE_GREEN)
	draw_circle(Vector2(0.5, -4.5), 0.8, Palette.CLOAK_OLIVE)
	# A cream gill line peeking under the dome's rim.
	draw_line(
		Vector2(-cap_r * 0.7, cap_r * 0.9),
		Vector2(cap_r * 0.7, cap_r * 0.9),
		Palette.TUNIC_CREAM,
		1.6
	)
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
