extends SceneTree
## Headless test: the round-6 dew drops + the dew pill, proven
## synthetically — a flat strip parked deep below the level's world (its
## floor top at y 2000, far under every hill's collision base, watched by
## no KILL_Y): the walk-through pickup counts and frees the drop, a
## 5-drop trail sweeps to five with both layout shapes read against the
## test's own closed-form arithmetic, the main scene's real HUD pill
## follows the tally (and reads 0 after reset_run()), hearts are NEVER
## restored by dew (the EPICS pin), a kill through the level's own
## revive flow keeps the tally and never regrows the picked drop, and
## the same trail walk runs frame-exact three times.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_dew_drops.gd

const STRIP_TOP := 2000.0  # the strip's floor top — far below the level's deepest collision
const REST_Y := STRIP_TOP - 16.0  # 1984: feet on the strip, capsule top 1968
const DROP_Y := STRIP_TOP - 22.0  # walk-swept — the design's ground − 22 idiom
# The strip spans x -200…1200 (centered 500): the (a) drop at 600, the
# (b) run trail 700…920 and arc read at 1120, the (g) trail 1000…1100.
const WALK_START := 450.0
const A_DROP_X := 600.0
const B_TRAIL_X := 700.0
const B_TRAIL_END := 220.0
const B_WALK_X := 650.0
const ARC_X := 1120.0
const ARC_END := 160.0
const ARC_LIFT := 50.0
const G_TRAIL_X := 1000.0
const G_TRAIL_END := 100.0
const G_WALK_X := 950.0
const G_WALK_FRAMES := 60
# The dew pill's node path in the main scene's HUD cluster.
const PILL_PATH := "HUD/DewPill"

