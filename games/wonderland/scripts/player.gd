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
# The stand-up query rides this far above the resting pose: a body placed
# at exact floor contact reports the floor as a depth-0 "overlap" (a moved
# body rests a safe-margin above it), so the gate measures "the standing
# capsule fits with a hundredth of a pixel to spare" — the honest meaning
# of standing up, still far under every real obstacle margin.
const STAND_CLEARANCE := 0.01
# The vine hang rides this far under the handle tip: hands above the
# head, the capsule clear of the strand's knot — the capsule top sits
# 16 above the center at rest (player.tscn), so 18 leaves 2 px of air
# under the tip and the hang stays inside the r-16 grab circle.
const HANG_OFFSET := 18.0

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
@export var crouch_speed := 90.0
@export var crouch_muzzle_offset := Vector2(16.0, 0.0)
@export var slide_entry_speed := 140.0
@export var slide_friction := 300.0
@export var slide_stop_speed := 40.0
@export var chute_acceleration := 650.0
@export var chute_max_speed := 430.0
@export var chute_steer := 400.0

var facing := 1
var is_pushing := false
var is_crouched := false
var is_sliding := false
var is_grabbing := false
var is_dead := false

var _aboard_chute := false
var _grab_handle: GrabVine = null
var _chute_floor: HillTerrain
var _chute_speed := 0.0
var _on_leaf_ledge := false
var _leaf_floor: LeafLedge = null
var _leaf_drop_frame := false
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
var _stand_query: PhysicsShapeQueryParameters2D

@onready var _visual: Node2D = $LumiVisual
@onready var _standing_shape: CollisionShape2D = $CollisionShape2D
@onready var _crouch_shape: CollisionShape2D = $CrouchShape


