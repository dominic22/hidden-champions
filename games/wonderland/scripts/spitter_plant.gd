extends StaticBody2D
## The Spitter — round 6's stationary critter: a bulb plant that lobs
## spore shots, proximity-gated. The wind-up(0.5 s squash)→lob→settle
## (0.8 s) cycle runs on physics ticks from the trigger frame — the
## crumbling-platform pattern, no Timer nodes, no countdown clocks —
## and it only re-arms while the player stays inside the trigger band:
## once the squash starts the lob always comes (an honest telegraph,
## the crumble's touch-triggered run-to-completion), and the next
## cycle starts on the settle's last tick if the player is still in
## the band, else the plant waits in idle. The wind-up reuses the vine
## gate's creak, the lob the fireball's whoosh. The critter contract
## is the Brambling's (the contract, not the file): group `critter`,
## `die()` (the squash/fade pop, `play_critter_pop`, shapes off) and
## `reset()` (revive at spawn for the death flow), plus the Hurt
## Area2D poll with the geometric stomp read — a falling player whose
## capsule bottom is still above the centerline stomps (pop + bounce,
## no heart lost); every other touch costs a heart (i-frames apply).
## Fireballs kill it and the ball is spent (scripts/fireball.gd's
## routing); death revives every critter at its spawn
## (scripts/level.gd), fall-outs never do. A StaticBody2D is immovable
## — the stomp bounces the player off it and the fireball routing sees
## it exactly like the Brambling.

# The player's capsule half-height (player.tscn) — the stomp reads the
# capsule bottom against the critter's centerline.
const PLAYER_HALF_HEIGHT := 16.0
# The spit-tube's mouth — the spore shot's spawn point, clear above
# the bulb's collision (and above the hurt circle's body reach, which
# never sees an Area2D anyway).
const MUZZLE_OFFSET := Vector2(0.0, -22.0)
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/spitter_plant.png"
const SPORE_SHOT_SCENE := preload("res://scenes/hazards/spore_shot.tscn")

enum State { IDLE, WINDUP, SETTLE }

@export var trigger_band := 110.0
@export var windup_time := 0.5
@export var settle_time := 0.8
# The lob recipe (a fixed read at the lob tick): the horizontal speed
# toward the player's side, the vertical impulse, the shot's own
# gravity — deterministic, frame-exact.
@export var lob_speed := 150.0
@export var lob_impulse := -300.0

var is_dead := false

var _state: State = State.IDLE
var _state_time := 0.0
var _spawn := Vector2.ZERO
var _player: Node2D = null
var _pop_tween: Tween
var _painted: Texture2D
var _paint_checked := false

@onready var _body_shape: CollisionShape2D = $CollisionShape2D
@onready var _hurt: Area2D = $Hurt
@onready var _hurt_shape: CollisionShape2D = $Hurt/CollisionShape2D


func _ready() -> void:
	_spawn = global_position


func _physics_process(delta: float) -> void:
	if is_dead:
		return
	match _state:
		State.IDLE:
			# The gate: the cycle arms the tick the player enters the
			# band — no countdown, no memory of past crossings.
			if _player_in_band():
				_state = State.WINDUP
				_state_time = 0.0
				Audio.play_creak()
		State.WINDUP:
			# The readable coil: the squash builds through the wind-up
			# (the draw transform, never the node scale), the lob held.
			_state_time += delta
			if _state_time >= windup_time:
				_fire_lob()
				_state = State.SETTLE
				_state_time = 0.0
		State.SETTLE:
			# The recoil eases back to rest; the re-arm reads the band
			# on the settle's last tick — the cycle continues only
			# while the player stays.
			_state_time += delta
			if _state_time >= settle_time:
				_state_time = 0.0
				if _player_in_band():
					_state = State.WINDUP
					Audio.play_creak()
				else:
					_state = State.IDLE
	queue_redraw()
	_poll_hurt()


func _player_in_band() -> bool:
	# The proximity gate: the player's x within trigger_band of the
	# plant's — the first-node lookup is allocation-free per tick, the
	# cached reference re-resolved only while missing.
	if _player == null or not is_instance_valid(_player):
		_player = get_tree().get_first_node_in_group("player")
		if _player == null:
			return false
	return absf(_player.global_position.x - global_position.x) <= trigger_band


func _fire_lob() -> void:
	# The lob: a fixed recipe read at the lob tick — the horizontal
	# velocity toward the player's side (signf; a player exactly over
	# the plant reads 0 and the shot rises and falls back onto the
	# bulb, popping harmlessly — deterministic either way), the fixed
	# vertical impulse. The shot is its own node: a closed-form
	# parabola from this spawn point and velocity, never integrated
	# here.
	var dir := 1.0
	if _player != null and is_instance_valid(_player):
		dir = signf(_player.global_position.x - global_position.x)
	var shot: Area2D = SPORE_SHOT_SCENE.instantiate()
	get_parent().add_child(shot)
	shot.launch(global_position + MUZZLE_OFFSET, Vector2(dir * lob_speed, lob_impulse))
	Audio.play_fireball()


func is_winding_up() -> bool:
	# The wind-up read (the squash telegraph) — the headless seam.
	return _state == State.WINDUP


func squash_scale() -> Vector2:
	# The squash read — the same vector the draw wears; the headless
	# seam for the telegraph pin.
	return _squash_scale()


