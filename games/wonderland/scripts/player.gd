extends CharacterBody2D
## Lumi — gamefeel-first player controller.
## Tunables are exported so the jump can be polished in the editor.
## Input is polled (never event-driven) so headless tests can drive it
## with Input.action_press/action_release.

signal jumped
signal landed

const FIREBALL_SCENE := preload("res://scenes/wonders/fireball.tscn")
const DUST_PUFF := preload("res://scripts/dust_puff.gd")

const STEP_INTERVAL := 0.26
const INVULN_TIME := 1.0
const KNOCKBACK_X := 180.0
const KNOCKBACK_Y := -220.0
const STOMP_BOUNCE := -300.0

@export var run_speed := 230.0
@export var acceleration := 1800.0
@export var deceleration := 2200.0
@export var gravity := 1500.0
@export var jump_velocity := -450.0
@export var coyote_time := 0.12
@export var jump_buffer_time := 0.15
@export var jump_cut_multiplier := 0.5
@export var push_speed := 140.0
@export var push_acceleration := 3000.0
@export var weak_push_speed := 2.0
@export var weak_push_acceleration := 30.0
@export var shoot_cooldown := 0.35
@export var muzzle_offset := Vector2(16.0, -8.0)

var facing := 1
var is_pushing := false
var is_dead := false

var _coyote_timer := 0.0
var _jump_buffer_timer := 0.0
var _airborne := false
var _squash := 0.0
var _squash_tween: Tween
var _shoot_timer := 0.0
var _step_timer := 0.0
var _rumble_timer := 0.0
var _invuln_timer := 0.0
var _flicker_time := 0.0

@onready var _visual: Node2D = $LumiVisual


func _ready() -> void:
	# The death lock listens to GameState so every damage source — a hit,
	# a hazard, a fall — locks input exactly once per life.
	GameState.player_died.connect(_start_death)


func _physics_process(delta: float) -> void:
	is_pushing = false
	if is_dead or GameState.is_completed:
		# Death and the Wonder Gate both end input the same way: Lumi
		# settles in place under whatever gravity and squash remain.
		velocity.x = move_toward(velocity.x, 0.0, deceleration * delta)
		if not is_on_floor():
			velocity.y += gravity * delta
			_airborne = true
		elif _airborne:
			_airborne = false
			landed.emit()
			_spawn_dust_puff()
			Audio.play_land()
		move_and_slide()
		_compose_visual_scale()
		return
	# I-frames wind down; while they last, Lumi flickers on a deterministic
	# sine — no randomness, headless-stable.
	if _invuln_timer > 0.0:
		_invuln_timer -= delta
		_flicker_time += delta
		_visual.modulate.a = 0.45 + 0.55 * absf(sin(TAU * 3.0 * _flicker_time))
		if _invuln_timer <= 0.0:
			_visual.modulate.a = 1.0
			_flicker_time = 0.0
	var axis := Input.get_axis(&"move_left", &"move_right")
	if axis != 0.0:
		velocity.x = move_toward(velocity.x, axis * run_speed, acceleration * delta)
		facing = 1 if axis > 0.0 else -1
	else:
		velocity.x = move_toward(velocity.x, 0.0, deceleration * delta)

	if is_on_floor():
		_coyote_timer = coyote_time
		if _airborne:
			_airborne = false
			landed.emit()
			_punch_squash(-0.35)
			_spawn_dust_puff()
			Audio.play_land()
		# Footsteps while running, silent when easing to a stop.
		if absf(velocity.x) > 50.0:
			_step_timer -= delta
			if _step_timer <= 0.0:
				_step_timer = STEP_INTERVAL
				Audio.play_footstep()
		else:
			_step_timer = 0.0
	else:
		_airborne = true
		_coyote_timer -= delta
		velocity.y += gravity * delta

	_jump_buffer_timer -= delta
	if Input.is_action_just_pressed(&"jump"):
		_jump_buffer_timer = jump_buffer_time

	if _jump_buffer_timer > 0.0 and _coyote_timer > 0.0:
		velocity.y = jump_velocity
		_coyote_timer = 0.0
		_jump_buffer_timer = 0.0
		jumped.emit()
		_punch_squash(0.25)
		Audio.play_jump()

	if Input.is_action_just_released(&"jump") and velocity.y < 0.0:
		velocity.y *= jump_cut_multiplier

	move_and_slide()
	_push_rigid_bodies(delta)
	_shoot_fireball(delta)

	_compose_visual_scale()


