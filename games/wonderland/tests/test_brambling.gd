extends SceneTree
## Headless test: the Brambling (round 3) — patrol turn-around, the
## touch damage with knockback, the fireball kill (ball spent), the dead
## critter's silence, the stomp kill with its bounce, and the rising touch
## that is NOT a stomp.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_brambling.gd

const GROUND_TOP := 250.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# A strip of ground: top edge at y=250, spanning x=-100..500.
	var ground := StaticBody2D.new()
	ground.position = Vector2(200.0, GROUND_TOP + 50.0)
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(600.0, 100.0)
	shape.shape = rect
	ground.add_child(shape)
	root.add_child(ground)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	player.position = Vector2(60.0, GROUND_TOP - 16.0)

	var critter: CharacterBody2D = load("res://scenes/critters/brambling.tscn").instantiate()
	critter.patrol_half = 30.0
	root.add_child(critter)
	critter.position = Vector2(200.0, GROUND_TOP - 12.0)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")
	var spawn_x: float = critter.global_position.x

	# (a) Patrol: it moves and turns around within its bounds.
	var lo := spawn_x
	var hi := spawn_x
	for i in range(120):
		await physics_frame
		lo = minf(lo, critter.global_position.x)
		hi = maxf(hi, critter.global_position.x)
	_check(
		(hi - lo) >= 10.0 and lo >= spawn_x - 32.0 and hi <= spawn_x + 32.0,
		"(a) the critter patrols and turns around within its bounds"
	)

	# (b) Walking into it on the ground: one heart plus westward knockback
	# — the not-a-stomp case (capsule bottom below the centerline).
	critter.reset()
	gs.restore_hearts()
	player.global_position = Vector2(150.0, GROUND_TOP - 16.0)
	await physics_frame
	Input.action_press("move_right")
	var hit := false
	for i in range(120):
		await physics_frame
		if gs.hearts == 2:
			hit = true
			break
	Input.action_release("move_right")
	_check(
		hit and gs.hearts == 2 and player.velocity.x < 0.0,
		"(b) a ground touch costs a heart and knocks back west"
	)

	# (c) A fireball kills it and the ball is spent (no pierce).
	critter.reset()
	gs.restore_hearts()
	player.global_position = Vector2(60.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	for i in range(10):
		await physics_frame
		if player.is_on_floor():
			break
	gs.start_wonder(&"embers")
	await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	var killed := false
	for i in range(45):
		await physics_frame
		if critter.is_dead:
			killed = true
			break
	# The ball's queue_free is deferred — one frame later it is truly gone.
	await physics_frame
	_check(
		killed and get_nodes_in_group("fireball").is_empty(),
		"(c) a fireball kills the critter and the ball is freed"
	)

	# (d) The dead critter no longer damages — walk over the spot.
	gs.restore_hearts()
	player.global_position = Vector2(150.0, GROUND_TOP - 16.0)
	await physics_frame
	Input.action_press("move_right")
	for i in range(70):
		await physics_frame
	Input.action_release("move_right")
	_check(gs.hearts == 3 and critter.is_dead, "(d) the dead critter costs nothing to walk over")

	# (e) The stomp: fall onto it — critter dead, no heart lost, the
	# player bounced up (a misclassification would have cost a heart).
	critter.reset()
	gs.restore_hearts()
	player.global_position = Vector2(critter.global_position.x, 190.0)
	player.velocity.y = 100.0
	var stomped := false
	for i in range(30):
		await physics_frame
		if critter.is_dead:
			stomped = true
			break
	await physics_frame
	_check(
		stomped and gs.hearts == 3 and player.velocity.y < 0.0,
		"(e) a stomp kills without a heart and bounces the player up"
	)

	# (f) A rising touch is NOT a stomp: heart lost, critter alive.
	critter.reset()
	gs.restore_hearts()
	player.global_position = Vector2(critter.global_position.x, 210.0)
	player.velocity.y = -450.0
	var hurt := false
	for i in range(10):
		await physics_frame
		if gs.hearts == 2:
			hurt = true
			break
	_check(
		hurt and gs.hearts == 2 and not critter.is_dead,
		"(f) a rising touch costs a heart and spares the critter"
	)

	if _failures == 0:
		print("BRAMLING PASS")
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
