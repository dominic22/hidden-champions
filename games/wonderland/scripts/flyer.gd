extends AnimatableBody2D
## The Flyer — round 6's lane threat: a drifting critter riding an
## absolute-phase sine lane, the moving-platform idiom verbatim (public
## origin/amplitude/period, positioned analytically every physics frame
## from a pure physics-tick count — no clocks, no Timer nodes, no
## accumulating drift, so every flight is frame-exact at a fixed rate and
## reset() re-phases from zero). A physics body precisely so the
## fireball's body routing sees it (an Area2D critter would be invisible
## to fireballs); its dips are the stomp windows, its sweep the walking
## graze. Unlike the moving platform, sync_to_physics is OFF (the scene
## sets it): the platform's sync exists to carry riders smoothly, which
## a critter never has, and the synced body reverts out-of-step
## transform writes — the death flow's reset() teleports exactly that
## way (level.gd calls it from outside the physics step), so the flyer
## writes its lane like a static body instead. The critter contract is the Brambling's (the contract, not the
## file): group `critter`, `die()` (the squash/fade pop, shapes off) and
## `reset()` (revive at the lane's origin for the death flow), plus the
## Hurt Area2D poll with the geometric stomp read — a falling player
## whose capsule bottom is still above the centerline stomps (pop +
## bounce, no heart lost); every other touch costs a heart (i-frames
## apply). Fireballs kill it anytime and the ball is spent
## (scripts/fireball.gd's routing); death revives every critter at its
## spawn (scripts/level.gd), fall-outs never do.

# The player's capsule half-height (player.tscn) — the stomp reads the
# capsule bottom against the critter's centerline.
const PLAYER_HALF_HEIGHT := 16.0
# The wing-beat multiplier: the wings flutter this many times per lane
# cycle, reading the closed form's own phase — a pure function of the
# tick count, never a clock.
const FLUTTER := 6.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/flyer.png"

@export var amplitude := Vector2(55, 30)
@export var period := 4.2

# The anchored lane center — scripts and tests read this, never the
# moving position (level_flow pins placements against it).
var origin := Vector2.ZERO

var is_dead := false

var _ticks := 0
var _tick_delta := 1.0 / 60.0
var _pop_tween: Tween
var _painted: Texture2D
var _paint_checked := false

@onready var _body_shape: CollisionShape2D = $CollisionShape2D
@onready var _hurt: Area2D = $Hurt
@onready var _hurt_shape: CollisionShape2D = $Hurt/CollisionShape2D


func _ready() -> void:
	origin = position


func _physics_process(delta: float) -> void:
	if is_dead:
		return
	# The lane is a closed form of the physics tick count — the position
	# is assigned, never integrated, so no drift can accumulate and a
	# reset re-phases the whole flight from zero.
	_tick_delta = delta
	_ticks += 1
	position = lane_position(flight_time())
	queue_redraw()
	_poll_hurt()


func flight_time() -> float:
	# The closed form's time argument — the physics tick count over the
	# fixed tick rate, a pure function of the frame. The headless seam
	# for the frame-exact path pin (the hopper's squash_scale idiom).
	return float(_ticks) * _tick_delta


func lane_position(time: float) -> Vector2:
	# The analytic lane point at `time` — the same expression
	# _physics_process assigns the body from, the moving-platform
	# idiom verbatim.
	return origin + amplitude * sin(TAU * time / period)


func _poll_hurt() -> void:
	# The hurt circle (r 16 at local (0, -8)) reaches 12 px above the
	# body circle, so a falling player is always classified while still
	# falling — clipping the body can never zero the velocity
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
	# out. The corpse freezes mid-lane — the ticker stops with the
	# shapes, and reset() rewinds the flight to its origin phase.
	if is_dead:
		return
	is_dead = true
	Audio.play_critter_pop()
	_body_shape.set_deferred("disabled", true)
	_hurt_shape.set_deferred("disabled", true)
	if _pop_tween != null and _pop_tween.is_valid():
		_pop_tween.kill()
	_pop_tween = create_tween()
	_pop_tween.set_parallel(true)
	_pop_tween.tween_property(self, "scale", Vector2.ZERO, 0.18)
	_pop_tween.tween_property(self, "modulate:a", 0.0, 0.18)


