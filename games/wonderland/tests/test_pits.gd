extends SceneTree
## Headless test: the round-6 pit system, proven synthetically — a flat
## hill_terrain with two gaps carves into three sub-spans: walking east
## off a span's end falls, the lips hold a standing capsule and shed
## walkers both ways with no seam snag, is_gap answers true only inside
## the mouths, the profile's rows answer across the gap while the
## dressing seam (TerrainProfile.is_gap_at / ground_top) skips the
## mouths and falls back flat with no profile node, a too-short jump
## that clips the west lip falls clean into the gap (no mouth surface
## can catch the fall — the sub-span polygons' only horizontal segment
## is the buried base), and the same walk-off twice is frame-exact.
## The level section (f)–(i) pins the Sunken Hollow's real numbers in
## scenes/levels/level_01.tscn: the Gap A fall costs one heart and
## returns to the Checkpoint10 marker, the 0-hearts pit death runs the
## death cinematic, the Gap B bridge crossing rides the leaf ledge to
## the east flat, and the gap audit clears every pinned corridor.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_pits.gd

const HILL_SCRIPT := preload("res://scripts/hill_terrain.gd")
const PROFILE_SCRIPT := preload("res://scripts/terrain_profile.gd")
const FLAT_TOP := 500.0
# The synthetic hill, node-anchored at (400, 500): the decision-6 flat
# profile shape — all tops flat at 500 — with the two zone-13-shaped
# gaps, so world x reads: span 400–540, Gap A 540–610 (70, the teaching
# pit), span 610–730, Gap B 730–860 (130), span 860–1180.
const HILL_ORIGIN := Vector2(400.0, 500.0)
const HILL_ROWS := [
	Vector2(0.0, 0.0),
	Vector2(140.0, 0.0),
	Vector2(210.0, 0.0),
	Vector2(330.0, 0.0),
	Vector2(460.0, 0.0),
	Vector2(780.0, 0.0),
]
const GAP_A_WEST := 540.0
const GAP_A_EAST := 610.0
const GAP_B_WEST := 730.0
const GAP_B_EAST := 860.0
const GAP_A_MID := 575.0
const GAP_B_MID := 795.0
# (a) the walk-off run-up: on the west strip, walking east.
const WALK_START := 300.0
# (b) the lip stands and crossings: 10 px of clear floor on each lip,
# a settle each, then the crossings east/west.
const LIP_STAND_WEST := 530.0  # 10 px west of Gap A's west lip
const LIP_STAND_EAST := 620.0  # 10 px east of Gap A's east lip
const MID_STAND := 720.0  # 10 px west of Gap B's west lip
# (d) the failed jump: a rest jump from here descends onto the lip's
# level inside the mouth — too short for the far side, grazing the west
# lip's corner — and must fall clean.
const JUMP_FROM := 425.0
# The capsule's fall needs this many frames past the floor leaving
# before y can honestly read "past the lip" (the center starts 16
# above the top).
const FALL_GUARD := 30
# --- The level section (f)–(i): the Sunken Hollow's world numbers
# (the design doc's zone-13 table) — the real Gap A mouth, the bridge
# flat, the leaf ledge, the Checkpoint10 marker, and the flyer's clear
# window. The falls teleport deep into the mouth (nothing solid lives
# below the sub-spans' buried bases), so the KILL_Y crossing reads in
# ~31 frames instead of a full drop from the lip.
const LEVEL_GAP_A_WEST := 7760.0
const LEVEL_GAP_A_MID := 7795.0
const DEEP_DROP_Y := 1005.0
const CHECKPOINT_TOUCH := Vector2(7645.0, 484.0)
const CHECKPOINT_MARKER := Vector2(7611.0, 484.0)
# The heart spend for the death fall: Brambles1's tangle (1400, 490)
# hugs the meadow ground, so the stand line inside the patch is 484.
const BRAMBLE_SPEND := Vector2(1400.0, 484.0)
const BRIDGE_SETTLE := Vector2(7930.0, 484.0)
const LEDGE_TOP := 455.0
const LEDGE_WEST := 7990.0
const LEDGE_EAST := 8060.0
# The dismount lands east of the gap's east lip (8080) with margin —
# the stone shelf's west face stands at 8135, and the walk-off's drift
# carries the capsule under its overhang, never into the face.
const EAST_FLAT_LAND_X := 8100.0
const EAST_FLAT_STAND_Y := 484.0
# A mid-crossing read past this line is a genuine fall — every stand in
# the crossing rests at 484 or above (the capsule bottom never dips
# under the ground's top), so 520 is 20 px of honest clearance.
const CROSSING_FALL_Y := 520.0
# The flyer's clear window: y at or under 380 is the lane's west-high
# stretch, 1.67 s before the dip re-enters the walker's head band (y
# 415) — the crossing leaves the lane's reach in ~0.85 s, half the
# window, so the whole crossing rides the clear stretch.
const FLYER_CLEAR_Y := 380.0
# The completion corridor the (i) audit must find gap-free.
const COMPLETION_WEST := 8270.0
const COMPLETION_EAST := 8400.0

