extends Area2D
## The spore shot — the Spitter's lob: a one-heart hazard pellet on a
## deterministic parabola. The position is a closed form of the spawn
## point, the launch velocity and the physics tick count — assigned
## every physics frame, the flyer/moving-platform idiom, never
## integrated, so no drift can accumulate and every flight is
## frame-exact at a fixed fps. Contact with the player costs one heart
## (the standard take_damage knockback, i-frames apply — the shot
## pops on the body either way, a pellet is not a ghost); contact with
## any other solid (ground, wall, its own plant, another critter)
## pops it; a lifetime cap frees the rare lob over a void (the
## fireball's own _age pattern, physics-tick accumulation, not a
## clock). It is NOT torch-group and handles no areas: fireballs pass
## shots untouched — the way to stop the spitting is to kill the
## plant.

const GRAVITY := 1500.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/spore_shot.png"

@export var lifetime := 3.0

var _spawn := Vector2.ZERO
var _velocity := Vector2.ZERO
var _age := 0.0
var _ticks := 0
var _tick_delta := 1.0 / 60.0
var _painted: Texture2D
var _paint_checked := false


func _ready() -> void:
	body_entered.connect(_on_body_entered)


func launch(from: Vector2, velocity: Vector2) -> void:
	# The lob tick's recipe: the spawn point and the launch velocity
	# seed the closed form; the position starts there and is assigned
	# from the form every physics frame after.
	_spawn = from
	_velocity = velocity
	global_position = from


func _physics_process(delta: float) -> void:
	_tick_delta = delta
	_ticks += 1
	_age += delta
	if _age >= lifetime:
		queue_free()
		return
	global_position = shot_position(shot_time())
	queue_redraw()


func shot_time() -> float:
	# The closed form's time argument — the physics tick count over
	# the fixed tick rate, a pure function of the frame. The headless
	# seam for the frame-exact arc pin (the flyer's flight_time
	# idiom).
	return float(_ticks) * _tick_delta


func shot_position(time: float) -> Vector2:
	# The analytic arc point at `time` — the same expression
	# _physics_process assigns the position from.
	return Vector2(
		_spawn.x + _velocity.x * time, _spawn.y + _velocity.y * time + 0.5 * GRAVITY * time * time
	)


func spawn_point() -> Vector2:
	# The launch read — the headless seam for the arc pin.
	return _spawn


func launch_velocity() -> Vector2:
	# The launch read — the headless seam for the arc pin.
	return _velocity


func _on_body_entered(body: Node2D) -> void:
	# The player pays a heart (i-frames may silence the damage — the
	# pellet still pops); any other solid pops it. Areas are not
	# handled: the shot is not a torch and fireballs pass through it.
	if body.is_in_group("player"):
		body.take_damage(global_position.x)
	queue_free()


func _draw() -> void:
	# A little spore pellet in the painterly language: a tuft-yellow
	# core with a lit rim and deep-fern flecks — position-locked
	# hashes, never time, never randf, so headless frames stay
	# identical for a given position.
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	draw_circle(Vector2.ZERO, 5.0, Palette.SAGE_GREEN.lerp(Palette.TUFT_YELLOW, 0.5))
	draw_circle(Vector2.ZERO, 3.5, Palette.TUFT_YELLOW)
	draw_circle(Vector2(-1.5, -1.5), 1.4, Palette.EMERALD_BRIGHT)
	for i in range(2):
		var h := _hash(global_position.x * 0.13 + global_position.y * 0.07 + float(i) * 2.7)
		draw_circle(Vector2(-2.0 + h * 4.0, 1.0 + h * 2.0), 0.8, Palette.FERN_DEEP)


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — the painterly
	# idiom (hopper/flyer/terrain_visual), no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
