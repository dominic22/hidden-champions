extends SceneTree
## Headless test: the Long Meadow gauntlet (zone 9) — the finale chain:
## the lantern door opens, the elevator is caught from the ground at its
## low phase, the ride carries Lumi up to the high phase, the east hop
## lands on the crumbling finale ledge, Record9 is grabbed inside the
## crumble window, and the ledge sprint exits east onto the hill
## country's flat shelf — no completion (the Wonder Gate has moved to
## the Sunken Hollow's mouth, 8340; the finale crossing is
## test_hill_country's (m)).
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_gauntlet.gd

const GROUND_FLIGHT_Y := 476.0
const PLATFORM_FLIGHT_Y := 418.0
const FIREBALL_PATH := "res://scenes/wonders/fireball.tscn"
# (d) The gauntlet's exit shelf: EastGround2's flat spans 5900–6040 at
# top 500, so the run-out's honest landing reads on the floor at the
# stand line, west of the berm's foot.
const EXIT_FLAT_WEST_X := 5900.0
const EXIT_FLAT_EAST_X := 6040.0
const EXIT_FLAT_STAND_Y := 484.0  # the flat's 500 top minus the capsule half

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")
	var player: CharacterBody2D = level.get_node("Spawn/Player")
	var elevator: AnimatableBody2D = level.get_node("GauntletElevator")

	# (a) open the lantern door fast — four flight-line balls, in chain
	# order — then settle past its east face and catch the elevator at
	# its low phase: run east and jump, and the low top catches the arc.
	await _shoot_at(5150.0, GROUND_FLIGHT_Y)
	await _shoot_at(5260.0, GROUND_FLIGHT_Y)
	await _shoot_at(5340.0, PLATFORM_FLIGHT_Y)
	await _shoot_at(5440.0, GROUND_FLIGHT_Y)
	player.global_position = Vector2(5615.0, 484.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	while elevator.position.y < 450.0:
		await physics_frame
	Input.action_press("move_right")
	for i in range(4):
		await physics_frame
	Input.action_press("jump")
	await physics_frame
	for i in range(45):
		await physics_frame
		if player.is_on_floor():
			break
	Input.action_release("jump")
	Input.action_release("move_right")
	await physics_frame
	var low_top: float = elevator.position.y - 10.0
	_check(
		(
			player.is_on_floor()
			and absf(player.global_position.y - (low_top - 16.0)) < 3.0
			and player.global_position.x > 5650.0
			and player.global_position.x < 5750.0
		),
		(
			"(a) the low-phase elevator is caught from the ground (x=%.0f, y=%.0f)"
			% [player.global_position.x, player.global_position.y]
		)
	)

	# (b) ride the elevator up to its high phase, then hop east onto the
	# crumbling finale ledge — a standing start from the (a) landing spot:
	# the drift east sweeps Record9's pickup late in the descent, touching
	# down just past it, west of the ledge's midpoint.
	while elevator.position.y > 406.0:
		await physics_frame
	Input.action_press("move_right")
	Input.action_press("jump")
	await physics_frame
	for i in range(45):
		await physics_frame
		if player.is_on_floor():
			break
	Input.action_release("jump")
	Input.action_release("move_right")
	await physics_frame
	_check(
		(
			player.is_on_floor()
			and absf(player.global_position.y - 357.0) < 3.0
			and player.global_position.x > 5760.0
			and player.global_position.x < 5900.0
		),
		"(b) the high-phase hop lands on the crumbling ledge (x=%.0f)" % player.global_position.x
	)

	# (c) run east and grab Record9 — the landing arc already swept its
	# pickup, or the short sprint reaches it — inside the crumble window.
	Input.action_press("move_right")
	for i in range(30):
		await physics_frame
		if gs.records == 1:
			break
	Input.action_release("move_right")
	await physics_frame
	_check(
		gs.records == 1,
		"(c) Record9 is collected inside the crumble window (records=%d)" % gs.records
	)

	# (d) the sprint east exits the gauntlet: the run leaves the finale
	# ledge — the east lip's walk-off or the crumble's drop, whichever
	# comes first — and lands on EastGround2's flat shelf. The Wonder
	# Gate has moved to the Sunken Hollow's mouth (8340, band 8320–8360),
	# so the exit completes nothing: alive, on the floor, on the flat,
	# no completion (the finale crossing is test_hill_country's (m)).
	Input.action_press("move_right")
	var exit_guard := 0
	while exit_guard < 90:
		await physics_frame
		exit_guard += 1
		if (
			player.is_on_floor()
			and player.global_position.x > EXIT_FLAT_WEST_X
			and absf(player.global_position.y - EXIT_FLAT_STAND_Y) < 3.0
		):
			break
	Input.action_release("move_right")
	_check(
		(
			not gs.is_completed
			and player.is_on_floor()
			and gs.hearts == 3
			and player.global_position.x > EXIT_FLAT_WEST_X
			and player.global_position.x < EXIT_FLAT_EAST_X
			and absf(player.global_position.y - EXIT_FLAT_STAND_Y) < 3.0
		),
		(
			"(d) the ledge sprint exits east onto the flat shelf, alive and incomplete (x=%.0f, y=%.0f)"
			% [player.global_position.x, player.global_position.y]
		)
	)

	if _failures == 0:
		print("GAUNTLET PASS")
		quit(0)
	else:
		quit(1)


func _spawn_fireball(x: float, y: float) -> Area2D:
	var ball: Area2D = load(FIREBALL_PATH).instantiate()
	root.add_child(ball)
	ball.position = Vector2(x, y)
	return ball


func _shoot_at(x: float, y: float) -> void:
	var ball := _spawn_fireball(x, y)
	await _wait_spent(ball)


func _wait_spent(ball: Area2D) -> void:
	# A fireball ends on the first solid body, a torch area, or its
	# lifetime (1.2 s = 72 frames) — always within 90 frames.
	for i in range(90):
		await physics_frame
		if not is_instance_valid(ball):
			break


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
