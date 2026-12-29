extends SceneTree
## Probe: pin why test_checkpoints (d) flower-regrow and (f) critter-revive
## fail at the current working tree. Replicates the test's steps (a)-(f)
## and prints every sub-value the checks read, plus frame-accurate timings
## of the death cinematic.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://.opencode/plans/wonderland-round-5/probe_death_flow.gd

var _frame := 0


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
	print("(0) flower snapshot keys: ", level._flower_snapshots.keys())
	print("(0) StrengthFlower node: ", level.get_node_or_null("StrengthFlower"))

	# (a) fall with no lantern → spawn.
	player.global_position = Vector2(spawn.x, 1300.0)
	for i in range(5):
		await physics_frame
	print("(a) hearts=", gs.hearts, " pos=", player.global_position)

	# (b) drain two, walk through the lantern.
	gs.restore_hearts()
	player.take_damage(player.global_position.x + 50.0)
	for i in range(66):
		await physics_frame
	player.take_damage(player.global_position.x + 50.0)
	for i in range(66):
		await physics_frame
	print("(b) drained hearts=", gs.hearts)
	player.global_position = Vector2(990.0, 484.0)
	Input.action_press("move_right")
	var lit := false
	for i in range(60):
		await physics_frame
		if lantern.is_lit:
			lit = true
			break
	Input.action_release("move_right")
	print("(b) lit=", lit, " hearts=", gs.hearts)

	# (c) fall → lantern marker.
	var marker: Vector2 = lantern.get_node("Respawn").global_position
	print("(c) marker=", marker)
	player.global_position = Vector2(marker.x, 1300.0)
	for i in range(5):
		await physics_frame
	print("(c) hearts=", gs.hearts, " pos=", player.global_position)

	# (d) pick the flower, die by damage, watch the cinematic.
	player.global_position = Vector2(1900.0, 484.0)
	for i in range(5):
		await physics_frame
	var picked: bool = gs.active_wonder == &"strength"
	print("(d) picked=", picked, " wonder=", gs.active_wonder)
	player.take_damage(player.global_position.x + 50.0)
	for i in range(66):
		await physics_frame
	print("(d) after dmg1 hearts=", gs.hearts, " pos=", player.global_position)
	player.take_damage(player.global_position.x + 50.0)
	print("(d) after dmg2 hearts=", gs.hearts, " is_dead=", player.is_dead)
	var death_frame := _frame
	var revived := false
	var revive_frame := -1
	var hooked := false
	for i in range(150):
		await physics_frame
		if not hooked:
			var fresh: Area2D = level.get_node_or_null("StrengthFlower")
			if fresh != null:
				hooked = true
				print(
					"(d) f", i, " flower appeared at local=", fresh.position,
					" global=", fresh.global_position, " — hooking body_entered"
				)
				fresh.body_entered.connect(_on_probe_body)
		if i < 50 and i % 5 == 0:
			print(
				"(d) f", i, " StrengthFlower=", level.get_node_or_null("StrengthFlower"),
				" player=", player.global_position
			)
		if hooked and i >= 20 and i <= 46:
			var fresh2: Area2D = level.get_node_or_null("StrengthFlower")
			var still_there := fresh2 != null and is_instance_valid(fresh2)
			var overlaps := "-"
			if still_there:
				overlaps = str(fresh2.get_overlapping_bodies().map(
					func(b): return b.name
				))
			var server_xform: Transform2D = PhysicsServer2D.body_get_state(
				player.get_rid(), PhysicsServer2D.BODY_STATE_TRANSFORM
			)
			print(
				"(d) f", i, " valid=", still_there, " overlaps=", overlaps,
				" node=", player.global_position, " server=", server_xform.origin
			)
		if not revived and not player.is_dead and gs.hearts == 3:
			revived = true
			revive_frame = _frame
			break
	print("(d) revived=", revived, " at frame ", revive_frame - death_frame, " after death")
	var flower: Area2D = level.get_node_or_null("StrengthFlower")
	print(
		"(d) flower=", flower,
		" pos=", flower.global_position if flower != null else Vector2.INF,
		" kind=", flower.wonder_name if flower != null else &"-",
		" wonder=", gs.active_wonder
	)
	var flowers := []
	for child in level.get_children():
		if child.get_script() == load("res://scripts/wonder_flower.gd"):
			flowers.append(str(child.name, "@", child.position))
	print("(d) flowers now: ", flowers)
	print("(d) snapshot keys now: ", level._flower_snapshots.keys())
	print("(d) direct regrow call test:")
	level._regrow_flowers()
	print("(d) after direct call, StrengthFlower: ", level.get_node_or_null("StrengthFlower"))

	# (e) fall again → still the lantern marker.
	player.global_position = Vector2(marker.x, 1300.0)
	for i in range(5):
		await physics_frame
	print("(e) hearts=", gs.hearts, " pos=", player.global_position)

	# (f) kill Brambling1 with a fireball, die, watch the reset.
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
	print("(f) killed=", killed, " critter pos=", brambling.global_position)
	player.take_damage(player.global_position.x - 50.0)
	for i in range(66):
		await physics_frame
	player.take_damage(player.global_position.x - 50.0)
	for i in range(66):
		await physics_frame
	player.take_damage(player.global_position.x - 50.0)
	var death2_frame := _frame
	var revived_f := false
	var revive2_frame := -1
	for i in range(200):
		await physics_frame
		if not revived_f and not player.is_dead and gs.hearts == 3:
			revived_f = true
			revive2_frame = _frame
			break
	print("(f) revived_f=", revived_f, " at frame ", revive2_frame - death2_frame)
	print(
		"(f) critter is_dead=", brambling.is_dead,
		" x=", brambling.global_position.x,
		" y=", brambling.global_position.y,
		" visible=", brambling.modulate.a
	)
	quit(0)


func _physics_process(_delta: float) -> bool:
	_frame += 1
	return false


func _on_probe_body(body: Node2D) -> void:
	print(
		"(d) BODY ENTERED REGROWN FLOWER at frame ", _frame, ": ",
		body.name, " groups=", body.get_groups(), " pos=", body.global_position
	)
