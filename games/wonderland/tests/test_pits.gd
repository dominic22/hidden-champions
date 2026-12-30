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

var _failures := 0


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
