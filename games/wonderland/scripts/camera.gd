extends Camera2D
## Chase camera tuned for the meadow run (E3). The camera rides as a rigid
## child of Lumi and only the look-ahead eases: Camera2D position smoothing
## chases the raw 60 Hz physics position, which fights 2D physics
## interpolation and made Lumi judder a couple of pixels each frame at the
## display's refresh rate (ProMotion 120 Hz) — measured as ±2–4 px
## oscillation while running. Rigid follow + interpolated physics keeps her
## pinned on screen while the world scrolls smoothly.
##
## The look-ahead itself eases the camera's local position rather than
## Camera2D.offset: the offset path is sampled at the physics tick under 2D
## interpolation, so while it eases (every walk start or turn) the view steps
## at 60 Hz against the interpolated character — a wobble of about half a
## physics step, visible on a 24 px tall sprite. A transform set per render
## frame rides the render-rate path instead. The parallax depth stack (sky 0,
## clouds 0.12, far hills 0.2, near hills 0.4) lives in the level scene.

@export var look_ahead := 60.0
@export var look_speed := 3.0

var _current := 0.0

@onready var _player: CharacterBody2D = get_parent()


func _process(delta: float) -> void:
	var target := float(_player.facing) * look_ahead
	# Exponential ease — frame-rate independent and never overshooting.
	_current = lerpf(_current, target, 1.0 - exp(-look_speed * delta))
	position = Vector2(_current, 0.0)