var _failures := 0
var _gs: Node
var _drop_scene: PackedScene


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic strip: flat ground parked at y 2000 — the level's
	# hills close their collision 60 under their lowest tops (~y 560),
	# so nothing of the level exists down here and the level's KILL_Y
	# watch (its own player only) never sees the strip's walker.
	var strip := StaticBody2D.new()
	strip.position = Vector2(500.0, STRIP_TOP + 50.0)
	var strip_shape := CollisionShape2D.new()
	var strip_rect := RectangleShape2D.new()
	strip_rect.size = Vector2(1400.0, 100.0)  # spans x -200…1200, top 2000
	strip_shape.shape = strip_rect
	strip.add_child(strip_shape)
	root.add_child(strip)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(WALK_START, REST_Y)
	root.add_child(player)
	await physics_frame
	await physics_frame

	_gs = root.get_node("GameState")
	_drop_scene = load("res://scenes/collectibles/dew_drop.tscn")

	# (a) The pickup: walk east through a lone drop — counted, freed.
	var drop: Area2D = _drop_scene.instantiate()
	root.add_child(drop)
	drop.position = Vector2(A_DROP_X, DROP_Y)
	await _settle(player, Vector2(WALK_START, REST_Y))
	Input.action_press("move_right")
	var picked := false
	var guard := 0
	while guard < 120 and not picked:
		await physics_frame
		guard += 1
		if not is_instance_valid(drop):
			picked = true
	Input.action_release("move_right")
	_check(
		# The pickup fires on capsule-edge contact: the drop's circle (r 8)
		# meets the capsule's east edge (half-width 10) with the player's
		# center still ~18 px west of the drop's x — the walk-through read
		# is the contact bound, never the center crossing.
		picked and _gs.dew_drops == 1 and player.global_position.x > A_DROP_X - 20.0,
		(
			"(a) a walk-through pickup counts and frees the drop (tally %d, x %.1f)"
			% [_gs.dew_drops, player.global_position.x]
		)
	)

	# (b) The trail sweep: a 5-drop straight run laid out closed-form —
	# the drops read exactly the even-spacing arithmetic — and the walk
	# sweeps all five; the arc layout reads its own closed form (the
	# jump parabola, lifted 50 at the middle), then leaves the lane.
	var tally_b: int = _gs.dew_drops
	var trail := _make_trail(Vector2(B_TRAIL_X, DROP_Y), 5, Vector2(B_TRAIL_END, 0.0), false, 60.0)
	await physics_frame
	var layout_ok := trail.get_child_count() == 5
	for i in range(5):
		var expected := Vector2(B_TRAIL_X + B_TRAIL_END * float(i) / 4.0, DROP_Y)
		layout_ok = (
			layout_ok and trail.get_child(i).global_position.distance_to(expected) <= 0.001
		)
	await _settle(player, Vector2(B_WALK_X, REST_Y))
	Input.action_press("move_right")
	var sweep_guard := 0
	while sweep_guard < 140 and get_nodes_in_group("dew").size() > 0:
		await physics_frame
		sweep_guard += 1
	Input.action_release("move_right")
	var swept: int = _gs.dew_drops - tally_b
	var arc_trail := _make_trail(Vector2(ARC_X, DROP_Y), 4, Vector2(ARC_END, 0.0), true, ARC_LIFT)
	await physics_frame
	var arc_ok := arc_trail.get_child_count() == 4
	for i in range(4):
		var t := float(i) / 3.0
		var expected := Vector2(ARC_X + ARC_END * t, DROP_Y - ARC_LIFT * 4.0 * t * (1.0 - t))
		arc_ok = (arc_ok and arc_trail.get_child(i).global_position.distance_to(expected) <= 0.001)
	arc_trail.queue_free()
	await physics_frame
	_check(
		layout_ok and swept == 5 and arc_ok and get_nodes_in_group("dew").is_empty(),
		(
			"(b) a 5-drop trail sweeps to five, run and arc layouts the closed form (swept %d, run %s, arc %s)"
			% [swept, layout_ok, arc_ok]
		)
	)

	# (c) The pill follows: the main scene's real HUD — its DewPill
	# reads the live tally on ready and follows the next collect.
	var main: Node2D = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await physics_frame
	await physics_frame
	var pill: Control = main.get_node(PILL_PATH)
	var main_player: CharacterBody2D = main.get_node("Level01/Spawn/Player")
	var pill_ready_ok: bool = pill.count == _gs.dew_drops
	var drop_c := _place_on(
		main.get_node("Level01"), main_player.global_position + Vector2(0.0, -5.0)
	)
	var pill_pickup: bool = await _await_pickup(drop_c, 30)
	await physics_frame
	_check(
		pill_ready_ok and pill_pickup and pill.count == _gs.dew_drops,
		"(c) the dew pill follows the tally (count %d, GameState %d)" % [pill.count, _gs.dew_drops]
	)

	# (d) Hearts are NOT restored — the EPICS pin: damage first, then
	# pick up, hearts stay where the hit left them.
	main_player.take_damage(main_player.global_position.x + 50.0)
	var hearts_hit: int = _gs.hearts
	var drop_d := _place_on(
		main.get_node("Level01"), main_player.global_position + Vector2(0.0, -5.0)
	)
	var dew_pickup: bool = await _await_pickup(drop_d, 30)
	_check(
		hearts_hit == 2 and dew_pickup and _gs.hearts == 2,
		"(d) hearts are never restored by dew (hearts %d after the pickup)" % _gs.hearts
	)

	# (e) reset_run() clears the tally — and the pill reads 0.
	_gs.reset_run()
	await physics_frame
	await physics_frame
	_check(
		_gs.dew_drops == 0 and pill.count == 0,
		(
			"(e) reset_run() clears the tally and the pill reads 0 (tally %d, pill %d)"
			% [_gs.dew_drops, pill.count]
		)
	)

	# (f) Death keeps the tally and never regrows the picked drop: a
	# kill runs the level's own revive flow (fade → respawn → full
	# hearts → revive) — the counter stands, the picked drop stays
	# gone, the high unpicked drop stays put. The regrowth read is the
	# scoped before/after group count, not a global constant: the live
	# level carries its own placed trails (the zone-13 dew, the west
	# trails), all far from this kill and none of the death flow's
	# business — what must hold is that the count did not GROW across
	# the death.
	var level: Node2D = main.get_node("Level01")
	var dew_a := _place_on(level, main_player.global_position + Vector2(0.0, -5.0))
	dew_a.name = "DewA"
	var dew_b := _place_on(level, main_player.global_position + Vector2(0.0, -90.0))
	dew_b.name = "DewB"
	var dew_a_picked: bool = await _await_pickup(dew_a, 30)
	var tally_death: int = _gs.dew_drops
	var dew_group_before: int = get_nodes_in_group("dew").size()
	_gs.lose_heart()
	_gs.lose_heart()
	_gs.lose_heart()
	var revived := false
	for i in range(130):
		await physics_frame
		if not main_player.is_dead and _gs.hearts == 3:
			revived = true
			break
	var dew_group_after: int = get_nodes_in_group("dew").size()
	_check(
		(
			dew_a_picked
			and tally_death == 1
			and revived
			and _gs.dew_drops == 1
			and level.get_node_or_null("DewA") == null
			and level.get_node_or_null("DewB") != null
			and dew_group_after == dew_group_before
		),
		(
			"(f) death keeps the tally and never regrows the picked drop (tally %d, revived %s, dew group %d before / %d after)"
			% [_gs.dew_drops, revived, dew_group_before, dew_group_after]
		)
	)
	# The death signal locks every player by design (the game runs one);
	# the harness revives the strip's walker for the determinism walks,
	# and clears the lane's one unpicked drop.
	player.revive()
	dew_b.queue_free()
	await physics_frame

	# (g) Determinism: the same trail walk, three times — a fresh trail
	# at the same place, the same settle, the same held walk — the
	# per-frame tally trace reads identical (frame-exact pickups). The
	# main scene's player co-walks its own meadow far above; no dew
	# lives up there, so only the strip's walker moves this trace.
	var trace_a := await _walk_trace(player)
	var trace_b := await _walk_trace(player)
	var trace_c := await _walk_trace(player)
	var first_div := -1
	for i in range(trace_a.size()):
		if trace_a[i] != trace_b[i] or trace_b[i] != trace_c[i]:
			first_div = i
			break
	_check(
		trace_a.size() == G_WALK_FRAMES and first_div < 0 and trace_a[trace_a.size() - 1] == 4,
		(
			"(g) the same trail walk reads frame-exact 3x (final delta %d, first divergence %d)"
			% [trace_a[trace_a.size() - 1], first_div]
		)
	)

	if _failures == 0:
		print("DEW DROPS PASS")
		quit(0)
	else:
		quit(1)


