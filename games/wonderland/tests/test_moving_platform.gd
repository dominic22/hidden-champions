extends SceneTree
## Headless test: moving platforms (round 3) — the absolute-phase sine
## against an independent computation, the rider carry, and the rider
## staying aboard across a direction turn.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_moving_platform.gd

const GROUND_TOP := 250.0
const ANCHOR := Vector2(300.0, 200.0)

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# Ground below — a fallen rider lands on it, never out of the world.
	var ground := StaticBody2D.new()
	ground.position = Vector2(300.0, GROUND_TOP + 50.0)
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(600.0, 100.0)
	shape.shape = rect
	ground.add_child(shape)
	root.add_child(ground)

	var platform: AnimatableBody2D = (
		load("res://scenes/platforms/moving_platform.tscn").instantiate()
	)
	root.add_child(platform)
	platform.position = Vector2(300.0, 200.0)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	player.position = Vector2(60.0, GROUND_TOP - 16.0)

	# _ready — and with it the origin capture — runs on the platform's
	# first physics frame in the tree, not during add_child: settle before
	# reading the anchor (a frame-zero read returns the declared default).
	await physics_frame
	await physics_frame
	var amplitude: Vector2 = platform.amplitude
	var period: float = platform.period

	# (a) Determinism: after the settle + N frames the position matches
	# the sine computed independently in this test (within 2 px) around
	# the placed anchor — and the origin capture equals the placement.
	const SETTLE := 2
	const N := 45
	for i in range(N):
		await physics_frame
	var expected := ANCHOR + amplitude * sin(TAU * (float(SETTLE + N) / 60.0) / period)
	_check(
		(
			platform.origin.distance_to(ANCHOR) < 0.5
			and platform.global_position.distance_to(expected) <= 2.0
		),
		"(a) the platform follows the absolute-phase sine exactly"
	)

	# Bring the phase around so the carry window below has strong
	# displacement (a symmetric window nets zero by the sine's nature).
	for i in range(60):
		await physics_frame

	# (b) The carry: teleport the player on top, ride 60 frames — the
	# player moves with the platform and stays aboard.
	player.global_position = Vector2(platform.global_position.x, platform.global_position.y - 26.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	var start_x := player.global_position.x
	var carried := false
	for i in range(60):
		await physics_frame
		if player.is_on_floor():
			carried = true
	var drift: float = player.global_position.x - start_x
	var aboard_b: bool = (
		player.is_on_floor()
		and absf(player.global_position.x - platform.global_position.x) < 50.0
		and absf(player.global_position.y - (platform.global_position.y - 26.0)) < 3.0
	)
	_check(
		carried and absf(drift) > 15.0 and aboard_b,
		"(b) the rider is carried with the platform and stays aboard"
	)

	# (c) The rider stays aboard across a direction turn — 150 more frames
	# of riding (the half-period window always contains a turn).
	var aboard_c := true
	for i in range(150):
		await physics_frame
		if not player.is_on_floor():
			aboard_c = false
	var aboard_end: bool = (
		player.is_on_floor()
		and absf(player.global_position.x - platform.global_position.x) < 50.0
		and absf(player.global_position.y - (platform.global_position.y - 26.0)) < 3.0
	)
	_check(aboard_c and aboard_end, "(c) the rider stays aboard across a direction turn")

	if _failures == 0:
		print("MOVING PLATFORM PASS")
		quit(0)
	else:
		quit(1)


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
