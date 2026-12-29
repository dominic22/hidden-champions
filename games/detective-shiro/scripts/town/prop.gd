extends Node2D
## A painted town prop: loads its PNG, scales the painted content to a
## target world size, anchors its feet on the node origin, and carries a
## StaticBody2D footprint deliberately smaller than the art so Shiro can
## walk behind the building and be Y-sorted there. The collision shape is
## built per instance in code — a shared sub_resource rectangle would be
## mutated by every instance.

enum Fit { HEIGHT, WIDTH }

@export var texture_path := ""
@export var fit: Fit = Fit.HEIGHT
@export var target_world_height := 100.0
@export var target_world_width := 200.0
## Footprint in world units resting on the ground (feet at the origin).
@export var footprint := Vector2(80.0, 30.0)
## False for decorations Shiro walks under or through (a hanging noren,
## a wall sign): no collision shape is built at all.
@export var solid := true
## Fallback content fraction when a texture is not CPU-readable.
@export var content_fallback_fraction := 0.8

var _content := Rect2()
var _scale := 1.0

@onready var _sprite: Sprite2D = $Sprite
@onready var _body: StaticBody2D = $Footprint


func _ready() -> void:
	var tex: Texture2D = load(texture_path)
	if tex == null:
		push_error("prop %s cannot load texture '%s'" % [name, texture_path])
		return
	_sprite.texture = tex
	_anchor(tex)
	_shape_footprint()


## World-space size of the painted content (for the town suite's ±10%% pin).
func content_world_size() -> Vector2:
	return _content.size * _scale


func _anchor(tex: Texture2D) -> void:
	# Scale the painted content to the target size and rest its feet on
	# the origin (y = 0), horizontally centered — the same anchoring
	# contract as Shiro's pose visual, so everything sorts by foot line.
	var used := _used_rect(tex)
	if fit == Fit.HEIGHT:
		_scale = target_world_height / used.size.y
	else:
		_scale = target_world_width / used.size.x
	_sprite.scale = Vector2(_scale, _scale)
	_sprite.position = Vector2(
		-(used.position.x + used.size.x * 0.5) * _scale, -(used.position.y + used.size.y) * _scale
	)
	_content = used


func _shape_footprint() -> void:
	if not solid:
		return
	var col := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = footprint
	col.shape = rect
	col.position = Vector2(0.0, -footprint.y * 0.5)
	_body.add_child(col)


func _used_rect(tex: Texture2D) -> Rect2:
	# Content bounds from the pixels themselves; prop PNGs carry unknown
	# transparent padding. Fallback: a fraction of the full cell.
	var img := tex.get_image()
	if img == null:
		return Rect2(Vector2.ZERO, tex.get_size() * content_fallback_fraction)
	return img.get_used_rect()
