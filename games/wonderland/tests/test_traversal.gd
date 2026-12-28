extends SceneTree
## Headless test: the east extension's traversal pins — the Tinderwood
## rework (zone 6): the rise-58 catch of StepsP1, the ferry caught from
## its west swing (rise 60, landing on its moving top), the crumbling
## ledge caught from the ferry's east swing (rise 62), Record6 collected
## on the ledge before it gives way, the no-input crumble drop landing
## safe on the ground west of the zone 7 thorn gate site, and the Long
## Meadow Perch (zone 9, rise 60) reachable with its Record9.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_traversal.gd

const SETTLE_FRAMES := 2
const RUNUP_FRAMES := 9
const MAX_AIR_FRAMES := 60

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame

	var player: CharacterBody2D = level.get_node("Spawn/Player")
	var gs: Node = root.get_node("GameState")

	# (a) ground -> StepsP1: a gap-0 wall-hop, rise 58.
	await _hop(level, player, 3660.0, 484.0, "StepsP1")
	# (b) StepsP1 -> Ferry1: rise 60 onto the ferry's moving top — hop
	# as it swings west, when its west edge reaches the old P2 gap.
	player.global_position = Vector2(3810.0, 427.0)
	player.velocity = Vector2.ZERO
	for i in range(SETTLE_FRAMES):
		await physics_frame
	var ferry: AnimatableBody2D = level.get_node("Ferry1")
	await _poll_x(ferry, 3963.0, true)
	var ferry_rect: RectangleShape2D = ferry.get_node("CollisionShape2D").shape
	Input.action_press("move_right")
	for i in range(RUNUP_FRAMES):
		await physics_frame
	Input.action_press("jump")
	await physics_frame
	for i in range(MAX_AIR_FRAMES):
		await physics_frame
		if player.is_on_floor():
			break
	Input.action_release("jump")
	Input.action_release("move_right")
	await physics_frame
	var ferry_left: float = ferry.global_position.x - ferry_rect.size.x / 2.0
	var ferry_right: float = ferry.global_position.x + ferry_rect.size.x / 2.0
	_check(
		(
			absf(player.global_position.y - 367.0) < 3.0
			and player.global_position.x >= ferry_left
			and player.global_position.x <= ferry_right
		),
		(
			"the west-swing ferry catches the P1 hop (x=%.0f, y=%.0f)"
			% [player.global_position.x, player.global_position.y]
		)
	)

	# (c) Ferry1 -> Crumble1: rise 62, caught from the ferry's east swing
	# (its east edge reaches the old P2 edge) — teleported onto the
	# moving top, then the same east hop as the old P2 -> P3.
	await _poll_x(ferry, 4003.0, false)
	await _hop(level, player, ferry.global_position.x, 367.0, "Crumble1")

	# (d) Record6 sits ~62px east of the landing arc — walk to it.
	Input.action_press("move_right")
	for i in range(30):
		await physics_frame
		if gs.records == 1:
			break
	Input.action_release("move_right")
	await physics_frame
	_check(gs.records == 1, "Record6 collected on the crumbling ledge (records=%d)" % gs.records)

	# (e) stand still after Record6 — the ledge gives way under its
	# shake and drops you to the ground, west of the zone 7 thorn gate
	# site (face at 4482).
	for i in range(120):
		await physics_frame
		if player.is_on_floor() and player.global_position.y > 400.0:
			break
	_check(
		(
			player.is_on_floor()
			and absf(player.global_position.y - 484.0) < 3.0
			and player.global_position.x > 4130.0
			and player.global_position.x < 4305.0
		),
		"the crumble drop lands safe west of the thorn gate (x=%.0f)" % player.global_position.x
	)

	# (f) ground -> Perch, rise 60, from the east. The perch is walk-under,
	# not a wall, and the lantern gate's east face leaves only 45 px west
	# of it — too tight for the jump's rise band — so the route is the
	# intended one: run under the perch toward the Wonder Gate, then hop
	# back up from beyond its east face.
	await _hop(level, player, 5850.0, 484.0, "Perch", -1)

	# (g) Record9 waits west of the landing — walk to it (Record6 + Record9).
	Input.action_press("move_left")
	for i in range(40):
		await physics_frame
		if gs.records == 2:
			break
	Input.action_release("move_left")
	await physics_frame
	_check(gs.records == 2, "Record9 collected on the Perch (records=%d)" % gs.records)

	if _failures == 0:
		print("TRAVERSAL PASS")
		quit(0)
	else:
		quit(1)


func _hop(
	level: Node2D,
	player: CharacterBody2D,
	settle_x: float,
	settle_y: float,
	target_name: String,
	dir: int = 1
) -> void:
	# Settle at the point, then a 9-frame run-up reaches full run speed at
	# the takeoff edge; jump and hold both inputs until the landing. dir
	# picks the run direction — east hops are the default; the Perch hop
	# comes in westward from beyond its east face.
	var action := "move_right" if dir > 0 else "move_left"
	player.global_position = Vector2(settle_x, settle_y)
	player.velocity = Vector2.ZERO
	for i in range(SETTLE_FRAMES):
		await physics_frame
	Input.action_press(action)
	for i in range(RUNUP_FRAMES):
		await physics_frame
	Input.action_press("jump")
	await physics_frame
	for i in range(MAX_AIR_FRAMES):
		await physics_frame
		if player.is_on_floor():
			break
	Input.action_release("jump")
	Input.action_release(action)
	await physics_frame

	var target: StaticBody2D = level.get_node(target_name)
	var rect: RectangleShape2D = target.get_node("CollisionShape2D").shape
	var top: float = target.global_position.y - rect.size.y / 2.0
	var left: float = target.global_position.x - rect.size.x / 2.0
	var right: float = target.global_position.x + rect.size.x / 2.0
	_check(
		(
			absf(player.global_position.y - (top - 16.0)) < 3.0
			and player.global_position.x >= left
			and player.global_position.x <= right
		),
		(
			"%s hop lands on top (x=%.0f, y=%.0f)"
			% [target_name, player.global_position.x, player.global_position.y]
		)
	)


func _poll_x(node: Node2D, threshold: float, below: bool) -> void:
	# Await a moving platform's swing: below polls until its x dips to
	# the threshold (the west swing), not below until it climbs back to
	# it (the east swing). The 5-second period bounds the wait at half
	# a cycle.
	while true:
		var x: float = node.global_position.x
		if (below and x <= threshold) or (not below and x >= threshold):
			return
		await physics_frame


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
