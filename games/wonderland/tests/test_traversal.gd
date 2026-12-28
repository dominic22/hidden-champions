extends SceneTree
## Headless test: the east extension's traversal pins — the Tinderwood Steps
## ascent (zone 6) hops at the design doc's tension numbers (rises 58/60/62,
## gaps 78/76), Record6 is collected on StepsP3, a fall from the Steps lands
## safe on the ground west of the zone 7 thorn gate site, and the Long
## Meadow Perch (zone 9, rise 60) is reachable with its Record9.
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
	# (b) StepsP1 -> StepsP2: rise 60, gap 78.
	await _hop(level, player, 3810.0, 427.0, "StepsP2")
	# (c) StepsP2 -> StepsP3: rise 62, gap 76.
	await _hop(level, player, 4028.0, 367.0, "StepsP3")

	# (d) Record6 sits ~62px east of the landing arc — walk to it.
	Input.action_press("move_right")
	for i in range(30):
		await physics_frame
		if gs.records == 1:
			break
	Input.action_release("move_right")
	await physics_frame
	_check(gs.records == 1, "Record6 collected on StepsP3 (records=%d)" % gs.records)

	# (e) walk east off StepsP3, release mid-air — the fall lands safe on
	# the ground, west of the zone 7 thorn gate site (face at 4482).
	Input.action_press("move_right")
	while player.is_on_floor():
		await physics_frame
	Input.action_release("move_right")
	for i in range(120):
		await physics_frame
		if player.is_on_floor():
			break
	_check(
		(
			player.is_on_floor()
			and absf(player.global_position.y - 484.0) < 3.0
			and player.global_position.x > 4270.0
			and player.global_position.x < 4482.0
		),
		(
			"the fall from StepsP3 lands safe west of the thorn gate (x=%.0f)"
			% player.global_position.x
		)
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


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
