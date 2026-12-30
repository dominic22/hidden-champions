extends CharacterBody2D
## The Hopper — round 6's second ground critter: a springy meadow
## hopper cycling pause → wind-up (the readable squash) → hop on physics
## ticks from the spawn/reset frame — no Timer nodes, no clocks, no
## randomness, so every run is frame-exact at a fixed fps. The hop
## impulse points at the patrol direction, gravity lands it, and
## `hop_half` bounds the hops — the bounds gate flips the direction, so
## it can never hop past its bounds, never into a pit. The landing thud
## reuses the footstep cue. The critter contract is the Brambling's
## (the contract, not the file): group `critter`, `die()` (the
## squash/fade pop, shapes off) and `reset()` (revive at spawn for the
## death flow), plus the Hurt Area2D poll with the geometric stomp
## read — a falling player whose capsule bottom is still above the
## centerline stomps (pop + bounce, no heart lost); every other touch
## costs a heart (i-frames apply). Fireballs kill it and the ball is
## spent (scripts/fireball.gd's routing); death revives every critter
## at its spawn (scripts/level.gd), fall-outs never do.

const GRAVITY := 1500.0
# The player's capsule half-height (player.tscn) — the stomp reads the
# capsule bottom against the critter's centerline.
const PLAYER_HALF_HEIGHT := 16.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/hopper.png"

enum State { PAUSE, WINDUP, HOP }

@export var hop_impulse := -220.0
@export var hop_speed := 60.0
@export var hop_half := 30.0
@export var pause_time := 0.5
@export var windup_time := 0.3

var is_dead := false

var _state: State = State.PAUSE
var _state_time := 0.0
var _spawn := Vector2.ZERO
var _dir := 1
var _left_floor := false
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
	_state_time += delta
	match _state:
		State.PAUSE:
			# Standing the pause out: no drift between hops, gravity
			# only while airborne — the Brambling's standing read.
			velocity.x = 0.0
			if not is_on_floor():
				velocity.y += GRAVITY * delta
			if _state_time >= pause_time:
				_state = State.WINDUP
				_state_time = 0.0
		State.WINDUP:
			# The readable coil: the squash builds through the wind-up
			# while the impulse is still held.
			velocity.x = 0.0
			if not is_on_floor():
				velocity.y += GRAVITY * delta
			if _state_time >= windup_time:
				_fire_hop()
				_state = State.HOP
				_state_time = 0.0
		State.HOP:
			# Gravity lands the hop; the landing read happens after the
			# move below.
			velocity.y += GRAVITY * delta
	move_and_slide()
	if _state == State.HOP:
		# A hop ends only once it has genuinely left the floor — the
		# launch tick's floor-snap carry must never read as a landing
		# two frames into the flight.
		if not is_on_floor():
			_left_floor = true
		elif _left_floor:
			_state = State.PAUSE
			_state_time = 0.0
			_left_floor = false
			# The landing thud is a footstep.
			Audio.play_footstep()
	queue_redraw()
	_poll_hurt()


func is_winding_up() -> bool:
	# The wind-up read (the squash telegraph) — the headless seam.
	return _state == State.WINDUP


func squash_scale() -> Vector2:
	# The squash read — the same vector the draw wears; the headless
	# seam for the telegraph pin.
	return _squash_scale()


func _squash_scale() -> Vector2:
	# The squash is a pure function of the cycle's state and time — no
	# tweens, frame-exact: the wind-up coils down through windup_time,
	# the launch snaps to the stretch and eases back to rest over the
	# flight, the pause stands at one. It rides the DRAW transform,
	# never the body's — scaling a CharacterBody2D scales its collision
	# too (the player composes her squash on LumiVisual for exactly
	# this reason), and a squashed capsule sinking off its floor
	# contact is chaos the hopper must not have. Only die()'s pop
	# tween touches the node scale, with the shapes already off.
	match _state:
		State.WINDUP:
			var k := clampf(_state_time / windup_time, 0.0, 1.0)
			return Vector2(1.0 + 0.3 * k, 1.0 - 0.3 * k)
		State.HOP:
			var air_time := 2.0 * absf(hop_impulse) / GRAVITY
			var k := clampf(_state_time / air_time, 0.0, 1.0)
			return Vector2(0.85, 1.15).lerp(Vector2.ONE, k)
		_:
			return Vector2.ONE


