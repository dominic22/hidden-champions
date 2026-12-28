extends SceneTree
## Headless test for the Garden Gatekeeper puzzle:
## (a) a Strength push moves the boulder, (b) without Strength it barely
## budges, (c) the boulder resting on the plinth opens the gate.
## Run: godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_strength_puzzle.gd

const ASSEMBLY := "res://scenes/puzzle/garden_gatekeeper.tscn"
const PLAYER_SCENE := "res://scenes/player/player.tscn"

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var gs: Node = root.get_node("GameState")

	var puzzle: Node2D = load(ASSEMBLY).instantiate()
	root.add_child(puzzle)
	var boulder: RigidBody2D = puzzle.get_node("Boulder")
	var plinth: Area2D = puzzle.get_node("Plinth")
	var gate: StaticBody2D = puzzle.get_node("Gate")
	var gate_shape: CollisionShape2D = puzzle.get_node("Gate/CollisionShape2D")

	var player: CharacterBody2D = load(PLAYER_SCENE).instantiate()
	player.position = Vector2(-30.0, 484.0)
	root.add_child(player)
	await physics_frame
	await physics_frame

	# (a) Strength push: boulder advances > 40 px within 60 physics frames.
	gs.start_wonder(&"strength", 30.0)
	var start_x := boulder.global_position.x
	Input.action_press("move_right")
	for i in range(60):
		await physics_frame
	Input.action_release("move_right")
	var pushed := boulder.global_position.x - start_x > 40.0
	_check(pushed, "(a) strength push advances the boulder")

	# (b) No Strength: same contact, the boulder stays under 8 px.
	gs.active_wonder = &""
	gs.wonder_remaining = 0.0
	boulder.global_position = Vector2(0.0, 484.0)
	boulder.linear_velocity = Vector2.ZERO
	boulder.angular_velocity = 0.0
	player.position = Vector2(-30.0, 484.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	var start_x2 := boulder.global_position.x
	Input.action_press("move_right")
	for i in range(60):
		await physics_frame
	Input.action_release("move_right")
	var crept := boulder.global_position.x - start_x2
	_check(crept < 8.0, "(b) no-strength nudge stays under 8 px (moved %.2f)" % crept)

	# (c) Boulder resting on the plinth opens the gate.
	boulder.linear_velocity = Vector2.ZERO
	boulder.global_position = plinth.global_position + Vector2(0.0, -6.0)
	for i in range(5):
		await physics_frame
	var gate_open: bool = gate.is_open and gate_shape.disabled
	_check(gate_open, "(c) plinth solves and the gate opens")

	if _failures == 0:
		print("PUZZLE PASS")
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
