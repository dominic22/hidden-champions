extends SceneTree
## Headless gamefeel tests for the player controller.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_player_movement.gd
## Physics is stepped deterministically via `await physics_frame`.

const GROUND_TOP := 250.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# A strip of ground: top edge at y=250, spanning x=-100..300.
	var ground := StaticBody2D.new()
	ground.position = Vector2(100.0, GROUND_TOP + 50.0)
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(400.0, 100.0)
	shape.shape = rect
	ground.add_child(shape)
	root.add_child(ground)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(100.0, GROUND_TOP - 16.0)
	root.add_child(player)
	await physics_frame
	await physics_frame

	# (a) run acceleration: holding move_right exceeds velocity.x 100 within 30 frames.
	Input.action_press("move_right")
	var ran := false
	for i in range(30):
		await physics_frame
		if player.velocity.x > 100.0:
			ran = true
			break
	Input.action_release("move_right")
	_check(ran, "(a) run acceleration reaches speed within 30 frames")

	# (b) jump from the ground.
	_settle(player, Vector2(100.0, GROUND_TOP - 16.0))
	Input.action_press("jump")
	await physics_frame
	await physics_frame
	Input.action_release("jump")
	await physics_frame
	_check(player.velocity.y < 0.0, "(b) jump from ground gives upward velocity")

	# (c) coyote time: walk off the ledge, wait 5 frames (~0.08 s), still jump.
	_settle(player, Vector2(100.0, GROUND_TOP - 16.0))
	Input.action_press("move_right")
	var guard := 0
	while player.is_on_floor() and guard < 200:
		await physics_frame
		guard += 1
	Input.action_release("move_right")
	# Airborne now: 5 more frames of fall, still inside the 0.12 s coyote window.
	for i in range(5):
		await physics_frame
	Input.action_press("jump")
	await physics_frame
	await physics_frame
	Input.action_release("jump")
	await physics_frame
	_check(player.velocity.y < 0.0, "(c) coyote jump fires 0.08 s after the ledge")

	# (d) jump buffer: press jump just before landing, jump fires on touch-down.
	# High drop: _settle's 60-frame cap cannot reach the floor from here, so
	# the guard loop below presses jump genuinely mid-air (~3 frames before
	# touchdown, inside the 0.15 s buffer window, coyote long expired).
	_settle(player, Vector2(100.0, -800.0))
	while GROUND_TOP - 16.0 - player.position.y > 60.0:
		await physics_frame
	Input.action_press("jump")
	await physics_frame
	Input.action_release("jump")
	var landed_guard := 0
	while not player.is_on_floor() and landed_guard < 20:
		await physics_frame
		landed_guard += 1
	await physics_frame
	await physics_frame
	_check(player.velocity.y < 0.0, "(d) buffered jump fires on landing")

	# (e) squash & stretch: the visual scale leaves 1:1 right after a jump.
	var visual: Node2D = player.get_node("LumiVisual")
	_settle(player, Vector2(100.0, GROUND_TOP - 16.0))
	for i in range(20):
		await physics_frame  # let any previous squash tween fully decay
	var scale_before := visual.scale
	Input.action_press("jump")
	await physics_frame
	await physics_frame
	Input.action_release("jump")
	await physics_frame
	_check(
		scale_before == Vector2.ONE and visual.scale != Vector2.ONE,
		"(e) jump stretches the visual away from 1:1 scale"
	)

	if _failures == 0:
		print("PLAYER MOVEMENT PASS")
		quit(0)
	else:
		quit(1)


func _settle(player: CharacterBody2D, pos: Vector2) -> void:
	# Reposition and wait for the player to come to rest on the ground.
	player.position = pos
	player.velocity = Vector2.ZERO
	for i in range(60):
		await physics_frame
		if player.is_on_floor():
			return
	# Falling starts in (d) — not reaching the floor here is fine.


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
