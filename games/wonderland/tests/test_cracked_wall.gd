extends SceneTree
## Headless test: the round-6 strength-cracked wall, proven synthetically
## — a flat strip with four whole walls, one per phase: without Strength
## the wall is an ordinary wall (the walk blocks, no damage), Strength
## shatters it under the leaning player (the poll's own case — the
## wonder turns on with a body already inside the touch band) and the
## passage opens with no heart spent, a Strength-shoved boulder
## shatters a second wall with the player provably outside its band, an
## Embers fireball is spent against a third wall but never cracks it
## (the ball is an Area2D, never a touch body; the wall is no critter),
## a re-entry into the touch band mid-burst never re-arms the break and
## the gone wall stays gone through a re-passage, and the same wall at
## the same place shatters frame-identically three times.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_cracked_wall.gd

const GROUND_TOP := 500.0
const REST_Y := 484.0  # the ground rest center: feet 500, capsule top 468
const TICK := 1.0 / 60.0
const WALL_Y := 460.0  # the 80-tall wall's center: base on 500, cap at 420
# The wall's own geometry: 20 wide (half 10), the touch band 34 wide
# (half 17) — the crumbling pattern's 7 px standoff either side. The
# blocked rest: the player's capsule east face on the wall's west face
# (center 680 against the wall at 700); the player's own touch begins
# at center 683 - 10 = 673.
const WALL1_X := 700.0  # (a)(b)(c): the player's wall (band 683…717)
const WALL2_X := 860.0  # (d): the boulder's wall (band 843…877)
const WALL3_X := 980.0  # (e): the fireball's wall (band 963…997)
const WALL4_X := 380.0  # (f): the idempotence wall (band 363…397)
const TRACE_X := 700.0  # (g): the determinism place, same as wall 1
const WALK_START_X := 600.0
const BOULDER_X := 800.0  # west of wall 2: 27 px of shove to its band
const SHOOT_X := 900.0  # the Embers stand: muzzle 916, wall face 970
# The burst is read a fixed offset past the break frame for the
# determinism pin (the shatter runs 24 ticks at the default 0.4 s).
const SNAP_TICKS := 12

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic strip: flat ground (top y 500) and four whole walls,
	# one per phase — each broken by its own verb, none neighbor-close.
	var strip := StaticBody2D.new()
	strip.position = Vector2(500.0, GROUND_TOP + 50.0)
	var strip_shape := CollisionShape2D.new()
	var strip_rect := RectangleShape2D.new()
	strip_rect.size = Vector2(1400.0, 100.0)  # spans x -200…1200, top 500
	strip_shape.shape = strip_rect
	strip.add_child(strip_shape)
	root.add_child(strip)

	# The scenes load at runtime (the test_brambling pattern): the wall's
	# script references the Audio and GameState autoloads, so a
	# parse-time preload would compile it before the autoloads exist.
	# The position lands after add_child — the shape duplication and
	# the touch wiring run in _ready at the first physics frame (the
	# crumbling lesson: settle before driving).
	var wall_scene: PackedScene = load("res://scenes/props/cracked_wall.tscn")
	var wall1: StaticBody2D = wall_scene.instantiate()
	root.add_child(wall1)
	wall1.position = Vector2(WALL1_X, WALL_Y)
	var wall2: StaticBody2D = wall_scene.instantiate()
	root.add_child(wall2)
	wall2.position = Vector2(WALL2_X, WALL_Y)
	var wall3: StaticBody2D = wall_scene.instantiate()
	root.add_child(wall3)
	wall3.position = Vector2(WALL3_X, WALL_Y)
	var wall4: StaticBody2D = wall_scene.instantiate()
	root.add_child(wall4)
	wall4.position = Vector2(WALL4_X, WALL_Y)

	var boulder: RigidBody2D = load("res://scenes/puzzle/boulder.tscn").instantiate()
	root.add_child(boulder)
	boulder.position = Vector2(BOULDER_X, REST_Y)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(WALK_START_X, REST_Y)
	root.add_child(player)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")
	var hearts_before: int = gs.hearts

	# (a) Without Strength the wall is an ordinary wall: the walk blocks
	# against its face, nothing breaks, nothing hurts.
	Input.action_press("move_right")
	for i in range(45):
		await physics_frame
	Input.action_release("move_right")
	_check(
		player.global_position.x < 686.0 and not wall1.is_broken and gs.hearts == hearts_before,
		"(a) without Strength the wall blocks the way (no passage, no damage)"
	)

	# (b) Strength shatters it under the leaning player — the poll's own
	# case: the wonder turns on with her already inside the touch band.
	# The break opens the walk through the gone wall's place.
	gs.start_wonder(&"strength")
	Input.action_press("move_right")
	var broke := false
	for i in range(50):
		await physics_frame
		if wall1.is_broken:
			broke = true
		if broke and player.global_position.x > WALL1_X + 15.0:
			break
	Input.action_release("move_right")
	_check(
		broke and player.global_position.x > WALL1_X + 15.0,
		"(b) Strength shatters it on player contact (the passage opens)"
	)

	# (c) The break is a lock turning, not a hazard — no heart for it.
	_check(gs.hearts == hearts_before, "(c) the break costs no heart")

	# (d) A Strength-shoved boulder shatters the second wall — the
	# boulder's touch band entry (center 827) arrives while the player
	# is still pinned behind it (her own touch needs center ≥ 833), so
	# the boulder is provably the body that did it.
	await _settle(player, Vector2(BOULDER_X - 30.0, REST_Y))
	Input.action_press("move_right")
	var boulder_break := false
	var break_player_x := 0.0
	for i in range(90):
		await physics_frame
		if wall2.is_broken:
			boulder_break = true
			break_player_x = player.global_position.x
			break
	Input.action_release("move_right")
	_check(
		boulder_break and break_player_x < 830.0,
		"(d) a Strength-pushed boulder shatters it (the player outside the band)"
	)
	# Park the boulder far west, clear of every later wall.
	boulder.linear_velocity = Vector2.ZERO
	boulder.angular_velocity = 0.0
	boulder.position = Vector2(100.0, REST_Y)

	# (e) With Embers instead, a fireball flies into the third wall and
	# is spent against the solid — and the wall never cracks: the ball
	# is an Area2D, so it is never a touch body, and the wall is no
	# critter, so the fireball's routing just spends it.
	gs.start_wonder(&"embers")
	await _settle(player, Vector2(SHOOT_X, REST_Y))
	player.facing = 1
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	await physics_frame
	var spawned := get_nodes_in_group("fireball").size() == 1
	for i in range(20):
		await physics_frame
	_check(
		spawned and get_nodes_in_group("fireball").is_empty() and not wall3.is_broken,
		"(e) a fireball is spent against it but never cracks it"
	)

	# (f) The break is idempotent: a re-entry into the touch band
	# mid-burst never re-arms it (the burst keeps its own clock, the
	# shard list stays the one ring of nine), and once gone it stays
	# gone — a re-passage through the ghost leaves it broken, no
	# re-form.
	gs.start_wonder(&"strength")
	await _settle(player, Vector2(310.0, REST_Y))
	Input.action_press("move_right")
	var wall4_broke := false
	for i in range(45):
		await physics_frame
		if wall4.is_broken:
			wall4_broke = true
			break
	Input.action_release("move_right")
	await physics_frame
	await physics_frame
	var t0: float = wall4.shatter_state_time()
	var shards0: int = wall4.shard_positions().size()
	# Walk out of the band, then back in — a second contact, mid-burst.
	Input.action_press("move_left")
	for i in range(8):
		await physics_frame
	Input.action_release("move_left")
	Input.action_press("move_right")
	for i in range(6):
		await physics_frame
	Input.action_release("move_right")
	var t1: float = wall4.shatter_state_time()
	# Let the burst run out — the wall goes gone with her still inside
	# its band, the strongest soak the state machine offers.
	var gone := false
	for i in range(30):
		await physics_frame
		if not wall4.is_shattering():
			gone = true
			break
	# Then walk east straight through the gone wall's place.
	Input.action_press("move_right")
	var repassed := false
	for i in range(45):
		await physics_frame
		if player.global_position.x > WALL4_X + 20.0:
			repassed = true
			break
	Input.action_release("move_right")
	_check(
		(
			wall4_broke
			and shards0 == 9
			and t1 > t0 + 0.15
			and gone
			and repassed
			and wall4.is_broken
			and not wall4.is_shattering()
			and wall4.shard_positions().is_empty()
		),
		"(f) the break is idempotent and the wall stays gone"
	)

	# (g) Determinism: three fresh walls at the same place, shattered
	# the same way — the break frame, the burst clock and all nine
	# shard positions read identically (Strength still active from (f)).
	var trace_a := await _trace_break(wall_scene, player)
	var trace_b := await _trace_break(wall_scene, player)
	var trace_c := await _trace_break(wall_scene, player)
	_check(
		(
			trace_a["break_i"] >= 0
			and trace_a["break_i"] == trace_b["break_i"]
			and trace_b["break_i"] == trace_c["break_i"]
			and trace_a["snap_t"] == trace_b["snap_t"]
			and trace_b["snap_t"] == trace_c["snap_t"]
			and trace_a["snap_pos"] == trace_b["snap_pos"]
			and trace_b["snap_pos"] == trace_c["snap_pos"]
		),
		"(g) the same wall shatters identically 3x"
	)

	if _failures == 0:
		print("CRACKED WALL PASS")
		quit(0)
	else:
		quit(1)


