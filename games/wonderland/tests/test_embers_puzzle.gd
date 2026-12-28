extends SceneTree
## Headless test: the Bloomstone Path thorn-vine gate blocks the way, burns
## open from one fireball (idempotently), and lets the player through.
## Run: godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_embers_puzzle.gd

const GROUND_TOP := 250.0

var _failures := 0
var _lit_count := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# A strip of ground: top edge at y=250, spanning x=-100..700.
	var ground := StaticBody2D.new()
	ground.position = Vector2(300.0, GROUND_TOP + 60.0)
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(800.0, 120.0)
	shape.shape = rect
	ground.add_child(shape)
	root.add_child(ground)

	var gate: StaticBody2D = load("res://scenes/puzzle/thorn_gate.tscn").instantiate()
	root.add_child(gate)
	gate.position = Vector2(400.0, GROUND_TOP - 50.0)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	var fireball_scene: PackedScene = load("res://scenes/wonders/fireball.tscn")
	var torch_scene: PackedScene = load("res://scenes/puzzle/torch.tscn")
	root.add_child(player)
	player.position = Vector2(300.0, GROUND_TOP - 16.0)
	await physics_frame
	await physics_frame

	# (a) the unburned gate blocks the way west → east.
	Input.action_press("move_right")
	for i in range(60):
		await physics_frame
	Input.action_release("move_right")
	_check(player.position.x < 380.0, "(a) the thorn gate blocks the path")

	# (b) one fireball burns it open: state flips, collision goes away,
	# and the burn-away fade completes (tweens run headless).
	var ball: Area2D = fireball_scene.instantiate()
	root.add_child(ball)
	ball.position = Vector2(250.0, 226.0)
	for i in range(50):
		await physics_frame
	_check(
		gate.is_burned and gate.get_node("CollisionShape2D").disabled and gate.modulate.a < 0.1,
		"(b) a fireball burns the thorn gate open (collision off, fade done)"
	)

	# (b) burning it again changes nothing — the burn is idempotent.
	var ball2: Area2D = fireball_scene.instantiate()
	root.add_child(ball2)
	ball2.position = Vector2(250.0, 226.0)
	for i in range(10):
		await physics_frame
	_check(gate.is_burned and not gate.visible, "(b) burning again changes nothing (idempotent)")

	# (c) the player passes through the burned gate.
	player.position = Vector2(300.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("move_right")
	for i in range(90):
		await physics_frame
	Input.action_release("move_right")
	_check(player.position.x > 430.0, "(c) the player passes through the burned gate")

	# (d) a torch on the ground lights from one fireball — the signal fires
	# exactly once and the fireball is spent (the flame is 30 px above ground
	# contact, on the fireball flight line).
	var torch: Area2D = torch_scene.instantiate()
	root.add_child(torch)
	torch.position = Vector2(550.0, GROUND_TOP - 30.0)
	torch.lit.connect(_on_torch_lit)
	var ball_d: Area2D = fireball_scene.instantiate()
	root.add_child(ball_d)
	ball_d.position = Vector2(450.0, 226.0)
	for i in range(30):
		await physics_frame
	_check(
		torch.is_lit and _lit_count == 1 and not is_instance_valid(ball_d),
		"(d) a fireball lights the torch once and is spent"
	)

	# (e) a second fireball at the lit torch changes nothing.
	var ball_e: Area2D = fireball_scene.instantiate()
	root.add_child(ball_e)
	ball_e.position = Vector2(450.0, 226.0)
	for i in range(10):
		await physics_frame
	_check(torch.is_lit and _lit_count == 1, "(e) lighting the lit torch changes nothing")

	# (f) the assembled Bloomstone Path works end-to-end: one shot burns the
	# thorn gate from the west, one more lights a torch beyond it.
	var path: Node2D = load("res://scenes/puzzle/bloomstone_path.tscn").instantiate()
	root.add_child(path)
	await physics_frame
	var gate_f: StaticBody2D = path.get_node("ThornGate")
	var torch_left: Area2D = path.get_node("TorchLeft")
	var gs: Node = root.get_node("GameState")

	player.position = Vector2(300.0, 484.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	gs.start_wonder(&"embers", 30.0)
	await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	for i in range(25):
		await physics_frame
	_check(gate_f.is_burned, "(f) the assembled gate burns from one shot")

	player.position = Vector2(470.0, 484.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	for i in range(25):
		await physics_frame
	_check(torch_left.is_lit, "(f) a torch beyond the gate lights from one shot")

	if _failures == 0:
		print("EMBERS PUZZLE PASS")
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


func _on_torch_lit() -> void:
	_lit_count += 1