func _ready() -> void:
	# The death lock listens to GameState so every damage source — a hit,
	# a hazard, a fall — locks input exactly once per life.
	GameState.player_died.connect(_start_death)
	# The Wonder Gate's completion lock ends a held vine too: the
	# celebration settles the body in place, never a hang.
	GameState.level_completed.connect(_release_grab)
	# The stand-up query: the full standing capsule at Lumi's spot, her own
	# body excluded — built once, only the transform refreshes per call.
	_stand_query = PhysicsShapeQueryParameters2D.new()
	_stand_query.shape = _standing_shape.shape
	_stand_query.exclude = [get_rid()]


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
		# Input is locked, so a held Down cannot keep her low: try to stand
		# once per frame (under a ceiling she correctly stays ducked).
		if is_crouched and _can_stand_up():
			_exit_crouch()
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
	# The vine owns the ride while grabbed (round 5's handhold): the
	# movement section goes dark — no crouch, no axis, no gravity — the
	# body rides the handle's analytic spot hung HANG_OFFSET under the
	# tip, and velocity zeroes so the release hands back exactly the
	# swing's momentum, nothing stale. The section below still runs:
	# the buffered jump is the release itself.
	if is_grabbing:
		velocity = Vector2.ZERO
		global_position = _grab_handle.handle_position() + Vector2(0.0, HANG_OFFSET)
	else:
		# Crouch is polled like every other input. Entry needs the floor; the
		# exit (release or walk-off) stands only when the full capsule fits —
		# under a low ceiling Lumi stays ducked until she walks out.
		if is_on_floor() and Input.is_action_pressed(&"crouch") and not is_crouched:
			_enter_crouch()
		elif is_crouched and (not Input.is_action_pressed(&"crouch") or not is_on_floor()):
			if _can_stand_up():
				_exit_crouch()
		var axis := Input.get_axis(&"move_left", &"move_right")
		if _aboard_chute and is_on_floor():
			# The chute owns velocity while aboard. The ride speed is the
			# branch's own along-slope state: the floor contact flattens the
			# reported velocity back to the horizontal every frame (the
			# up-direction slide inside move_and_slide), so a ride fed from
			# `velocity` itself sinks cos-squared per frame and stalls —
			# the state is authoritative instead, seeded once at boarding
			# and emitted fresh each frame as a pure along-slope vector, so
			# the motion itself tracks the face and the 1 px floor snap
			# only ever covers the smoothstep curvature, never a flattened
			# heading. Steering replaces the axis clamp (brake or boost,
			# always reversible — and weaker than the slope, so walking up
			# honestly loses, the ice read): the horizontal press folds
			# onto the tangent by its downhill.x projection, the
			# into-surface rest cancelled by the floor contact — exactly
			# what the surface does to a horizontal push. The gain is the
			# pure along-slope pull, and the cap bounds the ride in both
			# directions so it cannot tunnel. The slide's friction never
			# runs here — a momentum slide aboard compounds instead of
			# decaying. Jump, coyote and jump-cut run untouched below.
			var downhill := _downhill_tangent()
			_chute_speed += axis * chute_steer * delta * downhill.x
			_chute_speed += chute_acceleration * delta
			_chute_speed = clampf(_chute_speed, -chute_max_speed, chute_max_speed)
			velocity = downhill * _chute_speed
		elif is_sliding:
			# The slide owns velocity.x: pure friction toward a stop — no axis
			# influence, no facing change mid-slide. Below the stop speed it
			# settles into a duck (Down still held); by construction no timer.
			velocity.x = move_toward(velocity.x, 0.0, slide_friction * delta)
			if absf(velocity.x) < slide_stop_speed:
				is_sliding = false
		elif axis != 0.0:
			var walk_speed := crouch_speed if is_crouched else run_speed
			velocity.x = move_toward(velocity.x, axis * walk_speed, acceleration * delta)
			facing = 1 if axis > 0.0 else -1
		else:
			velocity.x = move_toward(velocity.x, 0.0, deceleration * delta)

		if is_on_floor():
			if _leaf_drop_frame:
				# The chord's next frame still reads the ledge's floor —
				# the deferred disarm applies after that frame's physics —
				# and this stale read must not re-open the coyote window
				# the drop just closed: the air below a drop-through is
				# entered by choice, never lost by accident.
				_leaf_drop_frame = false
			else:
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

	if _jump_buffer_timer > 0.0 and (_coyote_timer > 0.0 or is_grabbing):
		if is_grabbing:
			# The vine release: the buffered jump hands back the swing's
			# momentum — the handle's analytic derivative, no state, no
			# clocks — plus the jump impulse, so the toss rides the arc
			# she was already on. The buffer is consumed here: the
			# normal jump below never fires on the same press.
			var momentum := _grab_handle.handle_velocity()
			_release_grab()
			velocity = momentum + Vector2(0.0, jump_velocity)
			_jump_buffer_timer = 0.0
			jumped.emit()
			_punch_squash(0.25)
			Audio.play_jump()
		elif is_crouched and _on_leaf_ledge and _leaf_floor != null:
			# The leaf-ledge chord: Down held + jump pressed while standing
			# on a one-way ledge drops through it — the ledge disarms and
			# she falls. The jump is consumed here (no delayed surprise
			# once the ground returns, the round-4 precedent) and the
			# coyote window closes with it: the air below a drop-through
			# is entered by choice, not lost by accident — coyote exists
			# for walk-offs, never for deliberate drops.
			_leaf_floor.drop_through()
			_jump_buffer_timer = 0.0
			_coyote_timer = 0.0
			_leaf_drop_frame = true
		elif is_crouched:
			# A buffered jump stands first; a blocked stand consumes the
			# input — no crouch-jump with the small capsule, and no delayed
			# surprise jump once the ceiling clears.
			if _can_stand_up():
				_exit_crouch()
			else:
				_jump_buffer_timer = 0.0
		if _jump_buffer_timer > 0.0:
			velocity.y = jump_velocity
			_coyote_timer = 0.0
			_jump_buffer_timer = 0.0
			jumped.emit()
			_punch_squash(0.25)
			Audio.play_jump()

	if Input.is_action_just_released(&"jump") and velocity.y < 0.0:
		velocity.y *= jump_cut_multiplier

	move_and_slide()
	_update_chute_aboard()
	_update_leaf_ledge()
	_push_rigid_bodies(delta)
	_shoot_fireball(delta)

	_compose_visual_scale()


func _compose_visual_scale() -> void:
	# Facing flip and squash & stretch compose on the visual's scale.
	_visual.scale = Vector2(facing * (1.0 - _squash * 0.6), 1.0 + _squash)