var _failures := 0
var _died := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic scene: two flat strips overlapping the hill's feet
	# (the every-pair-overlaps rule) and the player — the hill built from
	# its own exported profile + gaps, no TerrainProfile node anywhere
	# (the seam's no-profile case is the point of (c)).
	var strip_west := StaticBody2D.new()
	strip_west.position = Vector2(195.0, 550.0)
	var west_shape := CollisionShape2D.new()
	var west_rect := RectangleShape2D.new()
	west_rect.size = Vector2(470.0, 100.0)  # spans x -40…430, top 500
	west_shape.shape = west_rect
	strip_west.add_child(west_shape)
	root.add_child(strip_west)

	var strip_east := StaticBody2D.new()
	strip_east.position = Vector2(1275.0, 550.0)
	var east_shape := CollisionShape2D.new()
	var east_rect := RectangleShape2D.new()
	east_rect.size = Vector2(250.0, 100.0)  # spans x 1150…1400, top 500
	east_shape.shape = east_rect
	strip_east.add_child(east_shape)
	root.add_child(strip_east)

	var hill := HILL_SCRIPT.new()
	hill.position = HILL_ORIGIN
	hill.profile = PackedVector2Array(HILL_ROWS)
	var gaps: Array[Vector2] = [Vector2(140.0, 210.0), Vector2(330.0, 460.0)]
	hill.gaps = gaps
	root.add_child(hill)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(WALK_START, FLAT_TOP - 16.0)
	root.add_child(player)
	await physics_frame
	await physics_frame

	# (a) The walk-off: walking east off the west span's end falls —
	# the floor holds to the lip, is_on_floor goes false within a few
	# frames of the lip, and the fall grows past the lip's line.
	var walk: Dictionary = await _walk_east_until_fall(player, 470.0)
	_check(
		(
			walk.floor_to_lip
			and walk.fell
			and walk.fall_x > GAP_A_WEST - 6.0
			and walk.fall_x < GAP_A_EAST - 10.0
			and walk.y_past_lip
			and walk.fall_frames <= 4
		),
		(
			"(a) walking east off the west span falls (left floor at x %.1f, %.0f frames in, y past lip %s)"
			% [walk.fall_x, walk.fall_frames, str(walk.y_past_lip)]
		)
	)

	# (b) The span-split geometry — one combined check: standing on both
	# lips holds the floor; walking across each lip x in BOTH directions
	# (east across the west lip, west across the east lip, east across
	# Gap B's west lip) sheds the walker with no seam snag (x monotone
	# every approach frame, never stalled at the corner); is_gap answers
	# true only inside the mouths; and the hill's own profile rows keep
	# answering across the gap (the exported profile is its whole truth).
	await _settle(player, Vector2(LIP_STAND_WEST, FLAT_TOP - 16.0))
	var west_stand := player.is_on_floor()
	var cross_west: Dictionary = await _walk_off(player, &"move_right")
	await _settle(player, Vector2(LIP_STAND_EAST, FLAT_TOP - 16.0))
	var east_stand := player.is_on_floor()
	var cross_east: Dictionary = await _walk_off(player, &"move_left")
	await _settle(player, Vector2(MID_STAND, FLAT_TOP - 16.0))
	var mid_stand := player.is_on_floor()
	var cross_mid: Dictionary = await _walk_off(player, &"move_right")
	_check(
		(
			west_stand
			and east_stand
			and mid_stand
			and cross_west.monotone
			and cross_west.fell
			and cross_east.monotone
			and cross_east.fell
			and cross_mid.monotone
			and cross_mid.fell
			and cross_west.fall_x > GAP_A_WEST - 6.0
			and cross_west.fall_x < GAP_A_EAST
			and cross_east.fall_x < GAP_A_EAST + 6.0
			and cross_east.fall_x > GAP_A_WEST
			and cross_mid.fall_x > GAP_B_WEST - 6.0
			and cross_mid.fall_x < GAP_B_EAST
			and hill.is_gap(GAP_A_MID)
			and hill.is_gap(GAP_B_MID)
			and not hill.is_gap(450.0)
			and not hill.is_gap(650.0)
			and not hill.is_gap(1000.0)
			and is_equal_approx(hill.ground_top_at(GAP_A_MID), FLAT_TOP)
			and is_equal_approx(hill.ground_top_at(650.0), FLAT_TOP)
		),
		(
			"(b) the lips hold stands, shed walkers both ways clean (west %.1f, east %.1f, mid %.1f), is_gap answers the mouths, the rows answer across the gap"
			% [cross_west.fall_x, cross_east.fall_x, cross_mid.fall_x]
		)
	)

	# (c) The dressing seam: no TerrainProfile in the tree — is_gap_at
	# is flat-false everywhere and ground_top answers the flat base; with
	# a profile present it IS consulted: true inside a gap, false
	# outside, and ground_top_at inside clamps to the gap's west edge
	# (the profile's own rows dip inside the mouth — the clamp masks
	# them, a dressing never sits over the hole); removing the node
	# hands the seam back to the flat fallback.
	var fallback_before := (
		not PROFILE_SCRIPT.is_gap_at(GAP_A_MID)
		and not PROFILE_SCRIPT.is_gap_at(450.0)
		and is_equal_approx(PROFILE_SCRIPT.ground_top(GAP_A_MID), FLAT_TOP)
	)
	var tp := PROFILE_SCRIPT.new()
	tp.points = PackedVector2Array(
		[
			Vector2(400.0, FLAT_TOP),
			Vector2(540.0, FLAT_TOP - 40.0),
			Vector2(610.0, FLAT_TOP - 100.0),
			Vector2(730.0, FLAT_TOP),
			Vector2(860.0, FLAT_TOP),
			Vector2(1180.0, FLAT_TOP),
		]
	)
	var tp_gaps: Array[Vector2] = [
		Vector2(GAP_A_WEST, GAP_A_EAST),
		Vector2(GAP_B_WEST, GAP_B_EAST),
	]
	tp.gaps = tp_gaps
	root.add_child(tp)
	await physics_frame
	var consulted := (
		tp.is_gap(GAP_A_MID)
		and not tp.is_gap(650.0)
		and PROFILE_SCRIPT.is_gap_at(GAP_A_MID)
		and PROFILE_SCRIPT.is_gap_at(GAP_B_MID)
		and not PROFILE_SCRIPT.is_gap_at(650.0)
		and is_equal_approx(tp.ground_top_at(GAP_A_MID), FLAT_TOP - 40.0)
		and is_equal_approx(PROFILE_SCRIPT.ground_top(GAP_A_MID), FLAT_TOP - 40.0)
	)
	root.remove_child(tp)
	tp.queue_free()
	await physics_frame
	_check(
		(
			fallback_before
			and consulted
			and not PROFILE_SCRIPT.is_gap_at(GAP_A_MID)
			and is_equal_approx(PROFILE_SCRIPT.ground_top(GAP_A_MID), FLAT_TOP)
		),
		"(c) the dressing seam: is_gap_at true only inside, ground_top clamps to the west edge, flat-false fallback with no profile"
	)

	# (d) The failed jump: a too-short eastward jump that clips the west
	# lip falls clean into the gap — nothing in the mouth can catch the
	# fall. The jump is held through the rise (a release mid-rise would
	# cut it — the round-4 verb), so the full arc's level-crossing lands
	# ~8 px past the lip, the capsule's edge passing 2 px over the lip's
	# corner. The sub-span polygons' only horizontal segments are their
	# buried bases (60 px under their own spans, never across the
	# mouth), so a capsule descending inside the mouth passes the bury
	# line without ever touching floor and keeps falling.
	await _settle(player, Vector2(JUMP_FROM, FLAT_TOP - 16.0))
	Input.action_press("jump")
	Input.action_press("move_right")
	var jumped := false
	var rise := 0
	while rise < 40:
		await physics_frame
		rise += 1
		if player.velocity.y < 0.0:
			jumped = true
		elif jumped and player.velocity.y >= 0.0:
			break
	Input.action_release("jump")
	var below_bury := -1.0
	var mouth_floor := false
	var mouth_x := true
	var guard := 0
	while guard < 160:
		await physics_frame
		guard += 1
		if player.is_on_floor():
			mouth_floor = true
			break
		if player.position.y > FLAT_TOP + 60.0 and below_bury < 0.0:
			below_bury = player.position.y
			# The mouth's bounds are read at the bury line: the fall is
			# clean when the capsule passes 60 px down INSIDE the gap's
			# x range — past this line the drift may brush the flanking
			# walls' buried bases, which is the ground under the spans,
			# never a catch inside the mouth.
			if player.position.x <= GAP_A_WEST - 18.0 or player.position.x >= GAP_A_EAST + 18.0:
				mouth_x = false
		if player.position.y > FLAT_TOP + 160.0:
			break
	Input.action_release("move_right")
	_check(
		(
			jumped
			and not mouth_floor
			and below_bury > 0.0
			and mouth_x
			and player.position.y > FLAT_TOP + 120.0
		),
		(
			"(d) the too-short jump that clips the west lip falls clean into the gap (below the bury line at y %.1f, still falling at y %.1f)"
			% [below_bury, player.position.y]
		)
	)

	# (e) Determinism: the same walk-off twice, frame-exact.
	var walk_a: Dictionary = await _walk_east_until_fall(player, 470.0)
	var walk_b: Dictionary = await _walk_east_until_fall(player, 470.0)
	var trace_a: PackedVector2Array = walk_a.trace
	var trace_b: PackedVector2Array = walk_b.trace
	var drift := 0.0
	var same_length: bool = trace_a.size() == trace_b.size()
	if same_length:
		for i in range(trace_a.size()):
			drift = maxf(drift, trace_a[i].distance_to(trace_b[i]))
	_check(
		same_length and walk_a.fell and walk_b.fell and drift <= 0.01,
		(
			"(e) the same walk-off twice is frame-exact (max drift %.4f px, %d frames)"
			% [drift, walk_a.trace.size()]
		)
	)

	# --- The level section (f)–(i): the synthetic shapes above prove
	# the system; the real level proves the world. The synthetic scene
	# comes down first (its player would be a second player-group body
	# in the hazard polls), then level_01 loads with its own — the
	# teleports beyond the live gate are the round-3 precedent.
	strip_west.queue_free()
	strip_east.queue_free()
	hill.queue_free()
	player.queue_free()
	await physics_frame

	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")
	gs.player_died.connect(_on_player_died)
	var lumi: CharacterBody2D = level.get_node("Spawn/Player")

	# (f) The real Gap A: touch Checkpoint10 (teleported onto its
	# trigger circle), then drop into the mouth — the fall costs one
	# heart and returns Lumi to the lantern's marker, not the spawn.
	await _settle(lumi, CHECKPOINT_TOUCH)
	await physics_frame
	await physics_frame
	var lantern: Area2D = level.get_node("Checkpoint10")
	var lit: bool = lantern.is_lit
	lumi.global_position = Vector2(LEVEL_GAP_A_MID, DEEP_DROP_Y)
	lumi.velocity = Vector2.ZERO
	var fell_alive := false
	guard = 0
	while guard < 120:
		await physics_frame
		guard += 1
		if gs.hearts == 2 and not lumi.is_dead:
			fell_alive = true
			break
	await physics_frame
	_check(
		(
			lit
			and fell_alive
			and not lumi.is_dead
			and lumi.global_position.distance_to(CHECKPOINT_MARKER) < 1.0
		),
		(
			"(f) the Gap A fall costs one heart and respawns at the Checkpoint10 marker (hearts %d, at %s)"
			% [gs.hearts, str(lumi.global_position)]
		)
	)

	# (g) The 0-hearts pit death: spend one heart on the meadow's
	# bramble patch, then fall into Gap A with one left — the existing
	# death cinematic fires (fade out, move, hearts restored, fade in,
	# revive at the lantern's marker), the same code path as the
	# edge-fall death, never yet pinned east of the gauntlet.
	lumi.global_position = BRAMBLE_SPEND
	lumi.velocity = Vector2.ZERO
	var spent := false
	guard = 0
	while guard < 90:
		await physics_frame
		guard += 1
		if gs.hearts == 1:
			spent = true
			break
	lumi.global_position = Vector2(LEVEL_GAP_A_MID, DEEP_DROP_Y)
	lumi.velocity = Vector2.ZERO
	var died := false
	guard = 0
	while guard < 150:
		await physics_frame
		guard += 1
		if _died >= 1:
			died = true
			break
	var revived := false
	guard = 0
	while guard < 240:
		await physics_frame
		guard += 1
		if (
			not lumi.is_dead
			and gs.hearts == 3
			and lumi.global_position.distance_to(CHECKPOINT_MARKER) < 1.0
		):
			revived = true
			break
	_check(
		spent and died and revived and _died == 1,
		(
			"(g) the 0-hearts pit death runs the death cinematic (revived at %s, hearts %d)"
			% [str(lumi.global_position), gs.hearts]
		)
	)

	# (h) The Gap B bridge crossing: settle on the flat between the
	# gaps, wait out the flyer's lane for the clear window (the (g)
	# death re-phased it from zero, so the wait is frame-exact), then
	# jump east onto the leaf ledge — the one-way bridge over the mouth
	# — and walk off its east end down onto the east flat: on the ledge
	# at its stand line, off it onto the flat, never into the pit, never
	# touched (the spitter's lobs arc over the flat's stand into the
	# mouth below, the flyer rides its clear stretch).
	await _settle(lumi, BRIDGE_SETTLE)
	var flyer: Node2D = level.get_node("Flyer1")
	guard = 0
	while guard < 260:
		await physics_frame
		guard += 1
		if flyer.global_position.y <= FLYER_CLEAR_Y:
			break
	Input.action_press("jump")
	Input.action_press("move_right")
	var ledge_floor := false
	var ledge_y := 0.0
	var ledge_x := 0.0
	guard = 0
	while guard < 70:
		await physics_frame
		guard += 1
		if lumi.global_position.y > CROSSING_FALL_Y:
			break
		if lumi.is_on_floor() and lumi.global_position.y < LEDGE_TOP - 8.0:
			ledge_floor = true
			ledge_y = lumi.global_position.y
			ledge_x = lumi.global_position.x
			break
	Input.action_release("jump")
	var east_floor := false
	var east_x := 0.0
	var east_y := 0.0
	guard = 0
	while guard < 90:
		await physics_frame
		guard += 1
		if lumi.is_on_floor() and lumi.global_position.y > LEDGE_TOP - 8.0:
			east_floor = true
			east_x = lumi.global_position.x
			east_y = lumi.global_position.y
			break
	Input.action_release("move_right")
	_check(
		(
			ledge_floor
			and absf(ledge_y - (LEDGE_TOP - 16.0)) <= 3.0
			and ledge_x >= LEDGE_WEST
			and ledge_x <= LEDGE_EAST
			and east_floor
			and absf(east_y - EAST_FLAT_STAND_Y) <= 3.0
			and east_x >= EAST_FLAT_LAND_X
			and gs.hearts == 3
			and not lumi.is_dead
		),
		(
			"(h) the Gap B bridge crossing rides the ledge (stand x %.1f, y %.1f) and dismounts onto the east flat (x %.1f) with all hearts"
			% [ledge_x, ledge_y, east_x]
		)
	)

	# (i) The gap audit: the level's TerrainProfile carries exactly the
	# hollow's pair, every west edge at 7760 or east (no gap in any
	# pinned corridor — they all live west of the hollow), none
	# touching the completion corridor, and EastGround3's own gap
	# declarations agree with the profile — the collision and the
	# dressing seam can never disagree.
	var profile: TerrainProfile = level.get_node("TerrainProfile")
	var level_gaps: Array[Vector2] = profile.gaps
	var wests_ok := true
	var corridor_ok := true
	for i in range(level_gaps.size()):
		if level_gaps[i].x < LEVEL_GAP_A_WEST:
			wests_ok = false
		if level_gaps[i].x < COMPLETION_EAST and level_gaps[i].y > COMPLETION_WEST:
			corridor_ok = false
	var east3: StaticBody2D = level.get_node("EastGround3")
	var hill_gaps: Array[Vector2] = east3.gaps
	var hills_match := hill_gaps.size() == level_gaps.size()
	for i in range(hill_gaps.size()):
		var world_gap := Vector2(
			east3.global_position.x + hill_gaps[i].x, east3.global_position.x + hill_gaps[i].y
		)
		if i >= level_gaps.size() or not world_gap.is_equal_approx(level_gaps[i]):
			hills_match = false
	_check(
		(
			level_gaps.size() == 2
			and wests_ok
			and corridor_ok
			and hills_match
			and profile.is_gap(LEVEL_GAP_A_MID)
			and not profile.is_gap(8300.0)
		),
		"(i) the level's gaps are the hollow's pair alone — wests at or past 7760, the completion corridor clear, the hill agrees"
	)

	if _failures == 0:
		print("PITS PASS")
		quit(0)
	else:
		quit(1)


