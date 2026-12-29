extends Node2D
## The island scaffold painting layer: the fused `maps/` painting fitted to
## the world at runtime (its pixel size is read from the texture — never
## hardcoded), sitting between the cloud sea and the assembled map (z_index
## -20: the real town renders on top, so the painting reads as the painted
## island context around the slice). Cross-fades in as the camera zoom
## crosses the reveal threshold — the island preset's postcard.
##
## Contain-fit: the whole painting stays visible at uniform scale (no
## aspect distortion), centered on the island rect. `align_offset` is the
## hand-tuning seam the map design flagged for the later visual pass.

@export var island_rect := Rect2(-870.0, -830.0, 2320.0, 1560.0)
## Scaffold-vs-slice alignment seam (map design §12 flagged it; a later
## visual pass tunes it).
@export var align_offset := Vector2.ZERO
## Camera zoom (x) at or below which the painting is fully revealed.
@export var reveal_zoom := 0.35
@export var fade_speed := 4.0
@export var camera_path: NodePath
@export var scaffold_texture_path := "res://maps/soramachi-map-scaffold.png"

var _alpha := 0.0

@onready var _sprite: Sprite2D = $Sprite
@onready var _camera: Camera2D = get_node_or_null(camera_path)


func _ready() -> void:
	var tex: Texture2D = load(scaffold_texture_path)
	_sprite.texture = tex
	# Uniform contain-fit: whole painting visible, no distortion,
	# centered on the island rect; align_offset shifts it by hand later.
	var fit := minf(island_rect.size.x / tex.get_size().x, island_rect.size.y / tex.get_size().y)
	_sprite.scale = Vector2(fit, fit)
	_sprite.position = island_rect.get_center() + align_offset
	_sprite.modulate = Color(1.0, 1.0, 1.0, 0.0)


func _physics_process(delta: float) -> void:
	if _camera == null:
		return
	var target := 1.0 if _camera.zoom.x <= reveal_zoom else 0.0
	_alpha = lerpf(_alpha, target, 1.0 - exp(-fade_speed * delta))
	_sprite.modulate.a = _alpha


## The current reveal alpha (the test seam for the cross-fade pin).
func reveal_alpha() -> float:
	return _alpha
