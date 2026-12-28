extends SceneTree
## Headless test: the round-4 duck — the crouch action, the really
## shrinking capsule, duck-walking, the stand-up gate under a low ceiling,
## the buffered-jump interplay, the crouch muzzle, and the completion lock.
## The momentum slide's checks (l)–(t) land with the slide task.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_crouch_slide.gd
## Physics is stepped deterministically via `await physics_frame`.

const GROUND_TOP := 250.0
const CEILING_BOTTOM := 226.0  # 24 px gap above the ground — crouch-only
const CEILING_WEST := 100.0
const CEILING_EAST := 300.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# A strip of ground and one low ceiling 24 px above it (x 100…300) —
	# the plan probe's synthetic geometry: the standing capsule needs 32 px,
	# the crouch capsule 20 px, so the gap is crouch-only.
	var ground := StaticBody2D.new()
	ground.position = Vector2(400.0, GROUND_TOP + 50.0)
	var gshape := CollisionShape2D.new()
	var grect := RectangleShape2D.new()
	grect.size = Vector2(1200.0, 100.0)
	gshape.shape = grect
	ground.add_child(gshape)
	root.add_child(ground)

	var ceiling := StaticBody2D.new()
	ceiling.position = Vector2((CEILING_WEST + CEILING_EAST) / 2.0, CEILING_BOTTOM - 10.0)
	var cshape := CollisionShape2D.new()
	var crect := RectangleShape2D.new()
	crect.size = Vector2(CEILING_EAST - CEILING_WEST, 20.0)
	cshape.shape = crect
	ceiling.add_child(cshape)
	root.add_child(ceiling)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(50.0, GROUND_TOP - 16.0)
	root.add_child(player)
	await physics_frame
	await physics_frame
	var gs: Node = root.get_node("GameState")

	# (a) pressing crouch at rest ducks in place — capsule shrunk, feet
	# planted, no origin pop.
	Input.action_press("crouch")
	for i in range(3):
		await physics_frame
	_check(
		(
			player.is_crouched
			and player.is_on_floor()
			and absf(player.position.y - (GROUND_TOP - 16.0)) < 0.51
		),
		"(a) crouch at rest ducks in place (no y pop)"
	)

	# (d) duck-walk caps at crouch_speed.
	Input.action_press("move_right")
	for i in range(12):
		await physics_frame
	_check(
		absf(player.velocity.x - player.crouch_speed) <= 0.5,
		"(d) duck-walk caps at crouch_speed (%.2f)" % player.velocity.x
	)
	Input.action_release("move_right")

	# (e) releasing in the open stands back up — no pop.
	Input.action_release("crouch")
	for i in range(4):
		await physics_frame
	_check(
		(
			not player.is_crouched
			and player.is_on_floor()
			and absf(player.position.y - (GROUND_TOP - 16.0)) < 0.51
		),
		"(e) releasing in the open stands (no pop)"
	)

	# (b) standing, the run east stalls at the ceiling's west edge — the
	# full capsule cannot enter the 24 px gap.
	Input.action_press("move_right")
	var guard := 0
	while player.position.x < CEILING_WEST - 10.5 and guard < 150:
		await physics_frame
		guard += 1
	var stall_x := player.position.x
	for i in range(10):
		await physics_frame
	_check(
		absf(player.position.x - stall_x) < 1.5 and player.position.x < CEILING_WEST,
		"(b) standing capsule stalls at the gap's west edge (x=%.2f)" % player.position.x
	)

	# (c) the continuous pass: ducking shrinks the capsule and the walk
	# continues under the gap (move_right still held from (b)).
	Input.action_press("crouch")
	guard = 0
	while player.position.x < CEILING_EAST + 20.0 and guard < 200:
		await physics_frame
		guard += 1
	Input.action_release("move_right")
	_check(
		player.is_crouched and player.position.x > CEILING_EAST,
		"(c) crouch capsule walks under the 24 px gap (x=%.2f)" % player.position.x
	)

	# (f) releasing under the ceiling stays ducked — the stand-up gate is
	# blocked, so Down's release is held in reserve until she walks out.
	_settle(player, Vector2(200.0, GROUND_TOP - 16.0))
	Input.action_release("crouch")
	for i in range(6):
		await physics_frame
	_check(player.is_crouched, "(f) releasing under the ceiling stays ducked")

	# (g) walking out from under the ceiling auto-stands.
	Input.action_press("move_right")
	guard = 0
	while player.is_crouched and guard < 200:
		await physics_frame
		guard += 1
	Input.action_release("move_right")
	_check(
		not player.is_crouched and player.position.x > CEILING_EAST,
		"(g) walking out auto-stands (x=%.2f)" % player.position.x
	)

	# (h) a buffered jump while ducked in the open stands first, then jumps.
	_settle(player, Vector2(50.0, GROUND_TOP - 16.0))
	Input.action_press("crouch")
	for i in range(3):
		await physics_frame
	Input.action_press("jump")
	await physics_frame
	await physics_frame
	Input.action_release("jump")
	await physics_frame
	_check(
		not player.is_crouched and player.velocity.y < 0.0,
		"(h) jumping while ducked in the open stands and jumps"
	)
	Input.action_release("crouch")

	# (i) a buffered jump while ducked under the ceiling does nothing — no
	# rise, stays ducked, the buffer consumed (no delayed surprise jump).
	_settle(player, Vector2(50.0, GROUND_TOP - 16.0))
	Input.action_press("crouch")
	for i in range(3):
		await physics_frame
	player.position = Vector2(200.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("jump")
	await physics_frame
	await physics_frame
	Input.action_release("jump")
	for i in range(12):
		await physics_frame
	_check(
		player.is_crouched and player.is_on_floor() and player.velocity.y >= -1.0,
		"(i) jumping while ducked under the ceiling is consumed, no rise"
	)

	# (j) with Embers, a ducked fireball spawns at the crouch muzzle — level
	# with the small capsule, so it threads the low gap instead of spawning
	# inside the ceiling's edge.
	gs.start_wonder(&"embers")
	await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	await physics_frame
	var balls := get_nodes_in_group("fireball")
	var muzzle_ok := false
	var ball: Area2D = null
	if balls.size() == 1:
		ball = balls[0]
		muzzle_ok = (
			ball.direction.x > 0.0
			and absf(ball.position.y - player.position.y) < 4.0
			and ball.position.x - player.position.x > 8.0
			and ball.position.x - player.position.x < 30.0
		)
	for i in range(35):
		await physics_frame
	_check(
		(
			balls.size() == 1
			and muzzle_ok
			and is_instance_valid(ball)
			and ball.position.x > CEILING_EAST
		),
		(
			"(j) a ducked fireball spawns at the crouch muzzle and threads the low gap (x=%.2f)"
			% (ball.position.x if is_instance_valid(ball) else -1.0)
		)
	)

	# (k) the completion lock stands a ducked Lumi (a held Down cannot keep
	# her low once input locks), and crouch still ducks after a run reset.
	player.position = Vector2(50.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	gs.complete_level()
	for i in range(5):
		await physics_frame
	var lock_stood: bool = not player.is_crouched
	Input.action_release("crouch")
	gs.reset_run()
	for i in range(3):
		await physics_frame
	Input.action_press("crouch")
	for i in range(3):
		await physics_frame
	_check(
		lock_stood and player.is_crouched,
		"(k) the completion lock stands a ducked Lumi, and crouch still ducks after reset_run()"
	)
	Input.action_release("crouch")

	if _failures == 0:
		print("CROUCH SLIDE PASS")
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


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
