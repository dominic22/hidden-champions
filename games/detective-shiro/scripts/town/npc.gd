class_name TownNPC
extends Interactable
## A static-pose townsfolk: a content-anchored sprite plus the interact
## circle. The cast sheets are single-frame poses (no idle animation for
## townsfolk in the slice); Aoi is the first.

@export var texture_path := ""
@export var world_height := 110.0
## Fallback content fraction when a texture is not CPU-readable.
@export var content_fallback_fraction := 0.8


func _ready() -> void:
	super()
	var tex: Texture2D = load(texture_path)
	if tex == null:
		push_error("npc %s cannot load texture '%s'" % [name, texture_path])
		return
	var sprite := Sprite2D.new()
	sprite.name = "Pose"
	add_child(sprite)
	sprite.texture = tex
	# Feet on the origin, horizontally centered — the shared anchoring
	# contract, so everyone sorts by foot line.
	var used := _used_rect(tex)
	var scale := world_height / used.size.y
	sprite.scale = Vector2(scale, scale)
	sprite.position = Vector2(
		-(used.position.x + used.size.x * 0.5) * scale, -(used.position.y + used.size.y) * scale
	)


func _used_rect(tex: Texture2D) -> Rect2:
	var img := tex.get_image()
	if img == null:
		return Rect2(Vector2.ZERO, tex.get_size() * content_fallback_fraction)
	return img.get_used_rect()