func _update_chute_aboard() -> void:
	# The chute seam: aboard only while the floor itself is chute
	# terrain — a hill whose chute span covers the capsule's x. Wall
	# contacts never count; only a floor does. A fast tangent ride
	# presses into the face so gently that move_and_slide records no
	# slide collision at all (the floor snap alone keeps contact), so
	# the floor hill is cached whenever a collision IS recorded and the
	# flag latches to it while the floor holds — is_chute is re-answered
	# at the live x every frame, so boarding and leaving the span both
	# read the frame they happen; only leaving the floor (a jump, a
	# walk-off, a knockback) drops the flag. It reflects the frame that
	# just ended, so the aboard branch reads it one physics tick later —
	# deterministic, no clock. Boarding fires the slide hiss exactly
	# once.
	if is_on_floor():
		for i in range(get_slide_collision_count()):
			var col := get_slide_collision(i)
			if col.get_normal().y > -0.5:
				continue
			var hill := col.get_collider() as HillTerrain
			if hill != null and hill.is_chute(global_position.x):
				_chute_floor = hill
				break
	else:
		_chute_floor = null
	var aboard := _chute_floor != null and _chute_floor.is_chute(global_position.x)
	if aboard and not _aboard_chute:
		# The ride speed seeds from the momentum that boarded — a walk
		# run-up, a slide, a landing — projected onto the face's
		# downhill tangent, so entry speed compounds (the round-4
		# read) and no stale ride ever leaks into the next one: every
		# boarding re-seeds.
		_chute_speed = velocity.dot(_downhill_tangent())
		Audio.play_slide()
	_aboard_chute = aboard


func _update_leaf_ledge() -> void:
	# The leaf seam: on a one-way ledge only while the floor itself is
	# one — the chute pattern, floor contacts only (walls and ceilings
	# never count, and a ledge whose shape disarmed stops answering
	# while the fall passes through it). It reflects the frame that
	# just ended, so the buffered-jump block reads it one physics tick
	# later — deterministic, no clock.
	if is_on_floor():
		_leaf_floor = null
		for i in range(get_slide_collision_count()):
			var col := get_slide_collision(i)
			if col.get_normal().y > -0.5:
				continue
			var ledge := col.get_collider() as LeafLedge
			if ledge != null:
				_leaf_floor = ledge
				break
	else:
		_leaf_floor = null
	_on_leaf_ledge = _leaf_floor != null


func _downhill_tangent() -> Vector2:
	# The floor normal rotated a quarter turn onto its tangent, flipped
	# to the side that truly descends — the fixed rotation is the
	# uphill tangent on west-facing faces, so the y sign decides. Only
	# ever asked while a floor holds, so the normal is always valid.
	var normal := get_floor_normal()
	var downhill := Vector2(-normal.y, normal.x)
	if downhill.y < 0.0:
		downhill = -downhill
	return downhill


func _can_stand_up() -> bool:
	# The stand-up gate: the full standing capsule at Lumi's spot (a hair
	# above her resting pose, per STAND_CLEARANCE), her own body excluded —
	# a clean sweep means the swap back is safe; a ceiling overhead keeps
	# reporting hits and holds the duck.
	var xform := global_transform
	xform.origin.y -= STAND_CLEARANCE
	_stand_query.transform = xform
	var hits: Array = get_world_2d().direct_space_state.intersect_shape(_stand_query, 8)
	return hits.is_empty()


func _enter_crouch() -> void:
	# The capsule really shrinks: the standing shape goes dark and the
	# feet-anchored crouch capsule takes over. Deferred toggles — never
	# mid-physics — and the origin never moves, so the feet stay planted.
	# Entry at speed arms the slide (the momentum carry); the puff marks
	# the kick-off. A duck-walk can never re-arm it — 90 < 140, no loop.
	is_crouched = true
	is_sliding = absf(velocity.x) >= slide_entry_speed
	if is_sliding:
		_spawn_dust_puff()
	_standing_shape.set_deferred("disabled", true)
	_crouch_shape.set_deferred("disabled", false)


