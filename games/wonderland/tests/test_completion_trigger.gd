extends SceneTree
## Headless test: the Wonder Gate's full-height trigger completes the level
## exactly once, locks player input, and keeps the east fall edge unreachable.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_completion_trigger.gd

const GROUND_TOP := 500.0

var _failures := 0
var _completed := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")
	gs.level_completed.connect(_on_level_completed)
	var player: CharacterBody2D = level.get_node("Spawn/Player")
	var gate: Area2D = level.get_node("WonderGate")

	# (a) Full-height, pinned statically: the trigger band's top sits at least
	# 50px below the highest point a max jump can lift the capsule bottom.
	var shape: RectangleShape2D = gate.get_node("CollisionShape2D").shape
	var band_top: float = gate.position.y - shape.size.y / 2.0
	var apex_rise: float = player.jump_velocity * player.jump_velocity / (2.0 * player.gravity)
	var apex_bottom: float = GROUND_TOP - apex_rise
	_check(band_top < apex_bottom - 50.0, "(a) the trigger band is taller than the max jump")

	# (b) Running east through the gate completes the level exactly once —
	# the round-6 corridor teleport: the gate stands at the Hollow's
	# mouth (8340, band 8320–8360), the corridor flat carrying the sprint.
	player.global_position = Vector2(8280.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("move_right")
	for i in range(90):
		if gs.is_completed:
			break
		await physics_frame
	Input.action_release("move_right")
	_check(gs.is_completed, "(b) crossing the Wonder Gate completes the level")
	_check(_completed == 1, "(b) the completion signal fires exactly once")

	# (c) Input is locked: holding right, jump, and shoot does nothing —
	# not even with the Embers wonder active.
	gs.start_wonder(&"embers")
	await physics_frame
	Input.action_press("move_right")
	Input.action_press("jump")
	Input.action_press("shoot")
	for i in range(120):
		await physics_frame
	_check(
		absf(player.velocity.x) < 5.0 and player.is_on_floor(),
		"(c) input locks — running and jumping do nothing"
	)
	_check(get_nodes_in_group("fireball").is_empty(), "(c) shooting is locked too")
	Input.action_release("move_right")
	Input.action_release("jump")
	Input.action_release("shoot")

	# (d) The east fall edge stays unreachable — no overrun, no respawn:
	# the settled body sits east of the corridor teleport and west of
	# the void past the flat's 8400 end (the bound 8390).
	_check(
		player.global_position.x < 8390.0 and player.global_position.x > 8280.0,
		"(d) the east edge is unreachable past the gate"
	)

	if _failures == 0:
		print("COMPLETION TRIGGER PASS")
		quit(0)
	else:
		quit(1)


func _on_level_completed() -> void:
	_completed += 1


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