func _compose_visual_scale() -> void:
	# Facing flip and squash & stretch compose on the visual's scale.
	_visual.scale = Vector2(facing * (1.0 - _squash * 0.6), 1.0 + _squash)


func _shoot_fireball(delta: float) -> void:
	# Shooting is Embers-only and checked at launch — fireballs already in
	# flight survive the wonder ending. Without Embers it's a silent no-op.
	_shoot_timer -= delta
	if not Input.is_action_just_pressed(&"shoot"):
		return
	if GameState.active_wonder != &"embers" or _shoot_timer > 0.0:
		return
	_shoot_timer = shoot_cooldown
	var fireball: Area2D = FIREBALL_SCENE.instantiate()
	get_parent().add_child(fireball)
	fireball.global_position = (
		global_position + Vector2(muzzle_offset.x * facing, muzzle_offset.y)
	)
	fireball.direction = Vector2(facing, 0.0)
	Audio.play_fireball()
	_punch_squash(0.12)


func _spawn_dust_puff() -> void:
	# A soft puff at the feet on every landing (E3 feedback).
	var puff: Node2D = DUST_PUFF.new()
	get_parent().add_child(puff)
	puff.global_position = global_position + Vector2(0.0, 14.0)


func _push_rigid_bodies(delta: float) -> void:
	# Godot 4's move_and_slide does not push rigid bodies — push explicitly.
	for i in range(get_slide_collision_count()):
		var col := get_slide_collision(i)
		var other := col.get_collider()
		if other is RigidBody2D and absf(col.get_normal().x) > 0.5:
			is_pushing = true
			_push_body(other, delta)
			_rumble(delta)


func _rumble(delta: float) -> void:
	# A low rumble tick while the shove goes on.
	_rumble_timer -= delta
	if _rumble_timer <= 0.0:
		_rumble_timer = 0.3
		Audio.play_rumble()


func _push_body(body: RigidBody2D, delta: float) -> void:
	if GameState.active_wonder == &"strength":
		body.linear_velocity.x = move_toward(
			body.linear_velocity.x, facing * push_speed, push_acceleration * delta
		)
	else:
		body.linear_velocity.x = move_toward(
			body.linear_velocity.x, facing * weak_push_speed, weak_push_acceleration * delta
		)


func _punch_squash(target: float) -> void:
	# Stretch on jump (positive), squash on land (negative), then settle back.
	if _squash_tween != null and _squash_tween.is_valid():
		_squash_tween.kill()
	_squash_tween = create_tween()
	_squash_tween.tween_property(self, ":_squash", target, 0.05)
	_squash_tween.tween_property(self, ":_squash", 0.0, 0.15)


func take_damage(source_x: float) -> void:
	# One heart lost with a knockback away from the source — the standard
	# hit reaction. Guarded by death, completion, and i-frames; a hit
	# during i-frames is a silent no-op.
	if is_dead or GameState.is_completed or _invuln_timer > 0.0:
		return
	GameState.lose_heart()
	if is_dead:
		return
	_invuln_timer = INVULN_TIME
	_flicker_time = 0.0
	var dir := -1.0 if source_x > global_position.x else 1.0
	velocity = Vector2(dir * KNOCKBACK_X, KNOCKBACK_Y)
	Audio.play_hurt()


func fall_out() -> void:
	# Falling out of the world costs one heart. A fall is not a hit — it
	# bypasses the i-frame guard — and carries no knockback; the level
	# teleports the player to the respawn point (or runs the death flow).
	if is_dead or GameState.is_completed:
		return
	GameState.lose_heart()


func _start_death() -> void:
	# The last heart is gone: input locks (the completion lock's mirror)
	# until the level's cinematic revives Lumi at the respawn point.
	if is_dead:
		return
	is_dead = true
	Audio.play_death()


func revive() -> void:
	# The death cinematic's last step: input unlocks, i-frames clear, and
	# the visual is fully opaque again.
	is_dead = false
	_invuln_timer = 0.0
	_visual.modulate.a = 1.0


func stomp_bounce() -> void:
	# The stomp kill's reward hop — decoupled from the jump tunables, so
	# no movement tuning changes. The only caller is the critter's stomp
	# branch; a locked player settles at zero velocity, never here.
	velocity.y = STOMP_BOUNCE