func _fire_hop() -> void:
	# `hop_half` bounds the hop: the gate flips the direction away from
	# a bound this hop would cross, so a hop never leaves
	# [spawn.x - hop_half, spawn.x + hop_half]. The reach estimate
	# rides the analytic air time plus two physics ticks of
	# quantization slack (the landing tick still travels), and the
	# speed cap is the absolute backstop: even a hop_half tighter than
	# the hop's reach hops shorter, never past. With the shipped
	# tunables the reach estimate stays under the smallest planned
	# hop_half (22), so the cap never binds and the gate alone holds
	# the bounds.
	var air_time := 2.0 * absf(hop_impulse) / GRAVITY
	var tick := 1.0 / 60.0
	var reach := hop_speed * (air_time + 2.0 * tick)
	var east_room := (_spawn.x + hop_half) - global_position.x
	var west_room := global_position.x - (_spawn.x - hop_half)
	if _dir > 0 and east_room < reach:
		_dir = -1
	if _dir < 0 and west_room < reach:
		_dir = 1
	var room := east_room if _dir > 0 else west_room
	var speed := clampf(minf(hop_speed, room / (air_time + tick)), 0.0, hop_speed)
	velocity = Vector2(_dir * speed, hop_impulse)


func _poll_hurt() -> void:
	# The hurt circle (r 16 at local (0, -8)) reaches 12 px above the
	# body circle, so a falling player is always classified while
	# still falling — landing on the body can never zero the velocity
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
	# out.
	if is_dead:
		return
	is_dead = true
	Audio.play_critter_pop()
	_body_shape.set_deferred("disabled", true)
	_hurt_shape.set_deferred("disabled", true)
	velocity = Vector2.ZERO
	if _pop_tween != null and _pop_tween.is_valid():
		_pop_tween.kill()
	_pop_tween = create_tween()
	_pop_tween.set_parallel(true)
	_pop_tween.tween_property(self, "scale", Vector2.ZERO, 0.18)
	_pop_tween.tween_property(self, "modulate:a", 0.0, 0.18)


func reset() -> void:
	# The death flow revives every critter at its spawn — alive,
	# upright, fully visible, the cycle re-phased from this frame (the
	# state cycle is phase-locked to the reset, the same physics-tick
	# ruling). The Brambling's shape, grown for a critter that leaves
	# the ground: the whole spawn position comes back (a mid-hop death
	# would else revive mid-air) and the hop velocity clears with it.
	is_dead = false
	global_position = _spawn
	velocity = Vector2.ZERO
	_dir = 1
	_state = State.PAUSE
	_state_time = 0.0
	_left_floor = false
	scale = Vector2.ONE
	modulate.a = 1.0
	if _pop_tween != null and _pop_tween.is_valid():
		_pop_tween.kill()
	_body_shape.set_deferred("disabled", false)
	_hurt_shape.set_deferred("disabled", false)


func _draw() -> void:
	# The painterly critter language (brambling.gd): sage cascade, lit
	# crescent, deep-fern detail — and every variation phase-locked to
	# the critter's own x, never time, never randf, so headless frames
	# stay identical for a given position. The squash rides the draw
	# transform (see _squash_scale) — the readable coil, never the
	# body's collision.
	draw_set_transform(Vector2.ZERO, 0.0, _squash_scale())
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	# Round springy body: the sage cascade with a lit crescent.
	draw_circle(Vector2.ZERO, 11.0, Palette.SAGE_GREEN)
	draw_circle(Vector2(0.0, 4.0), 8.0, Palette.SAGE_DEEP)
	draw_circle(Vector2(-3.5, -4.0), 3.5, Palette.SAGE_GREEN.lerp(Palette.TUNIC_CREAM, 0.4))
	# Folded hind legs: two deep-fern springs pressed against the
	# flanks — the coil the wind-up reads.
	draw_line(Vector2(-8.0, 3.0), Vector2(-13.0, 7.0), Palette.FERN_DEEP, 2.5)
	draw_line(Vector2(8.0, 3.0), Vector2(13.0, 7.0), Palette.FERN_DEEP, 2.5)
	# Moss specks on the back, position-locked.
	for i in range(3):
		var h := _hash(global_position.x * 0.13 + float(i) * 2.7)
		draw_circle(Vector2(-5.0 + h * 10.0, -6.5 + h * 2.5), 1.1, Palette.TUFT_YELLOW)
	# Two eyes — the critter face stays (the outline sweep's one
	# exception).
	draw_circle(Vector2(-4.0, -2.5), 1.6, Palette.INK_DARK)
	draw_circle(Vector2(4.0, -2.5), 1.6, Palette.INK_DARK)


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — the painterly
	# idiom (leaf_ledge/terrain_visual), no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
