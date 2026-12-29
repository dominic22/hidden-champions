extends SceneTree
## Headless test: the Lantern Hollow order chain (zone 8) — the four
## torches must catch in their gold-pipped order, 1-2-3-4; the vine gate
## opens on the fourth and the chain freezes there. An out-of-order flame
## catches and gutters within the frame it lands, snuffing every lit
## stand with it — the board resets. The stray-shot geometry stays pinned:
## a ground-level fireball crosses the walk-under corridor (proof — its
## flame catches the fourth stand, out of order) but cannot reach the
## platform torch, and a platform-level fireball sails over the fourth
## stand without contact, so no order question arises. The stray-shot
## checks run first, on fresh torches.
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
	# the walk-under corridor — proof: its flame catches the fourth
	# stand — but Torch4 is out of order, so the hollow snuffs it within
	# the frame and the board resets.
	var ball_e := _spawn_fireball(5320.0, GROUND_FLIGHT_Y)
	await _wait_spent(ball_e)
	_check(
		not torch3.is_lit and not torch4.is_lit and _lit_signals == 1 and not vine.is_open,
		"(e) the corridor shot catches Torch4 out of order and the chain snuffs it"
	)

	# (g) an in-order flame stands — then a skip-shot at the platform
	# torch (the chain expects Torch2) snuffs Torch1 with it; the skip's
	# own flame never stands.
	await _shoot_at(5150.0, GROUND_FLIGHT_Y)
	await _shoot_at(5340.0, PLATFORM_FLIGHT_Y)
	_check(
		not torch1.is_lit and not torch3.is_lit and _lit_signals == 3 and not vine.is_open,
		"(g) a skip-shot snuffs the lit torch and never stands itself"
	)

	# (a) the recovery — the chain relights from the first: Torch1,
	# Torch2, Torch3 in order; three of four lit keeps the vine gate
	# closed.
	await _shoot_at(5150.0, GROUND_FLIGHT_Y)
	await _shoot_at(5260.0, GROUND_FLIGHT_Y)
	await _shoot_at(5340.0, PLATFORM_FLIGHT_Y)
	_check(
		(
			torch1.is_lit
			and torch2.is_lit
			and torch3.is_lit
			and not vine.is_open
			and not vine.get_node("CollisionShape2D").disabled
		),
		"(a) three of four torches lit in order: the vine gate stays closed"
	)

	# (b) the fourth in order — the last ground stand — opens the gate.
	await _shoot_at(5440.0, GROUND_FLIGHT_Y)
	_check(
		torch4.is_lit and vine.is_open and vine.get_node("CollisionShape2D").disabled,
		"(b) the fourth in-order torch opens the vine gate (collision off)"
	)

	# (c) a fifth fireball at the lit platform torch changes nothing.
	await _shoot_at(5340.0, PLATFORM_FLIGHT_Y)
	_check(
		_lit_signals == 7 and vine.is_open, "(c) a fifth fireball at a lit torch changes nothing"
	)

	# (d) the player runs east through the open gate, past its east
	# face, and stops short of the Long Meadow field's west edge.
	player.global_position = Vector2(5470.0, 484.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("move_right")
	for i in range(40):
		await physics_frame
	Input.action_release("move_right")
	_check(
		player.global_position.x > 5590.0 and player.global_position.x < 5660.0,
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
