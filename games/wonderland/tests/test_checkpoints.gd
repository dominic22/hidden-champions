extends SceneTree
## Headless test: the round-3 checkpoint system — a fall respawns at the
## spawn with a heart lost, the lantern lights and refills hearts on touch,
## falls then respawn at its marker, death regrows picked wonder flowers,
## and the respawn state survives the death flow.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_checkpoints.gd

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
	var spawn := player.global_position
	var lantern: Area2D = level.get_node("Checkpoint1")

	# (a) A fall with no lantern touched yet: one heart lost, respawn at
	# the spawn.
	player.global_position = Vector2(spawn.x, 1300.0)
	for i in range(5):
		await physics_frame
	_check(
		gs.hearts == 2 and player.global_position.distance_to(spawn) < 3.0,
		"(a) a fall with no lantern respawns at the spawn, one heart lost"
	)

	# (b) Drain two hearts, then walk through Checkpoint1: the lantern
	# lights and refills the bar.
	gs.restore_hearts()
	player.take_damage(player.global_position.x + 50.0)
	for i in range(66):
		await physics_frame
	player.take_damage(player.global_position.x + 50.0)
	for i in range(66):
		await physics_frame
	var drained: bool = gs.hearts == 1
	player.global_position = Vector2(990.0, 484.0)
	Input.action_press("move_right")
	var lit := false
	for i in range(60):
		await physics_frame
		if lantern.is_lit:
			lit = true
			break
	Input.action_release("move_right")
	_check(
		drained and lit and gs.hearts == 3,
		"(b) walking through the drained bar lights the lantern and restores hearts to 3"
	)

	# (c) Fall again: one heart lost, respawn at the lantern's marker.
	var marker: Vector2 = lantern.get_node("Respawn").global_position
	player.global_position = Vector2(marker.x, 1300.0)
	for i in range(5):
		await physics_frame
	_check(
		gs.hearts == 2 and player.global_position.distance_to(marker) < 3.0,
		"(c) a fall after the lantern respawns at its marker, one heart lost"
	)

	# (d) Pick the Strength flower, then die: the wonder ends and the
	# flower regrows at its place under the same name.
	player.global_position = Vector2(1900.0, 484.0)
	for i in range(5):
		await physics_frame
	var picked: bool = gs.active_wonder == &"strength"
	player.take_damage(player.global_position.x + 50.0)
	for i in range(66):
		await physics_frame
	player.take_damage(player.global_position.x + 50.0)
	var revived := false
	for i in range(90):
		await physics_frame
		if not player.is_dead and gs.hearts == 3:
			revived = true
			break
	var flower: Area2D = level.get_node_or_null("StrengthFlower")
	_check(
		(
			picked
			and revived
			and flower != null
			and flower.position == Vector2(1900.0, 464.0)
			and flower.wonder_name == &"strength"
			and gs.active_wonder == &""
		),
		"(d) death ends the wonder and regrows the flower at its place"
	)

	# (e) The respawn state survives the death flow: a second fall still
	# returns to the lantern.
	player.global_position = Vector2(marker.x, 1300.0)
	for i in range(5):
		await physics_frame
	_check(
		gs.hearts == 2 and player.global_position.distance_to(marker) < 3.0,
		"(e) after the death a fall still respawns at the lantern"
	)

	# (f) The death flow revives a killed Brambling1 at its spawn — kill
	# it with a fireball, then die by damage and respawn.
	gs.restore_hearts()
	var brambling: CharacterBody2D = level.get_node("Brambling1")
	player.global_position = Vector2(1120.0, 484.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	gs.start_wonder(&"embers")
	await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	var killed := false
	for i in range(60):
		await physics_frame
		if brambling.is_dead:
			killed = true
			break
	# The three hits knock the player east (away from the lit lantern at
	# 1050, whose every touch refills hearts) — the dead critter cannot
	# hurt, and the brambles start 250 px east of here.
	player.take_damage(player.global_position.x - 50.0)
	for i in range(66):
		await physics_frame
	player.take_damage(player.global_position.x - 50.0)
	for i in range(66):
		await physics_frame
	player.take_damage(player.global_position.x - 50.0)
	var revived_f := false
	for i in range(120):
		await physics_frame
		if not player.is_dead and gs.hearts == 3:
			revived_f = true
			break
	_check(
		(
			killed
			and revived_f
			and not brambling.is_dead
			and absf(brambling.global_position.x - 1225.0) < 10.0
			and absf(brambling.global_position.y - 488.0) < 1.0
		),
		"(f) the death flow revives a killed Brambling1 at its spawn"
	)

	if _failures == 0:
		print("CHECKPOINTS PASS")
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
