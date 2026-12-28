extends SceneTree
## Headless test: the puzzle gates (the Strength vine gate, the thorn gate,
## the Twin Gates pair, and the Lantern Hollow vine gate) are unjumpable and
## leave no alternate route — no gap to squeeze under, and no arc over them,
## however the jump is timed.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_gates.gd

const GROUND_TOP := 500.0
const MARGIN := 25.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame

	var player: CharacterBody2D = level.get_node("Spawn/Player")
	var apex_rise: float = player.jump_velocity * player.jump_velocity / (2.0 * player.gravity)
	var apex_bottom: float = GROUND_TOP - apex_rise

	await _check_gate(level.get_node("Gatekeeper/Gate"), "vine gate", player, apex_bottom)
	await _check_gate(level.get_node("BloomstonePath/ThornGate"), "thorn gate", player, apex_bottom)
	await _check_gate(level.get_node("TwinGates/ThornGate"), "twin thorn gate", player, apex_bottom)
	await _check_gate(level.get_node("TwinGates/VineGate"), "twin vine gate", player, apex_bottom)
	await _check_gate(
		level.get_node("LanternHollow/VineGate"), "lantern vine gate", player, apex_bottom
	)

	if _failures == 0:
		print("GATES PASS")
		quit(0)
	else:
		quit(1)


func _check_gate(
	gate: StaticBody2D, gate_name: String, player: CharacterBody2D, apex_bottom: float
) -> void:
	var rect: RectangleShape2D = gate.get_node("CollisionShape2D").shape
	var half_w: float = rect.size.x / 2.0
	var top: float = gate.global_position.y - rect.size.y / 2.0
	var bottom: float = gate.global_position.y + rect.size.y / 2.0

	# Static pins: no route over (band top above the jump apex, with margin)
	# and no gap under (the band reaches down to the ground).
	_check(
		top < apex_bottom - MARGIN,
		"%s: no route over (top y=%.0f vs apex y=%.0f)" % [gate_name, top, apex_bottom]
	)
	_check(bottom >= GROUND_TOP - 1.0, "%s: no gap under" % gate_name)

	# Dynamic attempts: an apex-timed arc from the west (60px ≈ the run
	# distance to the jump apex) and a jump pressed straight against the
	# gate — neither may cross the gate's east face. The 60-frame hold
	# covers the full jump arc (~36 frames) plus landing and wall-push,
	# and keeps five gates inside the suite's 900-frame quit budget.
	for start_offset in [60.0, 12.0]:
		var face: float = gate.global_position.x - half_w
		player.global_position = Vector2(face - start_offset, GROUND_TOP - 16.0)
		player.velocity = Vector2.ZERO
		await physics_frame
		await physics_frame
		Input.action_press("move_right")
		Input.action_press("jump")
		var max_x := player.global_position.x
		for i in range(60):
			await physics_frame
			max_x = maxf(max_x, player.global_position.x)
		Input.action_release("move_right")
		Input.action_release("jump")
		_check(
			max_x < gate.global_position.x + half_w - 10.0,
			"%s: a jump from %.0fpx west never crosses" % [gate_name, start_offset]
		)


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
