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

	# (l) a crouch press at run speed slides — the entry keeps momentum.
	# The same continuous run then feeds (m) and (n): friction decays the
	# slide into a duck, and the full stop honors v²/2f.
	_settle(player, Vector2(50.0, GROUND_TOP - 16.0))
	Input.action_press("move_right")
	for i in range(12):
		await physics_frame
	Input.action_press("crouch")
	var slide_start := player.position.x
	await physics_frame
	await physics_frame
	_check(
		player.is_sliding and player.is_crouched and absf(player.velocity.x) > 200.0,
		"(l) a crouch press at run speed slides (entry keeps momentum)"
	)

	# (m) the slide decays by friction into a duck.
	guard = 0
	while player.is_sliding and guard < 90:
		await physics_frame
		guard += 1
	_check(
		(
			not player.is_sliding
			and player.is_crouched
			and absf(player.velocity.x) < player.slide_stop_speed + 1.0
		),
		"(m) the slide decays by friction into a duck (Down held)"
	)

	# (n) the slide distance honors v²/2f (70–110 px from 230 at 300) —
	# measured at the drop, before any duck-walk can add distance.
	var drop_x := player.position.x
	_check(
		drop_x - slide_start > 70.0 and drop_x - slide_start < 110.0,
		"(n) the slide distance honors v²/2f (traveled %.2f px)" % (drop_x - slide_start)
	)
	Input.action_release("move_right")
	Input.action_release("crouch")

	# (o) releasing mid-slide stands and stops at the normal deceleration.
	_settle(player, Vector2(400.0, GROUND_TOP - 16.0))
	Input.action_press("move_right")
	for i in range(12):
		await physics_frame
	Input.action_press("crouch")
	for i in range(6):
		await physics_frame
	Input.action_release("crouch")
	Input.action_release("move_right")
	await physics_frame
	await physics_frame
	var stood_mid: bool = not player.is_crouched and not player.is_sliding
	var stop_start := player.position.x
	guard = 0
	while absf(player.velocity.x) > 0.5 and guard < 30:
		await physics_frame
		guard += 1
	_check(
		stood_mid and player.position.x - stop_start < 14.0,
		(
			"(o) releasing mid-slide stands and stops at the normal deceleration (%.2f px)"
			% (player.position.x - stop_start)
		)
	)

	# (p) a jump out of a slide keeps its horizontal momentum at the apex.
	_settle(player, Vector2(400.0, GROUND_TOP - 16.0))
	Input.action_press("move_right")
	for i in range(12):
		await physics_frame
	Input.action_press("crouch")
	for i in range(6):
		await physics_frame
	Input.action_press("jump")
	await physics_frame
	await physics_frame
	Input.action_release("jump")
	guard = 0
	while player.velocity.y < -20.0 and guard < 40:
		await physics_frame
		guard += 1
	_check(
		not player.is_crouched and player.velocity.x > 100.0,
		"(p) a jump out of a slide keeps horizontal momentum at the apex"
	)
	Input.action_release("crouch")
	Input.action_release("move_right")

	# (q) sliding off a ledge ends in a normal standing fall, coyote intact.
	_settle(player, Vector2(900.0, GROUND_TOP - 16.0))
	Input.action_press("move_right")
	for i in range(12):
		await physics_frame
	Input.action_press("crouch")
	guard = 0
	while player.is_on_floor() and guard < 90:
		await physics_frame
		guard += 1
	for i in range(3):
		await physics_frame
	var fell_standing: bool = not player.is_crouched and not player.is_on_floor()
	Input.action_press("jump")
	await physics_frame
	await physics_frame
	Input.action_release("jump")
	await physics_frame
	_check(
		fell_standing and player.velocity.y < 0.0,
		"(q) sliding off a ledge ends in a standing fall, coyote intact"
	)
	Input.action_release("crouch")
	Input.action_release("move_right")

	# (r) landing at ≥ slide_entry_speed with Down held re-enters a slide.
	# The drop lands east of the ceiling — open ground for the touchdown.
	Input.action_press("move_right")
	Input.action_press("crouch")
	player.position = Vector2(500.0, -200.0)
	player.velocity = Vector2.ZERO
	guard = 0
	while not player.is_on_floor() and guard < 90:
		await physics_frame
		guard += 1
	for i in range(2):
		await physics_frame
	_check(
		player.is_sliding and player.is_crouched,
		"(r) landing at speed with Down held re-enters a slide"
	)
	Input.action_release("move_right")
	Input.action_release("crouch")

	# (s) determinism: the same slide twice from the same state stops
	# frame-exact identically.
	var slide_a: float = await _run_one_slide(player)
	var slide_b: float = await _run_one_slide(player)
	_check(
		absf(slide_a - slide_b) <= 0.01,
		"(s) the same slide twice stops frame-exact identically (%.4f vs %.4f)" % [slide_a, slide_b]
	)

	# (t) with Strength, a slide into a boulder shoves it without sticking.
	gs.start_wonder(&"strength")
	var boulder: RigidBody2D = load("res://scenes/puzzle/boulder.tscn").instantiate()
	boulder.position = Vector2(396.0, GROUND_TOP - 16.0)
	root.add_child(boulder)
	await physics_frame
	await physics_frame
	_settle(player, Vector2(320.0, GROUND_TOP - 16.0))
	Input.action_press("move_right")
	for i in range(12):
		await physics_frame
	Input.action_press("crouch")
	for i in range(40):
		await physics_frame
	var shoved := boulder.global_position.x - 396.0
	_check(
		shoved >= 20.0 and not player.is_sliding and player.is_on_floor(),
		"(t) a Strength slide into the boulder shoves it cleanly (moved %.2f px)" % shoved
	)
	Input.action_release("crouch")
	Input.action_release("move_right")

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


func _run_one_slide(player: CharacterBody2D) -> float:
	# One full slide from a fixed state — (s)'s determinism probe: settle
	# west of the ceiling, rest, run up, press crouch, wait out the
	# friction. Returns the distance from the press to the full stop.
	_settle(player, Vector2(50.0, GROUND_TOP - 16.0))
	Input.action_release("crouch")
	Input.action_release("move_right")
	for i in range(6):
		await physics_frame
	Input.action_press("move_right")
	for i in range(12):
		await physics_frame
	Input.action_press("crouch")
	var start_x := player.position.x
	var slide_guard := 0
	while (player.is_sliding or absf(player.velocity.x) > 0.5) and slide_guard < 90:
		await physics_frame
		slide_guard += 1
	Input.action_release("move_right")
	Input.action_release("crouch")
	await physics_frame
	return player.position.x - start_x


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
