extends Camera2D
## Street → district → island zoom camera. Replaces the graybox
## player-child camera: zoom steps through three presets driven by the
## polled `zoom_out`/`zoom_in` actions (edge-detected in script — polled
## input is the determinism contract), eases with the frame-rate-independent
## exponential lerp (wonderland's camera idiom), rigidly follows Shiro at
## street/district (the wobble lesson: an eased follow drifts the character
## against the view), and retargets to the island center postcard at the
## island preset. While the zoom converges the position glides with it;
## converged states pin exactly.
##
## The street follow offset (0, -240) is the map design's framing contract
## (design.md §2/§12) — full shopfronts in frame, Shiro low.

const PRESET_COUNT := 3
const PRESET_ISLAND := 2

@export var street_zoom := 1.0
@export var district_zoom := 0.5
@export var island_zoom := 0.22
## The map design's street follow offset — full shopfronts in frame.
@export var follow_offset := Vector2(0.0, -240.0)
## The island postcard target (the world-rect center).
@export var island_center := Vector2(290.0, -50.0)
@export var shiro_path: NodePath
@export var zoom_speed := 4.0
@export var glide_speed := 3.0
## Zoom distance under which the preset is considered settled (the rigid
## follow / postcard pin takes over).
@export var settle_epsilon := 0.001

var preset := 0

var _prev_out := false
var _prev_in := false

@onready var _shiro: Node2D = get_node(shiro_path)


func _ready() -> void:
	zoom = _zoom_for(preset)


func _physics_process(delta: float) -> void:
	# Polled edge detection — one preset step per press, deterministic
	# under headless Input.action_press/release.
	var out_now := Input.is_action_pressed("zoom_out")
	var in_now := Input.is_action_pressed("zoom_in")
	if out_now and not _prev_out:
		preset = mini(preset + 1, PRESET_COUNT - 1)
	if in_now and not _prev_in:
		preset = maxi(preset - 1, 0)
	_prev_out = out_now
	_prev_in = in_now

	var target_zoom := _zoom_for(preset)
	zoom = zoom.lerp(target_zoom, 1.0 - exp(-zoom_speed * delta))

	var target_pos := (
		island_center if preset == PRESET_ISLAND else _shiro.global_position + follow_offset
	)
	if zoom.distance_to(target_zoom) > settle_epsilon:
		# Mid-transition: the view glides to the new framing alongside
		# the zoom ease.
		global_position = global_position.lerp(target_pos, 1.0 - exp(-glide_speed * delta))
	else:
		# Settled: rigid Shiro follow, or the pinned island postcard.
		global_position = target_pos


func _zoom_for(p: int) -> Vector2:
	var z: float = [street_zoom, district_zoom, island_zoom][p]
	return Vector2(z, z)