func _walk_east_until_fall(player: CharacterBody2D, stop_x: float) -> Dictionary:
	# Walk east from rest until the floor gives out for three straight
	# frames (the capsule leaves the lip). Records the trace, whether
	# the floor held until the stop line, the leaving x, the frames
	# taken, and whether y then grows past the lip's line.
	await _settle(player, Vector2(WALK_START, FLAT_TOP - 16.0))
	Input.action_press("move_right")
	var trace := PackedVector2Array()
	var floor_to_stop := true
	var fell := false
	var fall_x := 0.0
	var fall_frames := 0
	var guard := 0
	while guard < 200:
		await physics_frame
		guard += 1
		trace.append(player.position)
		if player.position.x < stop_x and not player.is_on_floor():
			floor_to_stop = false
		if not player.is_on_floor():
			fall_frames += 1
			if fall_frames == 1:
				fall_x = player.position.x
			if fall_frames >= 3:
				fell = true
				break
		else:
			fall_frames = 0
	var y_past_lip := false
	for i in range(FALL_GUARD):
		await physics_frame
		if player.position.y > FLAT_TOP:
			y_past_lip = true
			break
	Input.action_release("move_right")
	return {
		"trace": trace,
		"floor_to_lip": floor_to_stop,
		"fell": fell,
		"fall_x": fall_x,
		"fall_frames": fall_frames,
		"y_past_lip": y_past_lip,
	}


