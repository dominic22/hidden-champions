extends SceneTree
## Headless test: the Lantern Hollow torch door (zone 8) — the vine gate
## stays closed until all four torches are lit (three ground stands and one
## on the hop-up platform) and opens on the fourth; torch lighting is
## idempotent; and the stray-shot geometry is pinned: a ground-level
## fireball crosses the walk-under corridor but cannot reach the platform
## torch's flame, and a platform-level fireball sails over the fourth stand
## without lighting it. The stray-shot checks run first, on fresh torches.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_lantern_door.gd

const GROUND_FLIGHT_Y := 476.0
const PLATFORM_FLIGHT_Y := 418.0
const FIREBALL_PATH := "res://scenes/wonders/fireball.tscn"

var _failures := 0
var _lit_signals := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame

	var player: CharacterBody2D = level.get_node("Spawn/Player")
	var torch1: Area2D = level.get_node("LanternHollow/Torch1")
	var torch2: Area2D = level.get_node("LanternHollow/Torch2")
	var torch3: Area2D = level.get_node("LanternHollow/Torch3")
	var torch4: Area2D = level.get_node("LanternHollow/Torch4")
	var vine: StaticBody2D = level.get_node("LanternHollow/VineGate")
	for torch in [torch1, torch2, torch3, torch4]:
		torch.lit.connect(_on_torch_lit)

	# (f) a platform-level fireball flying east over the fourth stand's
	# x-range cannot light it — the platform flight line passes far above
	# the ground stands' flame circles.
	var ball_f := _spawn_fireball(5410.0, PLATFORM_FLIGHT_Y)
	await _wait_spent(ball_f)
	_check(
		not torch4.is_lit and not torch3.is_lit and not is_instance_valid(ball_f),
		"(f) a platform-level fireball sails over Torch4 without lighting it"
	)

	# (e) a ground-level stray shot fired under the platform: it travels
	# the walk-under corridor (proof — it lights the fourth stand) but
	# passes far under the platform torch's flame circle.
	var ball_e := _spawn_fireball(5320.0, GROUND_FLIGHT_Y)
	await _wait_spent(ball_e)
	_check(
		not torch3.is_lit and torch4.is_lit and _lit_signals == 1,
		"(e) the ground stray shot crosses the corridor and misses Torch3"
	)

	# (a) light two more — three of four lit keeps the vine gate closed.
	await _shoot_at(5150.0, GROUND_FLIGHT_Y)
	await _shoot_at(5260.0, GROUND_FLIGHT_Y)
	_check(
		(
			torch1.is_lit
			and torch2.is_lit
			and not vine.is_open
			and not vine.get_node("CollisionShape2D").disabled
		),
		"(a) three of four torches lit: the vine gate stays closed"
	)

	# (b) the fourth — the platform torch — opens the gate.
	await _shoot_at(5340.0, PLATFORM_FLIGHT_Y)
	_check(
		torch3.is_lit and vine.is_open and vine.get_node("CollisionShape2D").disabled,
		"(b) the fourth torch opens the vine gate (collision off)"
	)

	# (c) a fifth fireball at the lit platform torch changes nothing.
	await _shoot_at(5340.0, PLATFORM_FLIGHT_Y)
	_check(
		_lit_signals == 4 and vine.is_open, "(c) a fifth fireball at a lit torch changes nothing"
	)

	# (d) the player runs east through the open gate, past its east face.
	player.global_position = Vector2(5470.0, 484.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("move_right")
	for i in range(90):
		await physics_frame
	Input.action_release("move_right")
	_check(
		player.global_position.x > 5590.0,
		"(d) the player passes east through the open gate (x=%.0f)" % player.global_position.x
	)

	if _failures == 0:
		print("LANTERN DOOR PASS")
		quit(0)
	else:
		quit(1)


func _spawn_fireball(x: float, y: float) -> Area2D:
	var ball: Area2D = load(FIREBALL_PATH).instantiate()
	root.add_child(ball)
	ball.position = Vector2(x, y)
	return ball


func _shoot_at(x: float, y: float) -> void:
	var ball := _spawn_fireball(x, y)
	await _wait_spent(ball)


func _wait_spent(ball: Area2D) -> void:
	# A fireball ends on the first solid body, a torch area, or its
	# lifetime (1.2 s = 72 frames) — always within 90 frames.
	for i in range(90):
		await physics_frame
		if not is_instance_valid(ball):
			break


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)


func _on_torch_lit() -> void:
	_lit_signals += 1
