extends CharacterBody2D
## Shiro — four-direction top-down player controller.
## Input is polled (never event-driven) so headless tests can drive it
## with Input.action_press/action_release. Facing is the last non-zero
## input axis; the pose visual listens to facing_changed.

enum Facing { DOWN, LEFT, UP, RIGHT }

signal facing_changed(facing: int)

@export var walk_speed := 200.0
@export var acceleration := 1400.0
@export var deceleration := 1800.0

var facing: Facing = Facing.DOWN

@onready var _visual: Node2D = $ShiroVisual


func _physics_process(delta: float) -> void:
	var axis := Input.get_vector("move_left", "move_right", "move_up", "move_down")
	var target := axis * walk_speed
	var rate := acceleration if target != Vector2.ZERO else deceleration
	velocity = velocity.move_toward(target, rate * delta)
	move_and_slide()
	_update_facing(axis)


func _update_facing(axis: Vector2) -> void:
	if axis == Vector2.ZERO:
		return
	var new_facing: Facing
	if absf(axis.x) >= absf(axis.y):
		new_facing = Facing.LEFT if axis.x < 0.0 else Facing.RIGHT
	else:
		new_facing = Facing.UP if axis.y < 0.0 else Facing.DOWN
	if new_facing != facing:
		facing = new_facing
		facing_changed.emit(facing)
