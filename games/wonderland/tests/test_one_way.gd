extends SceneTree
## Headless test: the round-6 one-way leaf ledges, proven synthetically —
## a jump from below passes through and lands on top, the top face
## holds stands and walks, Down+Jump drops through (the jump consumed,
## no delayed surprise), a horizontal walk-in passes through the ledge's
## side, Down alone ducks in place (no drop), Down+Jump on ordinary
## ground still stands-and-jumps and under a real low ceiling the jump
## is consumed (the round-4 semantics untouched), the drop-through
## re-arm never re-solidifies the shape while a capsule overlaps it,
## and the jump-through is frame-exact.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_one_way.gd

const LEDGE_SCENE := preload("res://scenes/platforms/leaf_ledge.tscn")

const GROUND_TOP := 500.0
const REST_Y := 484.0  # the ground rest center: feet 500, capsule top 468
# The main ledge: top face 450, rect [450, 462], span x 330–470. A full
# jump (rise 67) carries the feet to 432 — clean over the face; the
# standing capsule below (top 468) clears the rect's bottom by 6 px, so
# walking under it never overlaps the drop's clear-sense.
const LEDGE_A_POS := Vector2(400.0, 456.0)
const LEDGE_A_TOP := 450.0
const LEDGE_A_STAND_Y := 434.0  # standing on the top face: feet 450
const LEDGE_A_WEST := 330.0
const LEDGE_A_EAST := 470.0
# The side-walk ledge: hung at capsule height — rect [470, 482], span
# x 600–700 — so a ground walk crosses its side face through the
# capsule's middle: the one-way face offers no wall and no floor.
const LEDGE_B_POS := Vector2(650.0, 476.0)
const LEDGE_B_WEST := 600.0
const LEDGE_B_EAST := 700.0
# A real low ceiling (solid, not one-way): bottom 479 — the standing
# capsule (top 468) intersects it, the ducked capsule (top 480) clears
# it by a pixel. The chord under it must consume the jump, never drop.
const CEIL_POS := Vector2(840.0, 464.0)
const CEIL_WEST := 800.0
const CEIL_ZONE_IN := 840.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic scene: one flat strip, two leaf ledges (one at jump
	# height, one at capsule height) and a solid low ceiling.
	var strip := StaticBody2D.new()
	strip.position = Vector2(400.0, 550.0)
	var strip_shape := CollisionShape2D.new()
	var strip_rect := RectangleShape2D.new()
	strip_rect.size = Vector2(1000.0, 100.0)  # spans x -100…900, top 500
	strip_shape.shape = strip_rect
	strip.add_child(strip_shape)
	root.add_child(strip)

	var ledge_a := LEDGE_SCENE.instantiate() as LeafLedge
	ledge_a.position = LEDGE_A_POS
	root.add_child(ledge_a)
	var a_shape: CollisionShape2D = ledge_a.get_node("CollisionShape2D")

	var ledge_b := LEDGE_SCENE.instantiate() as LeafLedge
	ledge_b.position = LEDGE_B_POS
	ledge_b.size = Vector2(100.0, 12.0)
	root.add_child(ledge_b)

	var ceiling := StaticBody2D.new()
	ceiling.position = CEIL_POS
	var ceil_shape := CollisionShape2D.new()
	var ceil_rect := RectangleShape2D.new()
	ceil_rect.size = Vector2(80.0, 30.0)  # spans x 800–880, y 449–479
	ceil_shape.shape = ceil_rect
	ceiling.add_child(ceil_shape)
	root.add_child(ceiling)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(200.0, REST_Y)
	root.add_child(player)
	await physics_frame
	await physics_frame

	# (a) A jump from below passes through and lands on top: the full
	# jump rises 67 from the ground, the feet cross the face clean (the
	# one-way face never answers an ascent), and the descent lands her
	# standing on the ledge, not the ground.
	var through: Dictionary = await _jump_through(player)
	_check(
		(
			through.jumped
			and through.airborne
			and through.landed
			and absf(through.land_y - LEDGE_A_STAND_Y) < 1.5
			and through.land_x > LEDGE_A_WEST
			and through.land_x < LEDGE_A_EAST
		),
		(
			"(a) the jump from below passes through and lands on top (landed x %.1f, y %.1f)"
			% [through.land_x, through.land_y]
		)
	)

	# (b) Standing on top holds: thirty idle frames stay on the floor
	# without a pixel of sink, and a slow walk east-west across the
	# face keeps the floor every frame, x monotone each leg — the whole
	# top face carries, not a lucky first contact.
	var hold_y := player.position.y
	var hold_floor := true
	for i in range(30):
		await physics_frame
		if not player.is_on_floor() or absf(player.position.y - hold_y) > 0.5:
			hold_floor = false
	var walk_east := await _walk_within(player, &"move_right", 440.0)
	await _full_stop(player)
	var walk_west := await _walk_within(player, &"move_left", 395.0)
	_check(
		(
			hold_floor
			and walk_east.floor_held
			and walk_east.monotone
			and walk_west.floor_held
			and walk_west.monotone
			and absf(player.position.y - LEDGE_A_STAND_Y) < 1.5
		),
		(
			"(b) standing and walking on top holds (idle %s, east f/m %s/%s, west f/m %s/%s, end y %.2f)"
			% [
				str(hold_floor),
				str(walk_east.floor_held),
				str(walk_east.monotone),
				str(walk_west.floor_held),
				str(walk_west.monotone),
				player.position.y,
			]
		)
	)

	# (c) Down+Jump drops through: the chord disarms the ledge, she
	# passes the ledge's plane inside the window, lands on the ground
	# below, and the jump never fires — not mid-fall, not on landing
	# (no delayed surprise); she ends on the ground, never back on the
	# ledge.
	var drop: Dictionary = await _drop_chord(player, ledge_a)
	_check(
		(
			drop.dropped
			and drop.passed_plane
			and drop.landed_ground
			and not drop.jumped_after
			and absf(player.position.y - REST_Y) < 1.5
			and drop.ledge_dropped_flag
		),
		(
			"(c) the Down+Jump chord drops through (passed plane %s, grounded %.2f, no jump fired)"
			% [str(drop.passed_plane), player.position.y]
		)
	)

	# (d) A horizontal walk-in passes through the ledge's side: at
	# capsule height the one-way face offers no wall — the walk crosses
	# ledge B's span without a stall and the ground keeps the floor
	# the whole way (the face inside the capsule supports nothing).
	await _settle(player, Vector2(540.0, REST_Y))
	Input.action_press("move_right")
	var monotone := true
	var last_x := player.position.x
	var floor_through := true
	var guard := 0
	while guard < 240 and player.position.x < 760.0:
		await physics_frame
		guard += 1
		if player.position.x <= last_x + 0.001:
			monotone = false
		last_x = player.position.x
		if not player.is_on_floor():
			floor_through = false
	Input.action_release("move_right")
	_check(
		(
			monotone
			and floor_through
			and player.position.x > 740.0
			and absf(player.position.y - REST_Y) < 1.0
			and not ledge_b.is_dropped()
			and not ledge_a.is_dropped()
		),
		(
			"(d) the horizontal walk-in passes through the ledge's side (x %.1f, floor held %s)"
			% [player.position.x, str(floor_through)]
		)
	)

	# (e) Down alone on the ledge ducks in place: the crouch enters,
	# the floor never gives, the position never pops — the ledge is no
	# trampoline — and no drop cycle starts.
	await _settle(player, Vector2(400.0, LEDGE_A_STAND_Y))
	Input.action_press("crouch")
	for i in range(6):
		await physics_frame
	var ducked: bool = player.is_crouched
	var duck_floor := player.is_on_floor()
	var duck_y := player.position.y
	var duck_dropped: bool = ledge_a.is_dropped()
	Input.action_release("crouch")
	for i in range(6):
		await physics_frame
	_check(
		(
			ducked
			and duck_floor
			and absf(duck_y - LEDGE_A_STAND_Y) < 0.5
			and not duck_dropped
			and not player.is_crouched
		),
		"(e) Down alone on the ledge ducks in place, no drop (y %.2f)" % duck_y
	)

	# (f) The round-4 chord semantics stand on ordinary ground and under
	# a real low ceiling: on the open strip Down+Jump stands and jumps;
	# ducked under the solid ceiling the jump is consumed — the drop
	# branch never hijacks a duck that is not on a ledge.
	await _settle(player, Vector2(200.0, REST_Y))
	Input.action_press("crouch")
	for i in range(2):
		await physics_frame
	Input.action_press("jump")
	var rose_open := false
	var stands_open := false
	for i in range(10):
		await physics_frame
		if player.position.y < REST_Y - 20.0:
			rose_open = true
		if not player.is_crouched:
			stands_open = true
	Input.action_release("jump")
	await _settle(player, Vector2(770.0, REST_Y))
	Input.action_press("crouch")
	for i in range(2):
		await physics_frame
	Input.action_press("move_right")
	var ceil_guard := 0
	while ceil_guard < 240 and player.position.x < CEIL_ZONE_IN:
		await physics_frame
		ceil_guard += 1
	Input.action_release("move_right")
	var ceil_y := player.position.y
	Input.action_press("jump")
	var ceil_frames := 0
	var ceil_rose := false
	var ceil_stood := false
	while ceil_frames < 8:
		await physics_frame
		ceil_frames += 1
		if player.position.y < ceil_y - 1.0:
			ceil_rose = true
		if not player.is_crouched:
			ceil_stood = true
	Input.action_release("jump")
	Input.action_release("crouch")
	_check(
		(
			rose_open
			and stands_open
			and not ceil_rose
			and not ceil_stood
			and player.is_on_floor()
			and player.is_crouched
		),
		(
			"(f) Down+Jump on ordinary ground stands-and-jumps; under the low ceiling the jump is consumed (open rose %s, ceiling rose %s)"
			% [str(rose_open), str(ceil_rose)]
		)
	)

	# (g) The drop-through re-arm: a jump pressed immediately after the
	# drop — the worst case, the buffer still warm and the capsule
	# still inside the ledge's rect — must never see the shape armed
	# while it overlaps. The cycle re-arms once the mouth is clear; the
	# press never fires a coyote jump (the drop closed the window), so
	# she lands and stays grounded, no delayed surprise either way.
	var rearm: Dictionary = await _rearm_probe(player, ledge_a, a_shape)
	_check(
		(
			rearm.dropped
			and not rearm.armed_while_overlapped
			and rearm.rearmed
			and not rearm.jumped_after
			and rearm.landed_clear
		),
		(
			"(g) the drop-through re-arm never arms inside the capsule (dropped %s, armed-while-overlapped %s, re-armed %s, jumped %s, landed %s)"
			% [
				str(rearm.dropped),
				str(rearm.armed_while_overlapped),
				str(rearm.rearmed),
				str(rearm.jumped_after),
				str(rearm.landed_clear),
			]
		)
	)

	# (h) Determinism: the same jump-through twice, frame-exact.
	var trace_a: PackedVector2Array = await _trace_jump_through(player)
	var trace_b: PackedVector2Array = await _trace_jump_through(player)
	var drift := 0.0
	var same_length: bool = trace_a.size() == trace_b.size()
	if same_length:
		for i in range(trace_a.size()):
			drift = maxf(drift, trace_a[i].distance_to(trace_b[i]))
	_check(
		same_length and drift <= 0.01,
		(
			"(h) the same jump-through twice is frame-exact (max drift %.4f px, %d frames)"
			% [drift, trace_a.size()]
		)
	)

	if _failures == 0:
		print("ONE WAY PASS")
		quit(0)
	else:
		quit(1)


func _jump_through(player: CharacterBody2D) -> Dictionary:
	# From the ground under the ledge: a held jump (no cut on the rise),
	# released past the apex, then a landing poll. Returns whether the
	# jump fired, the airborne passage happened, the landing read and
	# where it landed.
	await _settle(player, Vector2(400.0, REST_Y))
	Input.action_press("jump")
	var jumped := false
	var airborne := false
	var rise := 0
	while rise < 40:
		await physics_frame
		rise += 1
		if player.velocity.y < 0.0:
			jumped = true
		elif jumped and player.velocity.y >= 0.0:
			break
	Input.action_release("jump")
	var landed := false
	var land_x := 0.0
	var land_y := -1.0
	var guard := 0
	while guard < 90:
		await physics_frame
		guard += 1
		if not player.is_on_floor():
			airborne = true
		elif airborne:
			landed = true
			land_x = player.position.x
			land_y = player.position.y
			break
	return {
		"jumped": jumped,
		"airborne": airborne,
		"landed": landed,
		"land_x": land_x,
		"land_y": land_y,
	}


func _trace_jump_through(player: CharacterBody2D) -> PackedVector2Array:
	# The (h) determinism trace: the same (a) jump-through with the
	# position recorded every physics frame until the ledge landing
	# (airborne first — the ground start reads as a floor).
	await _settle(player, Vector2(400.0, REST_Y))
	Input.action_press("jump")
	var trace := PackedVector2Array()
	var jumped := false
	var was_airborne := false
	var guard := 0
	while guard < 90:
		await physics_frame
		guard += 1
		trace.append(player.position)
		if player.velocity.y < 0.0:
			jumped = true
		if not player.is_on_floor():
			was_airborne = true
		elif jumped and was_airborne:
			break
	Input.action_release("jump")
	return trace


func _full_stop(player: CharacterBody2D) -> void:
	# Let a walk's momentum decay to a standstill before a reversed leg —
	# the deceleration through zero is honest player physics, not a ledge
	# snag, and each leg's monotone read starts from rest.
	Input.action_release("move_right")
	Input.action_release("move_left")
	var guard := 0
	while guard < 60:
		await physics_frame
		guard += 1
		if absf(player.velocity.x) < 1.0:
			return


func _walk_within(player: CharacterBody2D, action: StringName, target_x: float) -> Dictionary:
	# Walk one direction on the ledge until the target x, asserting the
	# floor holds and x moves monotonically every frame.
	Input.action_press(action)
	var monotone := true
	var last_x := player.position.x
	var floor_held := true
	var guard := 0
	while guard < 120:
		await physics_frame
		guard += 1
		if (
			(action == &"move_right" and player.position.x <= last_x + 0.001)
			or (action == &"move_left" and player.position.x >= last_x - 0.001)
		):
			monotone = false
		last_x = player.position.x
		if not player.is_on_floor():
			floor_held = false
		if action == &"move_right" and player.position.x >= target_x:
			break
		if action == &"move_left" and player.position.x <= target_x:
			break
	Input.action_release(action)
	return {"monotone": monotone, "floor_held": floor_held}


func _drop_chord(player: CharacterBody2D, ledge: LeafLedge) -> Dictionary:
	# The (c) chord: settle on the ledge, duck, press jump — the drop
	# fires — then watch the fall through the plane to the ground and
	# pin that no jump ever fires (not mid-fall, not on landing).
	await _settle(player, Vector2(400.0, LEDGE_A_STAND_Y))
	Input.action_press("crouch")
	for i in range(2):
		await physics_frame
	Input.action_press("jump")
	var dropped := false
	var guard := 0
	while guard < 8:
		await physics_frame
		guard += 1
		if ledge.is_dropped():
			dropped = true
			break
	Input.action_release("jump")
	Input.action_release("crouch")
	# The drop's own beat: the state reads DROPPED right now (the cycle
	# is still inside its window); captured before the re-arm can close
	# it.
	var dropped_flag := ledge.is_dropped()
	var passed_plane := false
	var landed_ground := false
	var jumped_after := false
	var frames := 0
	while frames < 60:
		await physics_frame
		frames += 1
		if player.velocity.y < -50.0:
			jumped_after = true
		if player.position.y > LEDGE_A_TOP:
			passed_plane = true
		if passed_plane and player.is_on_floor():
			landed_ground = true
			break
	for i in range(30):
		await physics_frame
		if player.velocity.y < -50.0:
			jumped_after = true
		if not player.is_on_floor():
			landed_ground = false
	return {
		"dropped": dropped,
		"passed_plane": passed_plane,
		"landed_ground": landed_ground,
		"jumped_after": jumped_after,
		"ledge_dropped_flag": dropped_flag,
	}


func _rearm_probe(player: CharacterBody2D, ledge: LeafLedge, shape: CollisionShape2D) -> Dictionary:
	# The (g) worst case: drop through, then press jump again the very
	# next frame — the buffer warm, the capsule still inside the rect —
	# and watch every frame until well past the re-arm: the shape must
	# never be armed while the capsule overlaps the rect, must re-arm
	# once clear, and the press must never fire (no coyote, no landing
	# jump).
	await _settle(player, Vector2(400.0, LEDGE_A_STAND_Y))
	Input.action_press("crouch")
	for i in range(2):
		await physics_frame
	Input.action_press("jump")
	for i in range(4):
		await physics_frame
	Input.action_release("jump")
	Input.action_release("crouch")
	# The immediate re-press: one frame after the drop branch fired.
	Input.action_press("jump")
	var dropped := false
	var armed_while_overlapped := false
	var rearmed := false
	var jumped_after := false
	var frames := 0
	while frames < 50:
		await physics_frame
		frames += 1
		if ledge.is_dropped():
			dropped = true
		if player.velocity.y < -50.0:
			jumped_after = true
		# Overlap: the standing capsule spans y [pos-16, pos+16] and x
		# [pos-10, pos+10]; the rect spans y [450, 462], x [330, 470].
		var overlap: bool = (
			player.position.y + 16.0 >= LEDGE_A_TOP
			and player.position.y - 16.0 <= LEDGE_A_TOP + 12.0
			and player.position.x + 10.0 > LEDGE_A_WEST
			and player.position.x - 10.0 < LEDGE_A_EAST
		)
		if overlap and not shape.disabled:
			armed_while_overlapped = true
		if not shape.disabled:
			rearmed = true
	Input.action_release("jump")
	# She must be down on the ground, settled, the press never fired.
	var landed_clear := false
	var settle := 0
	while settle < 30:
		await physics_frame
		settle += 1
		if player.velocity.y < -50.0:
			jumped_after = true
		if player.is_on_floor() and absf(player.position.y - REST_Y) < 1.5:
			landed_clear = true
			break
	for i in range(20):
		await physics_frame
		if player.velocity.y < -50.0:
			jumped_after = true
		if not player.is_on_floor():
			landed_clear = false
	return {
		"dropped": dropped,
		"armed_while_overlapped": armed_while_overlapped,
		"rearmed": rearmed,
		"jumped_after": jumped_after,
		"landed_clear": landed_clear,
	}


func _settle(player: CharacterBody2D, pos: Vector2) -> void:
	# Reposition, zero out, release every held action, and wait for the
	# floor — every start here is a ground or ledge start.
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
