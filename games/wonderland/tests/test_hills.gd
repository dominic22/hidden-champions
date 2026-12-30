extends SceneTree
## Headless test: the round-5 terrain system, proven synthetically and in
## the level — the east walk over a profiled hill keeps the floor and
## tracks the profile, the cliff flank honestly is not a floor from
## below, the dressing seam falls back to the flat 500 with no
## TerrainProfile node while hills answer their own geometry, the same
## walk twice is frame-exact, and the level's west MeadowMound is walked
## east over its span (Record5 swept on the rise, the profile table
## pinned).
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_hills.gd

const HILL_SCRIPT := preload("res://scripts/hill_terrain.gd")
const PROFILE_SCRIPT := preload("res://scripts/terrain_profile.gd")
const FLAT_TOP := 500.0
const WALK_START := 300.0
const WALK_END := 830.0
# Hill 1 — the walk profile, node-anchored at (350, 500): flat feet, a
# +40 berm crest at world x 465, a -6 valley floor at 792. The east face
# descends 46 px over 327 px (~8 degrees — a run-speed walk keeps the
# floor only under the 1 px floor snap, so down-faces stay gentle). The
# hill is the ground across its own span (its valley dips below the
# strips' top exactly like the level's EastGround2 rows), so the strips
# flank it and overlap its feet — the level's every-pair-overlaps rule.
const HILL1_ORIGIN := Vector2(350.0, 500.0)
const HILL1_ROWS := [
	Vector2(0.0, 0.0),
	Vector2(30.0, 0.0),
	Vector2(115.0, -40.0),
	Vector2(442.0, 6.0),
	Vector2(472.0, 0.0),
	Vector2(502.0, 0.0),
]
const WEST_FOOT_X := 350.0
const CREST_X := 465.0
const VALLEY_X := 792.0
const EAST_FOOT_X := 822.0
const LANDMARKS := [WEST_FOOT_X, CREST_X, VALLEY_X, EAST_FOOT_X]
# Hill 2 — the cliff plateau, node-anchored at (940, 500), additive over
# the east strip: a 55-degree west flank (never a floor), a flat +40
# crest, a walkable east face nobody crosses here.
const HILL2_ORIGIN := Vector2(940.0, 500.0)
const HILL2_ROWS := [
	Vector2(0.0, 0.0),
	Vector2(28.0, -40.0),
	Vector2(70.0, -40.0),
	Vector2(150.0, 0.0),
]
const PLATEAU_X := 990.0
const PLATEAU_STAND_Y := 444.0  # 460 top minus the 16 px capsule half
const CREST_LINE_X := 968.0  # the cliff's top edge — nothing crosses it from below
const SLIDE_DROP := Vector2(955.0, 440.0)  # above the flank's mid-face
# The level scene's west MeadowMound (round-5's audited one-west-undulation,
# raised by round-6 task 5): span 1445–1615, crest 476 at 1530, additive
# over the flat Ground rect, inside the only genuinely free west run —
# Brambles1's patch band ends at 1430 and MeadowHop2's west edge is 1630,
# so both hop walk-unders keep their 40 px gaps and every pinned west
# corridor is clear. The walk starts at the mound's west foot: a ground
# walk from the plan's written 1400 would start inside Brambles1's band
# and take the knockback before the first step.
const MOUND_WEST_FOOT := 1445.0
const MOUND_CREST_X := 1530.0
const MOUND_EAST_FOOT := 1615.0
const MOUND_WALK_END := 1620.0
const MOUND_CREST_STAND_Y := 460.0  # crest top 476 minus the capsule half
const MOUND_HOP_BAND := 6.0  # the descent's micro-detach rides this close

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic scene: two flat strips flanking hill 1, hill 2 over
	# the east strip, and the player — hills built from their own
	# exported profiles, no TerrainProfile node anywhere (the seam's
	# no-profile case is the point of (c)).
	var strip_west := StaticBody2D.new()
	strip_west.position = Vector2(-20.0, 550.0)
	var west_shape := CollisionShape2D.new()
	var west_rect := RectangleShape2D.new()
	west_rect.size = Vector2(760.0, 100.0)  # spans x -400…360, top 500
	west_shape.shape = west_rect
	strip_west.add_child(west_shape)
	root.add_child(strip_west)

	var strip_east := StaticBody2D.new()
	strip_east.position = Vector2(1125.0, 550.0)
	var east_shape := CollisionShape2D.new()
	var east_rect := RectangleShape2D.new()
	# spans x 842…1408, top 500 — flanks the hill, overlapping its flat
	# east foot (world 822…852) on coincident tops: the level's
	# every-pair-overlaps rule with no seam and no buried valley.
	east_rect.size = Vector2(566.0, 100.0)
	east_shape.shape = east_rect
	strip_east.add_child(east_shape)
	root.add_child(strip_east)

	var hill1 := HILL_SCRIPT.new()
	hill1.position = HILL1_ORIGIN
	hill1.profile = PackedVector2Array(HILL1_ROWS)
	root.add_child(hill1)

	var hill2 := HILL_SCRIPT.new()
	hill2.position = HILL2_ORIGIN
	hill2.profile = PackedVector2Array(HILL2_ROWS)
	var spans: Array[Vector2] = [Vector2(28.0, 70.0)]
	hill2.chute_spans = spans
	root.add_child(hill2)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(WALK_START, FLAT_TOP - 16.0)
	root.add_child(player)
	await physics_frame
	await physics_frame

	# (a) One eastward walk over hill 1 — on the floor every sampled
	# frame, and the player's y tracks the profile at the crest, the
	# valley and both feet (±3 px: the capsule center rides 16 above the
	# top).
	var walk1: Dictionary = await _walk_profile(player)
	var crest1 := float(walk1.reads.get(CREST_X, -999.0))
	var valley1 := float(walk1.reads.get(VALLEY_X, -999.0))
	_check(
		(
			walk1.floor_ok
			and walk1.x >= WALK_END
			and absf(float(walk1.reads.get(WEST_FOOT_X, -999.0)) - (FLAT_TOP - 16.0)) <= 3.0
			and absf(crest1 - (FLAT_TOP - 56.0)) <= 3.0
			and absf(valley1 - (FLAT_TOP - 10.0)) <= 3.0
			and absf(float(walk1.reads.get(EAST_FOOT_X, -999.0)) - (FLAT_TOP - 16.0)) <= 3.0
		),
		(
			"(a) the east walk keeps the floor and tracks the profile (crest %.1f, valley %.1f)"
			% [crest1, valley1]
		)
	)

	# (b) The cliff flank is not a floor from below. Pressing east, the
	# walker gains the flank's gentle toe, is wedged where the face
	# steepens past floor_max_angle, and never comes near the crest line
	# or the plateau's standing height. And the flank sheds what stands
	# on it: a body dropped onto the mid-face slides back down west —
	# the flank is honestly not a floor from either side.
	_settle(player, Vector2(860.0, FLAT_TOP - 16.0))
	Input.action_release("move_right")
	for i in range(10):
		await physics_frame
	Input.action_press("move_right")
	var max_x := player.position.x
	var min_y := player.position.y
	for i in range(120):
		await physics_frame
		max_x = maxf(max_x, player.position.x)
		min_y = minf(min_y, player.position.y)
	var reland := 0
	while not player.is_on_floor() and reland < 40:
		await physics_frame
		reland += 1
	Input.action_release("move_right")
	var walk_rebuff := (
		max_x < CREST_LINE_X - 4.0
		and min_y > PLATEAU_STAND_Y + 8.0
		and player.position.x < CREST_LINE_X - 4.0
		and player.is_on_floor()
	)

	# The slide: from rest above the flank's mid-face, no input held. The
	# steep face is a wall, and Godot's wall slide is positional — the
	# body's x tracks west frame over frame while velocity is left
	# untouched — until the walkable toe chord catches it. The honest
	# observable is the trajectory itself: never east, net west, landed
	# on the floor short of the crest line.
	_settle(player, SLIDE_DROP)
	for i in range(10):
		await physics_frame
	var slid_west := true
	var westmost_x := SLIDE_DROP.x
	var last_x := SLIDE_DROP.x
	var slide_guard := 0
	while not player.is_on_floor() and slide_guard < 90:
		await physics_frame
		slide_guard += 1
		if player.position.x > last_x + 0.01:
			slid_west = false
		last_x = player.position.x
		westmost_x = minf(westmost_x, player.position.x)
	for i in range(10):
		await physics_frame
	_check(
		(
			walk_rebuff
			and slid_west
			and westmost_x < SLIDE_DROP.x - 10.0
			and player.position.x < CREST_LINE_X
			and player.is_on_floor()
		),
		(
			"(b) the cliff flank is not a floor from below — the walker never passes the crest line, and a body on it slides back west (walk max x %.1f, slide westmost x %.1f)"
			% [max_x, westmost_x]
		)
	)

	# (c) The seam: TerrainProfile is the dressing scripts' lookup, not
	# the hills'. With no profile node in the tree the dressing seam
	# answers the flat 500 even over raised hills, while a hill queried
	# directly still answers its own geometry; with a profile node
	# present it IS consulted — smoothstep between rows, flat past both
	# ends — and back to the fallback once it leaves the tree.
	var fallback_flat := (
		is_equal_approx(PROFILE_SCRIPT.ground_top(CREST_X), FLAT_TOP)
		and is_equal_approx(PROFILE_SCRIPT.ground_top(PLATEAU_X), FLAT_TOP)
		and is_equal_approx(PROFILE_SCRIPT.ground_top(123.0), FLAT_TOP)
	)
	var hill_own := (
		is_equal_approx(hill2.ground_top_at(PLATEAU_X), FLAT_TOP - 40.0)
		and hill2.is_chute(PLATEAU_X)
		and not hill2.is_chute(830.0)
	)
	var tp := PROFILE_SCRIPT.new()
	tp.points = PackedVector2Array(
		[Vector2(0.0, FLAT_TOP), Vector2(100.0, FLAT_TOP - 40.0), Vector2(200.0, FLAT_TOP)]
	)
	root.add_child(tp)
	await physics_frame
	var consulted := (
		is_equal_approx(tp.ground_top_at(50.0), FLAT_TOP - 20.0)
		and is_equal_approx(tp.ground_top_at(100.0), FLAT_TOP - 40.0)
		and is_equal_approx(tp.ground_top_at(-50.0), FLAT_TOP)
		and is_equal_approx(tp.ground_top_at(250.0), FLAT_TOP)
		and is_equal_approx(PROFILE_SCRIPT.ground_top(50.0), FLAT_TOP - 20.0)
	)
	root.remove_child(tp)
	tp.queue_free()
	await physics_frame
	_check(
		(
			fallback_flat
			and hill_own
			and consulted
			and is_equal_approx(PROFILE_SCRIPT.ground_top(CREST_X), FLAT_TOP)
		),
		"(c) the seam: hills answer their own geometry; the dressing fallback is flat 500"
	)

	# (d) Determinism: the same walk twice is frame-exact — the second
	# run's recorded trajectory matches the first to 0.01 px at every
	# sampled frame.
	var walk2: Dictionary = await _walk_profile(player)
	var trace1: PackedVector2Array = walk1.trace
	var trace2: PackedVector2Array = walk2.trace
	var drift := 0.0
	var same_length := trace1.size() == trace2.size()
	if same_length:
		for i in range(trace1.size()):
			drift = maxf(drift, trace1[i].distance_to(trace2[i]))
	_check(
		same_length and drift <= 0.01,
		(
			"(d) the same walk twice is frame-exact (max drift %.4f px, %d frames)"
			% [drift, trace1.size()]
		)
	)

	# --- The level scene: the west MeadowMound, placed — round-5's task 8,
	# executed as round-6 task 5. The synthetic world makes way for the
	# level so exactly one player body walks it.
	for node in [strip_west, strip_east, hill1, hill2, player]:
		root.remove_child(node)
		node.queue_free()
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame
	var mound: HillTerrain = level.get_node("MeadowMound") as HillTerrain
	var lumi: CharacterBody2D = level.get_node("Spawn/Player")
	var gs: Node = root.get_node("GameState")

	# (e) The east walk over the mound. The west foot, the up-face and
	# the flats hold the floor every frame; past the crest the run-speed
	# descent rides Godot's 1 px floor snap only under ~14.6 degrees and
	# the profile's smoothstep peaks at ~23 degrees, so the descent
	# micro-detaches — the build-reality down-face rule the synthetic
	# hill's gentle east face already records — and the honest read is
	# the hop band: every airborne frame stays within MOUND_HOP_BAND of
	# the profile's stand line (a hop, never a fall) and each hop lands
	# back on the face. The crest reads the stand height, the east foot
	# is back on the flat, and held input never stalls.
	var walk: Dictionary = await _walk_mound(mound, lumi)
	var crest_y := float(walk.crest_y)
	var foot_y := float(walk.foot_y)
	_check(
		(
			walk.west_floor_ok
			and walk.descent_ok
			and walk.monotonic
			and absf(crest_y - MOUND_CREST_STAND_Y) <= 3.0
			and absf(foot_y - (FLAT_TOP - 16.0)) <= 3.0
			and float(walk.x) >= MOUND_WALK_END
		),
		(
			"(e) the east walk over the MeadowMound keeps the mound (crest %.1f, foot %.1f, max hop %.1f px)"
			% [crest_y, foot_y, float(walk.max_gap)]
		)
	)

	# (f) Record5, floating over the mound's east face, is swept by the
	# walk — the clearance audit's pickup-circle read.
	_check(gs.records == 1, "(f) Record5 is collected over the rise (records=%d)" % gs.records)

	# (g) The level's TerrainProfile table pinned — the crest row exact,
	# and the flat east of the mound.
	var table: TerrainProfile = level.get_node("TerrainProfile") as TerrainProfile
	_check(
		table.ground_top_at(MOUND_CREST_X) == 476.0 and table.ground_top_at(1650.0) == FLAT_TOP,
		"(g) the profile table pins the mound (1530 → 476, 1650 → 500)"
	)

	if _failures == 0:
		print("HILLS PASS")
		quit(0)
	else:
		quit(1)