func _exit_crouch() -> void:
	# The mirror swap back to the full capsule. Callers gate on
	# _can_stand_up() so the restore never embeds her in a ceiling.
	is_crouched = false
	is_sliding = false
	_crouch_shape.set_deferred("disabled", true)
	_standing_shape.set_deferred("disabled", false)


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
	# The crouch muzzle sits level with the small capsule — the standing
	# offset would spawn the ball inside a low ceiling's edge.
	var offset := crouch_muzzle_offset if is_crouched else muzzle_offset
	fireball.global_position = global_position + Vector2(offset.x * facing, offset.y)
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
	# A hit while hanging tears the grab first — the knockback owns the
	# body from here, the vine dangles no ghost (the (e) pin).
	_release_grab()
	_invuln_timer = INVULN_TIME
	_flicker_time = 0.0
	var dir := -1.0 if source_x > global_position.x else 1.0
	velocity = Vector2(dir * KNOCKBACK_X, KNOCKBACK_Y)
	Audio.play_hurt()


func fall_out() -> void:
	# Falling out of the world costs one heart. A fall is not a hit — it
	# bypasses the i-frame guard — and carries no knockback; the level
	# teleports the player to the respawn point (or runs the death flow).
	# The fall is a designed event (round 6): the wind rush plays the
	# moment the drop is taken — silent headless, no audio pins.
	if is_dead or GameState.is_completed:
		return
	GameState.lose_heart()
	Audio.play_fall_wind()


func _start_death() -> void:
	# The last heart is gone: input locks (the completion lock's mirror)
	# until the level's cinematic revives Lumi at the respawn point.
	if is_dead:
		return
	is_dead = true
	# Death drops any held vine too — the settle below owns the body,
	# never the hang.
	_release_grab()
	Audio.play_death()


func revive() -> void:
	# The death cinematic's last step: input unlocks, i-frames clear, and
	# the visual is fully opaque again. A death mid-slide can never leak
	# the slide, chute or grab flags into the respawned run.
	is_dead = false
	_release_grab()
	is_sliding = false
	_aboard_chute = false
	_chute_floor = null
	_chute_speed = 0.0
	_leaf_floor = null
	_on_leaf_ledge = false
	_leaf_drop_frame = false
	_invuln_timer = 0.0
	_visual.modulate.a = 1.0


func stomp_bounce() -> void:
	# The stomp kill's reward hop — decoupled from the jump tunables, so
	# no movement tuning changes. The only caller is the critter's stomp
	# branch; a locked player settles at zero velocity, never here.
	velocity.y = STOMP_BOUNCE


func bounce(impulse: float) -> void:
	# The bounce flower's launch — the sanctioned launcher, decoupled from
	# the jump tunables exactly like the stomp hop, so no movement tuning
	# changes. Guards mirror every other knock: a dead or completed run
	# settles in place, never launches. The stretch squash sells the
	# spring; the boing cue is the flower's own beat.
	if is_dead or GameState.is_completed:
		return
	velocity.y = impulse
	_punch_squash(0.3)


func grab(handle: GrabVine) -> void:
	# The vine's offer, accepted (round 5's handhold): the handle holds
	# the ride and the movement section goes dark — velocity zeroes, the
	# hang rides the handle's analytic spot. Dead and completed runs
	# refuse: locked hands never grab (the (g) pin). A crouch ends
	# first — a hanging tuck reads wrong, and the small capsule's
	# geometry would poison the hang. Coyote and the jump buffer both
	# empty: the vine is no floor to jump from, and a jump pressed into
	# the catch must not kick her straight back off — the release wants
	# a fresh press. The creak is the grab's own beat (the vine gate's
	# cue, the E4 reuse).
	if is_dead or GameState.is_completed or is_grabbing:
		return
	if is_crouched:
		_exit_crouch()
	_grab_handle = handle
	is_grabbing = true
	_airborne = true
	_coyote_timer = 0.0
	_jump_buffer_timer = 0.0
	Audio.play_creak()


func _release_grab() -> void:
	# Drop the vine. The release itself never touches velocity — every
	# caller sets what it means: the jump's momentum toss, a knockback,
	# the settle of a locked run. A no-op when nothing is held, so the
	# damage, death, completion and revive clears need no guards of
	# their own.
	if _grab_handle == null:
		return
	_grab_handle = null
	is_grabbing = false
	_coyote_timer = 0.0
