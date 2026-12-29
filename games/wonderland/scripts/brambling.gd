extends CharacterBody2D
## The Brambling — round 3's one enemy kind: a mossy, thorn-crowned
## waddler patrolling a fixed beat around its spawn. Two kill verbs — a
## fireball (the ball is spent on the kill, no pierce) and the stomp
## (falling onto its head bounces the player and pops it). Touching its
## body otherwise costs a heart; i-frames apply. Death revives every
## critter at its spawn (scripts/level.gd); fall-outs never do.

const GRAVITY := 1500.0
# The player's capsule half-height (player.tscn) — the stomp reads the
# capsule bottom against the critter's centerline.
const PLAYER_HALF_HEIGHT := 16.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/brambling.png"

@export var speed := 60.0
@export var patrol_half := 60.0

var is_dead := false

var _spawn_x := 0.0
var _dir := 1
var _time := 0.0
var _pop_tween: Tween
var _painted: Texture2D
var _paint_checked := false

@onready var _body_shape: CollisionShape2D = $CollisionShape2D
@onready var _hurt: Area2D = $Hurt
@onready var _hurt_shape: CollisionShape2D = $Hurt/CollisionShape2D


func _ready() -> void:
	_spawn_x = global_position.x


func _physics_process(delta: float) -> void:
	if is_dead:
		return
	_time += delta
	if not is_on_floor():
		velocity.y += GRAVITY * delta
	velocity.x = _dir * speed
	move_and_slide()
	# Patrol: flip at the bounds or a wall.
	if is_on_wall() or absf(global_position.x - _spawn_x) >= patrol_half:
		_dir = -_dir
	_poll_hurt()


func _poll_hurt() -> void:
	# The hurt circle (r 16 at local (0, -8)) reaches 12 px above the body
	# circle, so a falling player is always classified while still falling
	# — landing on the body can never zero the velocity condition first.
	for body in _hurt.get_overlapping_bodies():
		if not body.is_in_group("player"):
			continue
		# Stomp-before-damage: falling AND the capsule bottom still above
		# the critter's centerline is a head stomp — pop + bounce, no
		# heart lost. The stomp branch needs no i-frames; every other
		# overlap is a touch (i-frames apply).
		var capsule_bottom: float = body.global_position.y + PLAYER_HALF_HEIGHT
		if body.velocity.y > 0.0 and capsule_bottom < global_position.y:
			die()
			body.stomp_bounce()
			return
		body.take_damage(global_position.x)
		return


func die() -> void:
	# Both kill verbs share this: the pop cue, shapes off, shrink+fade out.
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
	# The death flow revives every critter at its spawn — alive, upright,
	# patrolling, fully visible. Fall-outs never reset critters.
	is_dead = false
	global_position.x = _spawn_x
	_dir = 1
	scale = Vector2.ONE
	modulate.a = 1.0
	if _pop_tween != null and _pop_tween.is_valid():
		_pop_tween.kill()
	_body_shape.set_deferred("disabled", false)
	_hurt_shape.set_deferred("disabled", false)


func _draw() -> void:
	# Waddle bob phase-locked to the critter's own x — no time wobble, so
	# headless frames stay identical for a given position.
	var bob := sin(global_position.x * 0.3) * 1.5
	var up := Vector2(0.0, -bob)
	if _paint() != null:
		PAINTED.draw_centered(self, _painted, up)
		var blink := 1.0 if sin(_time * 2.2) < 0.85 else 0.2
		if blink < 1.0:
			draw_circle(up + Vector2(-3.5, -1.0), 1.8, Palette.SAGE_GREEN)
			draw_circle(up + Vector2(3.5, -1.0), 1.8, Palette.SAGE_GREEN)
		return
	# Mossy round body: sage cascade with a lit crescent.
	draw_circle(up, 12.0, Palette.SAGE_GREEN)
	draw_circle(up + Vector2(0.0, 3.0), 9.0, Palette.SAGE_DEEP)
	draw_circle(up + Vector2(-3.5, -4.5), 4.0, Palette.SAGE_GREEN.lerp(Palette.TUNIC_CREAM, 0.4))
	# Dark thorn spikes around the crown — deep fern, dark vegetation not ink.
	for i in range(5):
		var angle := -PI * 0.5 + (-0.7 + 0.35 * i)
		var dir := Vector2(cos(angle), sin(angle))
		draw_line(up + dir * 9.0, up + dir * 14.0, Palette.FERN_DEEP, 2.0)
	# Two eyes with a deterministic blink — a slow sine, no randomness.
	var blink := 1.0 if sin(_time * 2.2) < 0.85 else 0.2
	draw_circle(up + Vector2(-3.5, -1.0), 1.6 * blink, Palette.INK_DARK)
	draw_circle(up + Vector2(3.5, -1.0), 1.6 * blink, Palette.INK_DARK)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
