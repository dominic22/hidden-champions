extends Node2D
## Shiro's pose visual: single-pose sprites swapped per facing (there is no
## walk cycle — sprites/README.md), content-anchored so the feet rest on the
## body origin, with a deterministic bob while moving (a pure function of
## accumulated physics frames — no randomness, no leg animation).

const POSE_FRONT := preload("res://sprites/characters/shiro-front.png")
const POSE_SIDE := preload("res://sprites/characters/shiro-side.png")
const POSE_BACK := preload("res://sprites/characters/shiro-back.png")
const POSE_IDLE := preload("res://sprites/characters/shiro-idle.png")
const POSE_INSPECT := preload("res://sprites/characters/shiro-inspect.png")

## Target world height of Shiro's painted content (the plan's ~110 px).
@export var world_height := 110.0
@export var bob_amplitude := 2.5
## Seconds per bob cycle at 60 physics fps.
@export var bob_period := 0.5
## Fallback content fraction when a texture is not CPU-readable.
@export var content_fallback_fraction := 0.8

@onready var _pose: Sprite2D = $Pose
@onready var _player: CharacterBody2D = get_parent() as CharacterBody2D

var _bob_frames := 0
var _anchored := {}
## Held-pose override for inspect beats: while set, the facing/idle pose
## logic stays quiet and the inspect pose holds.
var _held_pose: Texture2D = null


func _ready() -> void:
	# The facing pose assignment also anchors it — the fresh Pose sprite
	# has no texture yet, so anchoring must never run before this.
	_apply_facing(_player.facing)
	_player.facing_changed.connect(_apply_facing)


## The inspect beat (the case's notice interaction): hold the magnifying
## pose for the conversation, then hand the pose back to facing/idle.
func hold_inspect(on: bool) -> void:
	_held_pose = POSE_INSPECT if on else null
	if on:
		_pose.texture = _held_pose
		_pose.flip_h = false
		_anchor_pose()
	else:
		_apply_facing(_player.facing)


func _physics_process(_delta: float) -> void:
	var moving := _player.velocity.length() > 1.0
	if moving:
		_bob_frames += 1
	# A pure sine of accumulated physics frames: identical on every run.
	position.y = (
		-absf(sin(TAU * _bob_frames * bob_period / 60.0)) * bob_amplitude if moving else 0.0
	)
	_set_idle_pose(moving)


func _set_idle_pose(moving: bool) -> void:
	if _held_pose != null:
		return
	var want_idle := not moving
	if want_idle and _pose.texture != POSE_IDLE:
		_pose.texture = POSE_IDLE
		_pose.flip_h = false
		_anchor_pose()
	elif not want_idle and _pose.texture == POSE_IDLE:
		_apply_facing(_player.facing)


func _apply_facing(new_facing: int) -> void:
	if _held_pose != null:
		return
	match new_facing:
		_player.Facing.DOWN:
			_pose.texture = POSE_FRONT
			_pose.flip_h = false
		_player.Facing.UP:
			_pose.texture = POSE_BACK
			_pose.flip_h = false
		_player.Facing.LEFT:
			_pose.texture = POSE_SIDE
			_pose.flip_h = true
		_player.Facing.RIGHT:
			_pose.texture = POSE_SIDE
			_pose.flip_h = false
	_anchor_pose()


func _anchor_pose() -> void:
	# Scale the painted content to world_height and rest its feet on the
	# body origin (y = 0), horizontally centered. Re-anchored on every pose
	# swap: the four poses carry different transparent padding.
	var used := _used_rect(_pose.texture)
	var scale := world_height / used.size.y
	_pose.scale = Vector2(scale, scale)
	_pose.position = Vector2(
		-(used.position.x + used.size.x * 0.5) * scale, -(used.position.y + used.size.y) * scale
	)


func _used_rect(tex: Texture2D) -> Rect2:
	# Content bounds from the pixels themselves; the pose PNGs carry
	# unknown transparent padding. Fallback: a fraction of the full cell.
	var img := tex.get_image()
	if img == null:
		return Rect2(Vector2.ZERO, tex.get_size() * content_fallback_fraction)
	return img.get_used_rect()