func _trace_break(wall_scene: PackedScene, player: CharacterBody2D) -> Dictionary:
	# One full break traced frame-exact: the walker settles west and
	# clear of the band FIRST, then the fresh wall lands — a wall added
	# under a walker already resting inside its band would break on the
	# first poll, the poll's own case rather than this walk-in's — and
	# the burst is read at a fixed offset past the break frame, the same
	# pure reads _draw paints from.
	await _settle(player, Vector2(WALK_START_X, REST_Y))
	var wall: StaticBody2D = wall_scene.instantiate()
	root.add_child(wall)
	wall.position = Vector2(TRACE_X, WALL_Y)
	await physics_frame
	await physics_frame
	Input.action_press("move_right")
	var break_i := -1
	for i in range(60):
		await physics_frame
		if wall.is_broken:
			break_i = i
			break
	Input.action_release("move_right")
	for i in range(SNAP_TICKS):
		await physics_frame
	var trace := {
		"break_i": break_i,
		"snap_t": wall.shatter_state_time(),
		"snap_pos": wall.shard_positions(),
	}
	wall.queue_free()
	await physics_frame
	await physics_frame
	return trace


func _settle(player: CharacterBody2D, pos: Vector2) -> void:
	# Reposition, zero out, release every held action, and wait for the
	# floor — every start here is a ground start.
	player.position = pos
	player.velocity = Vector2.ZERO
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	for i in range(60):
		await physics_frame
		if player.is_on_floor():
			return


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
