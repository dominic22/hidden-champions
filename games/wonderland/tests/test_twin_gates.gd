extends SceneTree
## Headless test: the Twin Gates puzzle (zone 7) — the thorn gate blocks the
## way until a fireball burns it, the boulder needs Strength to reach the
## plinth, the plinth raises the vine gate, and the player runs through.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_twin_gates.gd

const GROUND_TOP := 500.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame

	var player: CharacterBody2D = level.get_node("Spawn/Player")
	var gs: Node = root.get_node("GameState")
	var thorn: StaticBody2D = level.get_node("TwinGates/ThornGate")
	var boulder: RigidBody2D = level.get_node("TwinGates/Boulder")
	var plinth: Area2D = level.get_node("TwinGates/Plinth")
	var vine: StaticBody2D = level.get_node("TwinGates/VineGate")

	# (a) the unburned thorn gate blocks eastward movement.
	player.global_position = Vector2(4420.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("move_right")
	for i in range(60):
		await physics_frame
	Input.action_release("move_right")
	_check(
		player.global_position.x < 4480.0,
		"(a) the thorn gate blocks the path (x=%.0f)" % player.global_position.x
	)

	# (b) one fireball on the flight line burns the thorn gate open.
	var ball: Area2D = load("res://scenes/wonders/fireball.tscn").instantiate()
	root.add_child(ball)
	ball.global_position = Vector2(4400.0, 476.0)
	for i in range(50):
		await physics_frame
	_check(
		thorn.is_burned and thorn.get_node("CollisionShape2D").disabled,
		"(b) a fireball burns the thorn gate open"
	)

	# (c) without Strength, 60 frames of contact barely budges the boulder.
	player.global_position = Vector2(boulder.global_position.x - 30.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	var start_x := boulder.global_position.x
	Input.action_press("move_right")
	for i in range(60):
		await physics_frame
	Input.action_release("move_right")
	var crept := boulder.global_position.x - start_x
	_check(crept < 8.0, "(c) no-strength nudge stays under 8 px (moved %.2f)" % crept)

	# (d) with Strength, the push advances the boulder east.
	gs.start_wonder(&"strength", 30.0)
	var start_x2 := boulder.global_position.x
	Input.action_press("move_right")
	for i in range(60):
		await physics_frame
	Input.action_release("move_right")
	gs.end_wonder()
	var pushed := boulder.global_position.x - start_x2
	_check(pushed > 40.0, "(d) strength push advances the boulder (%.0f px)" % pushed)

	# (e) the boulder resting on the plinth opens the vine gate.
	boulder.linear_velocity = Vector2.ZERO
	boulder.global_position = plinth.global_position + Vector2(0.0, -6.0)
	for i in range(5):
		await physics_frame
	_check(
		vine.is_open and vine.get_node("CollisionShape2D").disabled,
		"(e) plinth solves and the vine gate opens"
	)

	# (f) the player runs east through both open gates — a hop over the
	# resting boulder, then past the open vine gate (Record7's clearing).
	player.global_position = Vector2(4800.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("move_right")
	for i in range(9):
		await physics_frame
	Input.action_press("jump")
	await physics_frame
	for i in range(60):
		await physics_frame
		if player.is_on_floor():
			break
	Input.action_release("jump")
	for i in range(60):
		await physics_frame
	Input.action_release("move_right")
	_check(
		player.global_position.x > 5010.0,
		"(f) the player passes through both open gates (x=%.0f)" % player.global_position.x
	)

	if _failures == 0:
		print("TWIN GATES PASS")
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
