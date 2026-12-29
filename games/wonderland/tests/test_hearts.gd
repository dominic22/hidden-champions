extends SceneTree
## Headless test: the hearts system (round 3) — three hearts, the damage
## knockback with i-frames, the death lock, and the level's revive flow;
## plus the HUD's hearts pill.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_hearts.gd

var _failures := 0
var _died := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")
	gs.player_died.connect(_on_player_died)
	var player: CharacterBody2D = level.get_node("Spawn/Player")
	var spawn: Vector2 = player.global_position

	# (a) A fresh run starts with three hearts.
	_check(gs.hearts == 3, "(a) hearts start at 3")

	# (b) A hit from the east: one heart lost, westward knockback, upward pop.
	player.take_damage(player.global_position.x + 50.0)
	_check(
		gs.hearts == 2 and player.velocity.x < 0.0 and player.velocity.y < 0.0,
		"(b) a hit from the east knocks west and pops up (hearts=%d)" % gs.hearts
	)

	# (c) An immediate second hit is a no-op — the i-frames hold.
	var vx := player.velocity.x
	player.take_damage(player.global_position.x + 50.0)
	_check(
		gs.hearts == 2 and player.velocity.x == vx,
		"(c) an immediate second hit is a no-op (i-frames)"
	)

	# (d) After 66 frames the i-frames (1.0 s) have wound down.
	for i in range(66):
		await physics_frame
	player.take_damage(player.global_position.x - 50.0)
	_check(gs.hearts == 1, "(d) damage works again after the i-frames")

	# Let the (d) knockback pop settle AND the i-frames wind down before
	# the killing blow — a hit inside the window would be a no-op.
	for i in range(66):
		await physics_frame

	# (e) The third effective hit kills: dead, input locked, one signal.
	player.take_damage(player.global_position.x + 50.0)
	var lock_ok := true
	Input.action_press("jump")
	for i in range(20):
		await physics_frame
		if player.velocity.y < -100.0:
			lock_ok = false
	Input.action_release("jump")
	_check(
		player.is_dead and _died == 1 and lock_ok,
		"(e) the third hit kills: dead, input locked, died exactly once"
	)

	# (f) The level revives: full hearts, back at the spawn, input live —
	# all within ~90 frames of the death.
	var revived := false
	for i in range(90):
		await physics_frame
		if not player.is_dead and gs.hearts == 3:
			revived = true
			break
	var back: bool = player.global_position.distance_to(spawn) < 5.0
	Input.action_press("move_right")
	for i in range(12):
		await physics_frame
	Input.action_release("move_right")
	_check(
		revived and back and player.global_position.x > spawn.x,
		"(f) the level revives at the spawn with full hearts and live input"
	)

	# (g) The HUD pill: the main scene's HeartsLabel follows damage.
	var main: Node2D = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await physics_frame
	await physics_frame
	var hearts_label: Label = main.get_node("HUD/HeartsLabel")
	var main_player: CharacterBody2D = main.get_node("Level01/Spawn/Player")
	_check(hearts_label.text == "Hearts: 3", "(g) the HUD shows Hearts: 3")
	main_player.take_damage(main_player.global_position.x + 50.0)
	_check(hearts_label.text == "Hearts: 2", "(g) the HUD shows Hearts: 2 after a hit")

	if _failures == 0:
		print("HEARTS PASS")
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


func _on_player_died() -> void:
	_died += 1
