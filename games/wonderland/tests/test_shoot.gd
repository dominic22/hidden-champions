extends SceneTree
## Headless test: shooting fireballs requires the Embers wonder, respects the
## cooldown, and follows the player's facing.
## Run: godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_shoot.gd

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
	root.add_child(player)
	player.position = Vector2(100.0, GROUND_TOP - 16.0)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")

	# (a) without a wonder, pressing shoot does nothing.
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	await physics_frame
	_check(get_nodes_in_group("fireball").is_empty(), "(a) no fireball without the Embers wonder")

	# (b) with Embers: exactly one fireball spawns ahead of the player.
	gs.start_wonder(&"embers", 30.0)
	await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	await physics_frame
	var balls := get_nodes_in_group("fireball")
	var spawned_right := false
	if balls.size() == 1:
		var ball: Area2D = balls[0]
		spawned_right = (
			ball.direction.x > 0.0
			and ball.position.x - player.position.x > 8.0
			and ball.position.x - player.position.x < 60.0
		)
	_check(balls.size() == 1 and spawned_right, "(b) one fireball spawns ahead, moving right")

	# (c) cooldown: an immediate second press does nothing…
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	await physics_frame
	_check(
		get_nodes_in_group("fireball").size() == 1, "(c) cooldown blocks an immediate second shot"
	)
	# …and after the cooldown a second fireball flies.
	for i in range(24):
		await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	await physics_frame
	_check(
		get_nodes_in_group("fireball").size() == 2, "(c) after the cooldown a second fireball flies"
	)

	# (d) facing flip: after moving left, the next fireball flies left.
	for i in range(24):
		await physics_frame
	Input.action_press("move_left")
	for i in range(2):
		await physics_frame
	Input.action_release("move_left")
	await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	await physics_frame
	var spawned_left := false
	for ball in get_nodes_in_group("fireball"):
		if ball.direction.x < 0.0 and ball.position.x < player.position.x:
			spawned_left = true
	_check(spawned_left, "(d) fireball follows the facing and flies left")

	if _failures == 0:
		print("SHOOT PASS")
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
