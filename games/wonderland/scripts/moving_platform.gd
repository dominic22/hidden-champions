extends AnimatableBody2D
## A moving platform — round 3's deterministic carrier: an absolute-phase
## sine around its origin. No randomness, no clocks — the phase is a pure
## function of run time, so every ride is identical. The physics sync
## (AnimatableBody2D) carries riders along and across turns.

@export var amplitude := Vector2(55, 0)
@export var period := 5.0

# The anchored center — scripts and tests read this, never the moving
# position (level_flow pins placements against it).
var origin := Vector2.ZERO

var _time := 0.0


func _ready() -> void:
	origin = position


func _physics_process(delta: float) -> void:
	_time += delta
	position = origin + amplitude * sin(TAU * _time / period)
