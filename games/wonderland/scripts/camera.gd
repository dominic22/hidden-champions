extends Camera2D
## Chase camera tuned for the meadow run (E3): scene-level smoothing stays
## on, and a gentle look-ahead eases the view ahead of Lumi's facing so the
## road ahead opens up as she commits to a direction. The parallax depth
## stack (sky 0, clouds 0.12, far hills 0.2, near hills 0.4) lives in the
## level scene.

@export var look_ahead := 60.0
@export var look_speed := 3.0

var _current := 0.0

@onready var _player: CharacterBody2D = get_parent()


func _process(delta: float) -> void:
	var target := float(_player.facing) * look_ahead
	# Exponential ease — frame-rate independent and never overshooting.
	_current = lerpf(_current, target, 1.0 - exp(-look_speed * delta))
	offset = Vector2(_current, 0.0)