func _make_trail(pos: Vector2, count: int, run_end: Vector2, is_arc: bool, lift: float) -> Node2D:
	# A trail node with its exported layout params set before _ready
	# lays the drops out (the script-only-node placement pattern task 16
	# uses in the scene file).
	var trail := Node2D.new()
	trail.set_script(load("res://scripts/dew_trail.gd"))
	trail.position = pos
	trail.drop_count = count
	trail.end = run_end
	trail.arc = is_arc
	trail.apex_lift = lift
	root.add_child(trail)
	return trail


func _place_on(parent: Node, pos: Vector2) -> Area2D:
	# A dew drop placed already overlapping — the standing-capsule
	# pickup (the test_collectibles record idiom).
	var drop: Area2D = _drop_scene.instantiate()
	parent.add_child(drop)
	drop.global_position = pos
	return drop


func _await_pickup(drop: Area2D, max_frames: int) -> bool:
	# Poll until the drop frees (the deferred queue_free reads freed one
	# physics frame after the collect), then one frame more so the
	# pill's process tick has synced behind it.
	var waited := 0
	while waited < max_frames and is_instance_valid(drop):
		await physics_frame
		waited += 1
	await physics_frame
	return not is_instance_valid(drop)


func _walk_trace(player: CharacterBody2D) -> Array[int]:
	# One determinism walk: a fresh 4-drop trail at the same place, the
	# same settle, the same held walk — the per-frame tally delta.
	var trail := _make_trail(Vector2(G_TRAIL_X, DROP_Y), 4, Vector2(G_TRAIL_END, 0.0), false, 60.0)
	var start: int = _gs.dew_drops
	await _settle(player, Vector2(G_WALK_X, REST_Y))
	Input.action_press("move_right")
	var trace: Array[int] = []
	for i in range(G_WALK_FRAMES):
		await physics_frame
		trace.append(_gs.dew_drops - start)
	Input.action_release("move_right")
	trail.queue_free()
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
