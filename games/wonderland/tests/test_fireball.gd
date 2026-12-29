extends SceneTree
## Headless test: the fireball flies straight at a constant speed, despawns
## on solid bodies, passes through the player, and expires after its lifetime.
## Run: godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_fireball.gd

const GROUND_TOP := 250.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var scene: PackedScene = load("res://scenes/wonders/fireball.tscn")

	# A strip of ground for the standing player in (d): top edge y=250.
	var ground := StaticBody2D.new()
	ground.position = Vector2(100.0, GROUND_TOP + 50.0)
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(400.0, 100.0)
	shape.shape = rect
	ground.add_child(shape)
	root.add_child(ground)

	# (a) straight flight: 420 px/s * 5 frames = 35 px (window 20..60).
	var ball_a: Area2D = scene.instantiate()
	root.add_child(ball_a)
	ball_a.position = Vector2(100.0, 200.0)
	var start_x := ball_a.position.x
	for i in range(5):
		await physics_frame
	var flown: float = ball_a.position.x - start_x
	_check(flown > 20.0 and flown < 60.0, "(a) fireball flies straight at ~420 px/s")

	# (b) a solid wall despawns it.
	var wall := StaticBody2D.new()
	wall.position = Vector2(300.0, 200.0)
	var wall_shape := CollisionShape2D.new()
	var wall_rect := RectangleShape2D.new()
	wall_rect.size = Vector2(20.0, 200.0)
	wall_shape.shape = wall_rect
	wall.add_child(wall_shape)
	root.add_child(wall)
	var wall_guard := 0
	while is_instance_valid(ball_a) and wall_guard < 120:
		await physics_frame
		wall_guard += 1
	_check(not is_instance_valid(ball_a), "(b) fireball despawns on a solid body")
	wall.queue_free()

	# (c) no obstacles: expires after its 1.2 s lifetime (72 frames at 60 fps).
	var ball_c: Area2D = scene.instantiate()
	root.add_child(ball_c)
	ball_c.position = Vector2(0.0, -600.0)
	var frames := 0
	while is_instance_valid(ball_c) and frames < 200:
		await physics_frame
		frames += 1
	_check(frames > 70 and frames < 90, "(c) fireball expires after its 1.2 s lifetime")

	# (d) it flies through the player standing on the ground — its own group
	# never despawns it (player capsule spans y 218..250, fireball y 220..232).
	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	player.position = Vector2(200.0, GROUND_TOP - 16.0)
	await physics_frame
	await physics_frame
	var ball_d: Area2D = scene.instantiate()
	root.add_child(ball_d)
	ball_d.position = Vector2(100.0, 226.0)
	var pass_guard := 0
	while is_instance_valid(ball_d) and pass_guard < 40:
		await physics_frame
		pass_guard += 1
	_check(is_instance_valid(ball_d), "(d) fireball passes through the player")
	player.queue_free()

	if _failures == 0:
		print("FIREBALL PASS")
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
