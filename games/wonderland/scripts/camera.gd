extends Camera2D
## Chase camera tuned for the meadow run (E3). The camera rides as a rigid
## child of Lumi with position smoothing off, and only the look-ahead eases.
##
## Why rigid + no smoothing + physics-rate easing: 2D physics interpolation
## made the camera view and Lumi's sprite alternate phase alignment by a
## full physics step (measured ±3.8 px every other frame at ProMotion
## 120 Hz), and Camera2D smoothing chases the raw tick position, which
## wobbled her ±2–4 px against the world. With interpolation off
## (project.godot), camera, character and world all step in lockstep at the
## physics tick — she stays pinned on screen while the world scrolls, with
## no relative wobble. The look-ahead eases in _physics_process so it steps
## with everything else; easing per render frame would drift her against
## the view. The parallax depth stack (sky 0, clouds 0.12, far hills 0.2,
## near hills 0.4) lives in the level scene.

@export var look_ahead := 60.0
@export var look_speed := 3.0

var _current := 0.0

@onready var _player: CharacterBody2D = get_parent()


func _physics_process(delta: float) -> void:
	var target := float(_player.facing) * look_ahead
	# Exponential ease — frame-rate independent and never overshooting.
	_current = lerpf(_current, target, 1.0 - exp(-look_speed * delta))
	position = Vector2(_current, 0.0)
