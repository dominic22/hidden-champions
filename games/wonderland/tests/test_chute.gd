extends SceneTree
## Headless test: the chute roads, proven synthetically — a hill_terrain
## east face (~24° chord, the zone-12 ChuteRidge shape) rides under pure
## friction physics: zero-input boarding accelerates monotonically to
## the cap, brake steer holds the upper face (the ice read), a mid-chute
## jump exits upward and lands past the foot, the cap bounds a full
## run-up, the same ride twice is frame-exact, off-chute floors keep the
## pinned movement numbers with the seam dark, and a round-4 momentum
## slide onto the face compounds, capped at chute_max_speed.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_chute.gd

const HILL_SCRIPT := preload("res://scripts/hill_terrain.gd")
const FLAT_TOP := 500.0
# The synthetic ridge, node-anchored at (400, 500) on the flat-base
# language of test_hills: a walkable west berm climbs 70 px to the
# boarding shelf, then the chute east face drops the same 70 over 160 px
# (~24° chord) back to the base with a 30 px flat foot tail. The chute
# span covers exactly the face (local 240…400) — the berm, the shelf
# and both feet all answer is_chute false.
const HILL_ORIGIN := Vector2(400.0, 500.0)
const HILL_ROWS := [
	Vector2(0.0, 0.0),
	Vector2(180.0, -70.0),
	Vector2(240.0, -70.0),
	Vector2(400.0, 0.0),
	Vector2(430.0, 0.0),
]
const SPAN_START_X := 640.0  # local 240 — boarding begins as the center crosses
const FACE_MID_X := 720.0  # local 320 — the face's midpoint
const FOOT_X := 800.0  # local 400 — the span's east end, the face's foot
const RIDE_START_X := 650.0  # the upper face, aboard from rest
const JUMP_AT_X := 700.0  # local 300 — the face's midpoint, the jump point
const WALK_START_X := 350.0  # the west strip's flat run-up
const CROUCH_AT_X := 600.0  # the shelf — where (g) enters the slide
# The ride speed is the branch's along-slope state, clamped exactly at
# the cap by construction — so the cap pin is exact, half a px/s of
# float slack against any regression that lets the ride run past it or
# never reach it.
const CAP_EPSILON := 0.5

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic scene: a flat strip west of the ridge (overlapping
	# its west foot), a flat run-out strip east (overlapping its foot
	# tail) — the every-pair-overlaps rule — and the player.
	var strip_west := StaticBody2D.new()
	strip_west.position = Vector2(185.0, 550.0)
	var west_shape := CollisionShape2D.new()
	var west_rect := RectangleShape2D.new()
	west_rect.size = Vector2(450.0, 100.0)  # spans x -40…410, top 500
	west_shape.shape = west_rect
	strip_west.add_child(west_shape)
	root.add_child(strip_west)

	var strip_east := StaticBody2D.new()
	strip_east.position = Vector2(1110.0, 550.0)
	var east_shape := CollisionShape2D.new()
	var east_rect := RectangleShape2D.new()
	east_rect.size = Vector2(580.0, 100.0)  # spans x 820…1400, top 500
	east_shape.shape = east_rect
	strip_east.add_child(east_shape)
	root.add_child(strip_east)

	var hill := HILL_SCRIPT.new()
	hill.position = HILL_ORIGIN
	hill.profile = PackedVector2Array(HILL_ROWS)
	var spans: Array[Vector2] = [Vector2(240.0, 400.0)]
	hill.chute_spans = spans
	root.add_child(hill)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(WALK_START_X, FLAT_TOP - 16.0)
	root.add_child(player)
	await physics_frame
	await physics_frame

	# (a) Zero-input boarding from rest on the upper face: aboard, on
	# the floor the whole way, speed never decreasing, and ≥ 300 by the
	# foot (the cap holds it at chute_max_speed well before then).
	var ride_a: Dictionary = await _ride(player, hill, RIDE_START_X)
	# The ride speed is the branch's along-slope state, so the pin is
	# exact: zero input only ever gains — the per-frame pull — until
	# the clamp's plateau. The 4.0 slack still has teeth: any real
	# decay is far bigger — the slide's friction burns 5 px/s per
	# frame, the walk decel 37 — so a friction stall or a feedback
	# loop reading the flattened velocity is caught on its first frame.
	var max_drop := 0.0
	var last_speed := 0.0
	for s in ride_a.speeds:
		max_drop = maxf(max_drop, last_speed - s)
		last_speed = maxf(last_speed, s)
	var speeds_a: Array[float] = ride_a.speeds
	var foot_speed_a: float = speeds_a[speeds_a.size() - 1]
	_check(
		(
			ride_a.floor_ok
			and ride_a.aboard_ok
			and max_drop <= 4.0
			and ride_a.x >= FOOT_X
			and foot_speed_a >= 300.0
		),
		(
			"(a) zero-input boarding accelerates monotonically (foot speed %.1f, max drop %.2f, x %.1f)"
			% [foot_speed_a, max_drop, ride_a.x]
		)
	)

	# (b) Brake steer: holding west from the same rest never climbs —
	# the face wins, the ice read — yet the slide still drifts east
	# (net negative progress for the westward intent) and holds the
	# upper face while the free ride is already past the midpoint:
	# brake folds to 400 against the slope's 650 along-slope, so the
	# hold drifts but never reverses — the exact spec arithmetic.
	await _settle_on_hill(player, hill, RIDE_START_X)
	Input.action_press("move_left")
	var westmost := player.position.x
	var b_floor := true
	for i in range(30):
		await physics_frame
		westmost = minf(westmost, player.position.x)
		if not player.is_on_floor():
			b_floor = false
	Input.action_release("move_left")
	var b_x := player.position.x
	_check(
		(
			b_floor
			and player.is_on_floor()
			and player._aboard_chute
			and westmost >= RIDE_START_X - 0.5
			and b_x >= RIDE_START_X + 20.0
			and b_x < FACE_MID_X
		),
		(
			"(b) brake steer holds the upper face — never west of start, net east drift %.1f px"
			% (b_x - RIDE_START_X)
		)
	)

	# (c) A mid-chute jump exits upward (jump/coyote untouched) and the
	# flight lands past the foot. The jump is held through the rise so
	# the jump-cut never samples it (the cut is already pinned in
	# test_player_movement); move_right rides the flight because the
	# controller has no air drift without an axis held — the honest way
	# a player leaves a chute moving.
	await _settle_on_hill(player, hill, RIDE_START_X)
	var c_guard := 0
	while player.position.x < JUMP_AT_X and c_guard < 60:
		await physics_frame
		c_guard += 1
	Input.action_press("jump")
	Input.action_press("move_right")
	var exit_vy := 0.0
	var fire := 0
	while exit_vy == 0.0 and fire < 6:
		await physics_frame
		fire += 1
		if player.velocity.y < 0.0:
			exit_vy = player.velocity.y
	var rise := 0
	while player.velocity.y < 0.0 and rise < 40:
		await physics_frame
		rise += 1
	Input.action_release("jump")
	var reland := 0
	while not player.is_on_floor() and reland < 90:
		await physics_frame
		reland += 1
	Input.action_release("move_right")
	var landed_x := player.position.x
	_check(
		exit_vy < 0.0 and player.is_on_floor() and landed_x > FOOT_X + 10.0,
		(
			"(c) the mid-chute jump exits upward (%.1f) and lands past the foot (%.1f)"
			% [exit_vy, landed_x]
		)
	)

	# (d) The cap: a full run-up from the strip boards at run speed and
	# the ride presses against chute_max_speed without ever exceeding it.
	await _settle(player, Vector2(WALK_START_X, FLAT_TOP - 16.0))
	Input.action_press("move_right")
	var max_speed := 0.0
	var d_guard := 0
	while player.position.x < FOOT_X + 10.0 and d_guard < 150:
		await physics_frame
		d_guard += 1
		# The ride speed is the branch's along-slope state — sampled
		# only while aboard, so a stale value off the chute can never
		# fake the max.
		if player._aboard_chute:
			max_speed = maxf(max_speed, player._chute_speed)
	Input.action_release("move_right")
	var cap: float = player.chute_max_speed
	_check(
		(
			player.position.x >= FOOT_X + 10.0
			and max_speed >= cap - CAP_EPSILON
			and max_speed <= cap + CAP_EPSILON
		),
		"(d) the full run-up rides the cap exactly (max %.2f vs cap %.1f)" % [max_speed, cap]
	)

	# (e) Determinism: the same zero-input ride twice is frame-exact.
	var ride1: Dictionary = await _ride(player, hill, RIDE_START_X)
	var ride2: Dictionary = await _ride(player, hill, RIDE_START_X)
	var trace1: PackedVector2Array = ride1.positions
	var trace2: PackedVector2Array = ride2.positions
	var drift := 0.0
	var same_length := trace1.size() == trace2.size()
	if same_length:
		for i in range(trace1.size()):
			drift = maxf(drift, trace1[i].distance_to(trace2[i]))
	_check(
		same_length and drift <= 0.01,
		(
			"(e) the same ride twice is frame-exact (max drift %.4f px, %d frames)"
			% [drift, trace1.size()]
		)
	)

	# (f) Off-chute floors keep the pinned numbers with the seam dark:
	# the run pin (velocity.x past 100 within 30 frames) holds through
	# the strip, the berm and the shelf, and _aboard_chute never lights.
	await _settle(player, Vector2(WALK_START_X, FLAT_TOP - 16.0))
	Input.action_press("move_right")
	var f_aboard := false
	var f_fast := false
	var f_frames := 0
	while player.position.x < 610.0 and f_frames < 120:
		await physics_frame
		f_frames += 1
		if player._aboard_chute:
			f_aboard = true
		if f_frames <= 30 and player.velocity.x > 100.0:
			f_fast = true
	Input.action_release("move_right")
	for i in range(30):
		await physics_frame
		if player._aboard_chute:
			f_aboard = true
	_check(
		not f_aboard and f_fast and player.position.x < SPAN_START_X - 5.0 and player.is_on_floor(),
		(
			"(f) off-chute floors keep the pins, the seam dark (walked to %.1f, flag never lit)"
			% player.position.x
		)
	)

	# (g) The round-4 compound: a crouched momentum slide onto the face
	# keeps its entry speed (the aboard branch supersedes the slide's
	# friction decay — the flag stays armed while the chute owns
	# velocity) and compounds to the cap, never past it.
	await _settle(player, Vector2(WALK_START_X, FLAT_TOP - 16.0))
	Input.action_press("move_right")
	var g_run := 0
	while player.position.x < CROUCH_AT_X and g_run < 120:
		await physics_frame
		g_run += 1
	Input.action_press("crouch")
	var g_sliding := false
	var g_sliding_aboard := false
	var g_board_speed := 0.0
	var g_max := 0.0
	var g_ride := 0
	while player.position.x < FOOT_X + 10.0 and g_ride < 150:
		await physics_frame
		g_ride += 1
		if player.is_sliding:
			g_sliding = true
			if player._aboard_chute:
				g_sliding_aboard = true
		if player._aboard_chute:
			# The ride speed is the state; the boarding sample reads
			# the reported momentum the frame the flag lights — the
			# slide's own speed, kept by the seed.
			g_max = maxf(g_max, player._chute_speed)
			if g_board_speed == 0.0:
				g_board_speed = player.velocity.length()
	Input.action_release("move_right")
	Input.action_release("crouch")
	var cap_g: float = player.chute_max_speed
	_check(
		(
			g_sliding
			and g_sliding_aboard
			and g_board_speed >= player.slide_entry_speed
			and g_max >= cap_g - CAP_EPSILON
			and g_max <= cap_g + CAP_EPSILON
			and player.position.x >= FOOT_X + 10.0
		),
		(
			"(g) the momentum slide compounds onto the chute, capped (board %.1f, max %.2f)"
			% [g_board_speed, g_max]
		)
	)

	if _failures == 0:
		print("CHUTE PASS")
		quit(0)
	else:
		quit(1)


func _ride(player: CharacterBody2D, hill: HillTerrain, start_x: float) -> Dictionary:
	# Board from rest at start_x with no input held, sampling position,
	# speed, floor contact and the aboard flag every frame until the
	# foot. The speed samples read the branch's along-slope state —
	# the ride speed; the reported velocity is flattened to the
	# horizontal by the floor contact and would read low on the face.
	await _settle_on_hill(player, hill, start_x)
	var positions := PackedVector2Array()
	var speeds: Array[float] = []
	var floor_ok := true
	var aboard_ok := false
	var guard := 0
	while player.position.x < FOOT_X and guard < 150:
		await physics_frame
		guard += 1
		positions.append(player.position)
		speeds.append(player._chute_speed)
		if not player.is_on_floor():
			floor_ok = false
		if player._aboard_chute:
			aboard_ok = true
	return {
		"positions": positions,
		"speeds": speeds,
		"floor_ok": floor_ok,
		"aboard_ok": aboard_ok,
		"x": player.position.x,
	}


func _settle_on_hill(player: CharacterBody2D, hill: HillTerrain, world_x: float) -> void:
	# Place the capsule 16 above the hill's own top at world_x and wait
	# for the floor — the hill answers its own geometry, no profile node.
	await _settle(player, Vector2(world_x, hill.ground_top_at(world_x) - 16.0))


func _settle(player: CharacterBody2D, pos: Vector2) -> void:
	# Reposition, zero out, release every held action, and wait for the
	# floor — every start here is a ground or face start.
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