func _walk_profile(player: CharacterBody2D) -> Dictionary:
	# One eastward walk over hill 1 from a fixed state — settle, rest,
	# hold east until past the east foot. Records every frame's
	# position, whether the floor held every sampled frame, and the
	# player's y when each landmark x is first reached.
	_settle(player, Vector2(WALK_START, FLAT_TOP - 16.0))
	Input.action_release("move_right")
	for i in range(10):
		await physics_frame
	Input.action_press("move_right")
	var trace := PackedVector2Array()
	var floor_ok := true
	var reads := {}
	var guard := 0
	while player.position.x < WALK_END and guard < 240:
		await physics_frame
		guard += 1
		trace.append(player.position)
		if not player.is_on_floor():
			floor_ok = false
		for landmark in LANDMARKS:
			if not reads.has(landmark) and player.position.x >= landmark:
				reads[landmark] = player.position.y
	Input.action_release("move_right")
	return {"trace": trace, "floor_ok": floor_ok, "reads": reads, "x": player.position.x}


func _walk_mound(mound: HillTerrain, lumi: CharacterBody2D) -> Dictionary:
	# One eastward walk over the level's MeadowMound, from rest at the
	# west foot to past the east foot. Reads the walk's every frame:
	# whether the floor held west of the crest, whether the descent's
	# airborne frames stayed inside the hop band of the profile's stand
	# line, whether x never went backwards, the stand height at the
	# crest and the east foot, and the largest hop gap seen.
	lumi.global_position = Vector2(MOUND_WEST_FOOT, FLAT_TOP - 16.0)
	lumi.velocity = Vector2.ZERO
	Input.action_release("move_right")
	for i in range(10):
		await physics_frame
	Input.action_press("move_right")
	var west_floor_ok := true
	var descent_ok := true
	var monotonic := true
	var max_gap := 0.0
	var crest_y := -1.0
	var foot_y := -1.0
	var last_x := lumi.global_position.x
	var guard := 0
	while lumi.global_position.x < MOUND_WALK_END and guard < 240:
		await physics_frame
		guard += 1
		var pos := lumi.global_position
		if pos.x < last_x:
			monotonic = false
		last_x = pos.x
		if crest_y < 0.0 and pos.x >= MOUND_CREST_X:
			crest_y = pos.y
		if foot_y < 0.0 and pos.x >= MOUND_EAST_FOOT:
			foot_y = pos.y
		if pos.x <= MOUND_CREST_X:
			if not lumi.is_on_floor():
				west_floor_ok = false
		elif not lumi.is_on_floor():
			var gap := absf(pos.y + 16.0 - mound.ground_top_at(pos.x))
			max_gap = maxf(max_gap, gap)
			if gap > MOUND_HOP_BAND:
				descent_ok = false
	Input.action_release("move_right")
	return {
		"west_floor_ok": west_floor_ok,
		"descent_ok": descent_ok,
		"monotonic": monotonic,
		"crest_y": crest_y,
		"foot_y": foot_y,
		"max_gap": max_gap,
		"x": lumi.global_position.x,
	}


func _settle(player: CharacterBody2D, pos: Vector2) -> void:
	# Reposition and wait for the player to come to rest — on the ground
	# for floor starts, or simply released for air starts (the fall is
	# the point there).
	player.position = pos
	player.velocity = Vector2.ZERO
	if pos.y >= FLAT_TOP - 16.0 - 0.5:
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
