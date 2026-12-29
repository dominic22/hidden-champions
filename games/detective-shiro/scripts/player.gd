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

var _prev_interact := false

@onready var _visual: Node2D = $ShiroVisual


func _physics_process(delta: float) -> void:
	# A live conversation zeroes the movement axis — the world stays
	# alive behind the box, Shiro just listens.
	var axis := Vector2.ZERO
	if not DialogueRunner.is_active:
		axis = Input.get_vector("move_left", "move_right", "move_up", "move_down")
	var target := axis * walk_speed
	var rate := acceleration if target != Vector2.ZERO else deceleration
	velocity = velocity.move_toward(target, rate * delta)
	move_and_slide()
	_update_facing(axis)
	_poll_interact()


## Polled interact edge. While a conversation is live the verb becomes
## "next line" — world interactables are locked out (the wait-spot guard).
## Deterministic under headless action_press/release.
func _poll_interact() -> void:
	var now := Input.is_action_pressed("interact")
	if now and not _prev_interact:
		if DialogueRunner.is_active:
			DialogueRunner.advance()
		else:
			_try_interact()
	_prev_interact = now


## The world verb: nearest in-range Interactable wins.
func _try_interact() -> void:
	var best: Interactable = null
	var best_dist := INF
	for node: Node in get_tree().get_nodes_in_group("interactable"):
		var it := node as Interactable
		if it == null or not it.in_range:
			continue
		var dist := global_position.distance_squared_to(it.global_position)
		if dist < best_dist:
			best_dist = dist
			best = it
	if best != null:
		best.interact()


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