func reset() -> void:
	# The death flow revives every critter at its spawn — alive,
	# visible, the flight re-phased from this frame (the origin-phase
	# behavior: the ticker rewinds to zero, so the lane starts over
	# exactly as it began). The Brambling's shape, grown for a critter
	# that leaves the ground: the whole lane position comes back, not
	# just an x.
	is_dead = false
	_ticks = 0
	position = origin
	scale = Vector2.ONE
	modulate.a = 1.0
	if _pop_tween != null and _pop_tween.is_valid():
		_pop_tween.kill()
	_body_shape.set_deferred("disabled", false)
	_hurt_shape.set_deferred("disabled", false)


func _draw() -> void:
	# The painterly critter language (brambling.gd): sage cascade, lit
	# crescent, deep-fern detail — and every variation reads the
	# critter's own position or the lane's analytic phase, never a wall
	# clock, never randf, so headless frames stay identical for a given
	# tick. The one motion term is the wing beat, and it reads the
	# closed form's own phase — the flight's argument, not a timer —
	# so the wings answer the lane, frame-exact.
	var phase := TAU * flight_time() / period
	var flap := sin(phase * FLUTTER)
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	# Round seed body: the sage cascade with a lit crescent.
	draw_circle(Vector2.ZERO, 8.0, Palette.SAGE_GREEN)
	draw_circle(Vector2(0.0, 2.5), 6.0, Palette.SAGE_DEEP)
	draw_circle(Vector2(-2.0, -3.0), 2.5, Palette.SAGE_GREEN.lerp(Palette.TUNIC_CREAM, 0.4))
	# Wings: deep-fern blades off the shoulders, beating on the lane
	# phase — the membrane below, the leading edge above, a lit joint
	# at the shoulder.
	for i in range(2):
		var side := -1.0 if i == 0 else 1.0
		var shoulder := Vector2(side * 2.5, -3.0)
		var angle := side * (0.55 + 0.3 * flap) - PI * 0.5
		var membrane := angle + side * 0.35
		draw_line(
			shoulder, shoulder + Vector2(cos(membrane), sin(membrane)) * 9.0, Palette.SAGE_DEEP, 3.0
		)
		draw_line(
			shoulder, shoulder + Vector2(cos(angle), sin(angle)) * 12.0, Palette.FERN_DEEP, 1.8
		)
		draw_circle(shoulder, 1.6, Palette.EMERALD_BRIGHT)
	# Antennae with tuft tips — the flyer's little crown.
	draw_line(Vector2(-1.5, -7.0), Vector2(-3.5, -11.0), Palette.FERN_DEEP, 1.2)
	draw_line(Vector2(1.5, -7.0), Vector2(3.5, -11.0), Palette.FERN_DEEP, 1.2)
	draw_circle(Vector2(-3.5, -11.0), 1.1, Palette.TUFT_YELLOW)
	draw_circle(Vector2(3.5, -11.0), 1.1, Palette.TUFT_YELLOW)
	# Moss specks on the back, position-locked (the painterly idiom —
	# the flyer moves deterministically, so the hash reads the position,
	# never time).
	for i in range(3):
		var h := _hash(global_position.x * 0.13 + global_position.y * 0.07 + float(i) * 2.7)
		draw_circle(Vector2(-4.0 + h * 8.0, 0.5 + h * 2.0), 1.0, Palette.TUFT_YELLOW)
	# Two eyes — the critter face stays (the outline sweep's one
	# exception).
	draw_circle(Vector2(-2.5, -1.5), 1.2, Palette.INK_DARK)
	draw_circle(Vector2(2.5, -1.5), 1.2, Palette.INK_DARK)


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — the painterly
	# idiom (hopper/leaf_ledge/terrain_visual), no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
