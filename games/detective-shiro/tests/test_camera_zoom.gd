extends SceneTree
## Headless test: the street → district → island zoom camera — preset
## stepping and clamping, exponential convergence within 120 physics
## frames, the island postcard retarget, rigid street follow with the
## (0, -240) design offset, and the island layer's reveal cross-fade.
## Run: godot --headless --path games/detective-shiro --fixed-fps 60
##      -s res://tests/test_camera_zoom.gd

const CONVERGE_FRAMES := 120
const ZOOM_EPSILON := 0.01

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var town: Node2D = load("res://scenes/town/soramachi_slice.tscn").instantiate()
	root.add_child(town)
	await physics_frame
	var shiro: CharacterBody2D = town.get_node("Shiro")
	var camera: Camera2D = town.get_node("TownCamera")
	var island: Node2D = town.get_node("IslandLayer")
	var follow: Vector2 = camera.follow_offset
	var island_center: Vector2 = camera.island_center

	# (a) Initial state: street preset, camera on Shiro + the design's
	# street offset, painting fully hidden.
	_check(
		camera.zoom.distance_to(Vector2(camera.street_zoom, camera.street_zoom)) < 0.001,
		"(a) camera starts at the street preset zoom"
	)
	_check(
		camera.global_position == shiro.global_position + follow,
		"(a) street camera rests on Shiro + the (0,-240) design offset"
	)
	_check(
		(island.call("reveal_alpha") as float) <= 0.001,
		"(a) island layer starts fully hidden at street zoom"
	)

	# (b) zoom_out twice → island preset within 120 physics frames; the
	# camera retargets to the island center and the painting reveals.
	await _step(camera, "zoom_out")
	await _step(camera, "zoom_out")
	var settled := await _converge(camera, Vector2(camera.island_zoom, camera.island_zoom))
	_check(
		settled,
		"(b) two zoom_out presses converge to the island preset within %d frames" % CONVERGE_FRAMES
	)
	_check(
		camera.global_position.distance_to(island_center) < 0.01,
		"(b) island preset retargets the camera to the island center"
	)
	_check(
		(island.call("reveal_alpha") as float) > 0.9,
		"(b) island layer reveals past 0.9 alpha at the island preset"
	)
	# The postcard pin: Shiro moving under the island view must not wobble it.
	shiro.position = Vector2(-500.0, 300.0)
	await physics_frame
	await physics_frame
	_check(
		camera.global_position.distance_to(island_center) < 0.01,
		"(b) island postcard stays pinned while Shiro moves"
	)

	# (c) zoom_in once → district: converges and rigidly follows Shiro
	# (not the island center).
	await _step(camera, "zoom_in")
	settled = await _converge(camera, Vector2(camera.district_zoom, camera.district_zoom))
	_check(settled, "(c) zoom_in returns from island to the district preset")
	_check(
		camera.zoom.distance_to(Vector2(camera.district_zoom, camera.district_zoom)) < ZOOM_EPSILON,
		"(c) district preset holds the district zoom"
	)
	_check(
		camera.global_position == shiro.global_position + follow,
		"(c) district preset rigidly follows Shiro + offset (not the island center)"
	)

	# (d) zoom_in once more → street: the painting fully fades back out.
	await _step(camera, "zoom_in")
	settled = await _converge(camera, Vector2(camera.street_zoom, camera.street_zoom))
	_check(settled, "(d) zoom_in returns to the street preset")
	_check(
		camera.global_position == shiro.global_position + follow,
		"(d) street preset rigidly follows Shiro + offset"
	)
	_check(
		(island.call("reveal_alpha") as float) <= 0.01,
		"(d) island layer fades back out at street zoom"
	)

	# (e) Clamping: extra presses pin at the ends of the preset ladder.
	await _step(camera, "zoom_in")
	await _step(camera, "zoom_in")
	await _step(camera, "zoom_in")
	_check(camera.preset == 0, "(e) zoom_in clamps at the street preset")
	for i in range(6):
		await _step(camera, "zoom_out")
	_check(camera.preset == 2, "(e) zoom_out clamps at the island preset")
	# Back to street and settled for the rigid-follow check.
	await _step(camera, "zoom_in")
	await _step(camera, "zoom_in")
	_check(camera.preset == 0, "(e) two zoom_in presses return to street")
	settled = await _converge(camera, Vector2(camera.street_zoom, camera.street_zoom))
	_check(settled, "(e) street preset re-settles after the ladder walk")

	# (f) Street rigid follow: Shiro teleports, the camera is exactly on
	# him + offset the very next physics frame (no eased chase).
	shiro.position = Vector2(400.0, 100.0)
	await physics_frame
	_check(
		camera.global_position == Vector2(400.0, 100.0) + follow,
		"(f) street follow is rigid — exact equality one frame after a teleport"
	)

	if _failures == 0:
		print("CAMERA PASS")
		quit(0)
	else:
		quit(1)


## One faithful key press: press, let the physics step register the edge,
## release, let the next physics step register the release — so
## consecutive presses never read as one held key.
func _step(_camera: Camera2D, action: String) -> void:
	Input.action_press(action)
	await physics_frame
	Input.action_release(action)
	await physics_frame


## Await convergence up to CONVERGE_FRAMES; true when the zoom settled.
func _converge(camera: Camera2D, target: Vector2) -> bool:
	for i in range(CONVERGE_FRAMES):
		await physics_frame
		if camera.zoom.distance_to(target) < 0.001:
			return true
	return camera.zoom.distance_to(target) < 0.001


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