func _walk_off(player: CharacterBody2D, action: StringName) -> Dictionary:
	# Hold one direction from a standing start until the floor gives out
	# for three straight frames. The approach must be monotone every
	# frame — a seam snag freezes x against the wall corner before the
	# lip — and the leaving x must sit inside the gap's mouth.
	Input.action_press(action)
	var monotone := true
	var last_x := player.position.x
	var fell := false
	var fall_x := 0.0
	var off_frames := 0
	var guard := 0
	while guard < 120:
		await physics_frame
		guard += 1
		if not player.is_on_floor():
			off_frames += 1
			if off_frames == 1:
				fall_x = player.position.x
			if off_frames >= 3:
				fell = true
				break
		else:
			off_frames = 0
			if action == &"move_right" and player.position.x <= last_x + 0.001:
				monotone = false
			if action == &"move_left" and player.position.x >= last_x - 0.001:
				monotone = false
			last_x = player.position.x
	Input.action_release(action)
	# Let the fall read below the lip line before the next settle.
	for i in range(10):
		await physics_frame
	return {"monotone": monotone, "fell": fell, "fall_x": fall_x}


func _settle(player: CharacterBody2D, pos: Vector2) -> void:
	# Reposition, zero out, release every held action, and wait for the
	# floor — every start here is a ground start. global_position: the
	# level's player is the Spawn marker's child (the marker sits at
	# (150, 484), so a local write would land 150 east and 484 south of
	# the intent — the teleport idiom every level suite uses).
	player.global_position = pos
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


func _on_player_died() -> void:
	_died += 1