func _squash_scale() -> Vector2:
	# The squash is a pure function of the cycle's state and time — no
	# tweens, frame-exact: the wind-up coils the bulb down through
	# windup_time, the lob snaps to the spit stretch and eases back to
	# rest over the settle's first quarter, idle stands at one. It
	# rides the DRAW transform, never the body's — a scaled
	# StaticBody2D scales its collision shapes, and a squashed bulb
	# sinking off its floor contact is chaos the plant must not have.
	# Only die()'s pop tween touches the node scale, with the shapes
	# already off.
	match _state:
		State.WINDUP:
			var k := clampf(_state_time / windup_time, 0.0, 1.0)
			return Vector2(1.0 + 0.3 * k, 1.0 - 0.3 * k)
		State.SETTLE:
			var k := clampf(_state_time / 0.25, 0.0, 1.0)
			return Vector2(0.82, 1.18).lerp(Vector2.ONE, k)
		_:
			return Vector2.ONE


func _poll_hurt() -> void:
	# The hurt circle (r 16 at local (0, -8)) reaches 12 px above the
	# body circle, so a falling player is always classified while
	# still falling — landing on the bulb can never zero the velocity
	# condition first.
	for body in _hurt.get_overlapping_bodies():
		if not body.is_in_group("player"):
			continue
		# Stomp-before-damage: falling AND the capsule bottom still
		# above the critter's centerline is a head stomp — pop +
		# bounce, no heart lost. The stomp branch needs no i-frames;
		# every other overlap is a touch (i-frames apply).
		var capsule_bottom: float = body.global_position.y + PLAYER_HALF_HEIGHT
		if body.velocity.y > 0.0 and capsule_bottom < global_position.y:
			die()
			body.stomp_bounce()
			return
		body.take_damage(global_position.x)
		return


func die() -> void:
	# Both kill verbs share this: the pop cue, shapes off, shrink+fade
	# out. The corpse stands where it grew — a plant never moves — and
	# it never winds up again: the state reads idle so the dead read
	# stays honest (a corpse's squash telegraph would be a lie).
	if is_dead:
		return
	is_dead = true
	Audio.play_critter_pop()
	_body_shape.set_deferred("disabled", true)
	_hurt_shape.set_deferred("disabled", true)
	_state = State.IDLE
	_state_time = 0.0
	if _pop_tween != null and _pop_tween.is_valid():
		_pop_tween.kill()
	_pop_tween = create_tween()
	_pop_tween.set_parallel(true)
	_pop_tween.tween_property(self, "scale", Vector2.ZERO, 0.18)
	_pop_tween.tween_property(self, "modulate:a", 0.0, 0.18)


func reset() -> void:
	# The death flow revives every critter at its spawn — alive,
	# upright, fully visible, the cycle re-phased from idle (the state
	# cycle is phase-locked to the reset, the same physics-tick
	# ruling). In-flight spores are independent transient nodes — they
	# fly out and pop on their own; a revived plant never inherits
	# them.
	is_dead = false
	global_position = _spawn
	_state = State.IDLE
	_state_time = 0.0
	scale = Vector2.ONE
	modulate.a = 1.0
	if _pop_tween != null and _pop_tween.is_valid():
		_pop_tween.kill()
	_body_shape.set_deferred("disabled", false)
	_hurt_shape.set_deferred("disabled", false)


func _draw() -> void:
	# The painterly critter language (brambling.gd): sage cascade, lit
	# crescent, deep-fern detail — and every variation reads the
	# plant's own position, never a wall clock, never randf, so
	# headless frames stay identical for a given position. The squash
	# rides the draw transform (see _squash_scale) — the readable
	# coil, never the body's collision.
	draw_set_transform(Vector2.ZERO, 0.0, _squash_scale())
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	# The bulb: the sage cascade with a lit crescent, a squat onion
	# sitting on the ground.
	draw_circle(Vector2(0.0, -2.0), 11.0, Palette.SAGE_GREEN)
	draw_circle(Vector2(0.0, 1.0), 8.5, Palette.SAGE_DEEP)
	draw_circle(Vector2(-3.5, -6.0), 3.5, Palette.SAGE_GREEN.lerp(Palette.TUNIC_CREAM, 0.4))
	# The spit-tube: a deep-fern stalk rising from the bulb's crown to
	# the muzzle, a lit joint where it meets the bulb.
	draw_line(Vector2(0.0, -10.0), Vector2(0.0, -22.0), Palette.FERN_DEEP, 3.5)
	draw_circle(Vector2(0.0, -22.0), 2.2, Palette.SAGE_DEEP)
	draw_circle(Vector2(0.0, -10.0), 1.8, Palette.EMERALD_BRIGHT)
	# Base leaves fanned onto the ground — the angles position-locked,
	# the painterly idiom (hopper/leaf_ledge).
	for i in range(4):
		var side := -1.0 if i % 2 == 0 else 1.0
		var h := _hash(global_position.x * 0.11 + float(i) * 3.3)
		var tip := Vector2(side * (7.0 + h * 6.0), 10.0 - h * 4.0)
		draw_line(Vector2(side * 3.0, 6.0), tip, Palette.SAGE_DEEP, 2.0)
		draw_circle(tip, 1.2, Palette.FERN_DEEP)
	# Moss specks on the bulb, position-locked.
	for i in range(3):
		var h := _hash(global_position.x * 0.13 + float(i) * 2.7)
		draw_circle(Vector2(-5.0 + h * 10.0, -4.0 + h * 3.0), 1.1, Palette.TUFT_YELLOW)
	# Two eyes — the critter face stays (the outline sweep's one
	# exception), steady, no blink wobble.
	draw_circle(Vector2(-3.5, -3.0), 1.6, Palette.INK_DARK)
	draw_circle(Vector2(3.5, -3.0), 1.6, Palette.INK_DARK)


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — the painterly
	# idiom (hopper/flyer/terrain_visual), no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
