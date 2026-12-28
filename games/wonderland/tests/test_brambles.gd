extends SceneTree
## Headless test: bramble patches (round 3) — the touch damage with
## knockback away from the patch center, the standing re-damage after the
## i-frame window, the full-speed running jump clear, and the fireball
## that flies straight through (not a torch, not thorns).
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_brambles.gd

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

	# The patch: 60 px wide centered at (200, 240) — spans x 170..230,
	# flush with the ground.
	var patch: Area2D = load("res://scenes/hazards/bramble_patch.tscn").instantiate()
	root.add_child(patch)
	patch.position = Vector2(200.0, GROUND_TOP - 10.0)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	player.position = Vector2(60.0, GROUND_TOP - 16.0)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")

	# (a) Walking in from the west: one heart, knockback away from the
	# patch center.
	player.global_position = Vector2(100.0, GROUND_TOP - 16.0)
	await physics_frame
	Input.action_press("move_right")
	var hit := false
	for i in range(60):
		await physics_frame
		if gs.hearts == 2:
			hit = true
			break
	Input.action_release("move_right")
	_check(
		hit and gs.hearts == 2 and player.velocity.x < 0.0,
		"(a) walking into the patch costs a heart and knocks back west"
	)

	# (b) Standing in it re-damages once the i-frame window passes.
	player.global_position = Vector2(190.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	var redamaged := false
	for i in range(80):
		await physics_frame
		if gs.hearts == 1:
			redamaged = true
			break
	_check(redamaged and gs.hearts == 1, "(b) standing in the patch re-damages after the i-frames")

	# (c) A full-speed running jump clears the 60 px patch untouched —
	# take off well before the band so the capsule is already above it.
	gs.restore_hearts()
	player.global_position = Vector2(60.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	Input.action_press("move_right")
	var jumped := false
	var clean := true
	for i in range(140):
		await physics_frame
		if gs.hearts < 3:
			clean = false
		if not jumped and player.global_position.x >= 130.0 and player.is_on_floor():
			Input.action_press("jump")
			jumped = true
		elif jumped and i > 40 and player.is_on_floor():
			Input.action_release("jump")
	Input.action_release("jump")
	Input.action_release("move_right")
	_check(
		clean and gs.hearts == 3 and player.global_position.x > 240.0,
		"(c) a full-speed running jump clears the patch untouched"
	)

	# (d) A fireball flies straight through — it survives past the far
	# edge, unburned and unblocked.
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
	var through := false
	for i in range(40):
		await physics_frame
		var balls := get_nodes_in_group("fireball")
		if balls.size() == 1 and balls[0].position.x > 240.0:
			through = true
			break
	_check(through, "(d) a fireball flies straight through the patch")

	if _failures == 0:
		print("BRAMBLES PASS")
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
