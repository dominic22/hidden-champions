extends StaticBody2D
## A crumbling platform — round 3's timed-by-touch ledge: stand on it and
## it shakes for shake_time, then gives way (collision off, the ledge
## fades out) and after regen_time it re-forms, ready to crumble again.
## The whole cycle advances on physics ticks from the touch frame — no
## timers, no clocks — so every crumble is identical at a fixed fps.

enum State { IDLE, SHAKING, GONE, REGEN }

const WOBBLE_SPEED := 30.0
const WOBBLE_RANGE := 2.0
const FADE_RATE := 4.0

@export var shake_time := 0.8
@export var regen_time := 3.0

var is_gone := false

var _state: State = State.IDLE
var _state_time := 0.0
var _alpha := 1.0

@onready var _collision: CollisionShape2D = $CollisionShape2D
@onready var _visual: Node2D = $TerrainVisual
@onready var _touch: Area2D = $Touch


func _ready() -> void:
	_touch.body_entered.connect(_on_touch_body_entered)


func _on_touch_body_entered(body: Node2D) -> void:
	# Only a fresh, fully re-formed ledge starts a cycle — and only for
	# the player's feet.
	if _state != State.IDLE or not body.is_in_group("player"):
		return
	_state = State.SHAKING
	_state_time = 0.0
	Audio.play_rumble()


func _physics_process(delta: float) -> void:
	if _state == State.IDLE:
		return
	_state_time += delta
	match _state:
		State.SHAKING:
			# The wobble — deterministic, phased from the touch frame.
			_visual.position.x = sin(_state_time * WOBBLE_SPEED) * WOBBLE_RANGE
			if _state_time >= shake_time:
				_state = State.GONE
				_state_time = 0.0
				is_gone = true
				_collision.set_deferred("disabled", true)
				_visual.position.x = 0.0
		State.GONE:
			_alpha = maxf(0.0, _alpha - FADE_RATE * delta)
			_visual.modulate.a = _alpha
			if _state_time >= regen_time:
				_state = State.REGEN
		State.REGEN:
			_alpha = minf(1.0, _alpha + FADE_RATE * delta)
			_visual.modulate.a = _alpha
			# Solid only once whole again — the re-formed ledge fades back
			# in as a ghost, and its collision returns with its full
			# alpha, so the state read and the visual read agree.
			if _alpha >= 1.0:
				_state = State.IDLE
				is_gone = false
				_collision.set_deferred("disabled", false)
