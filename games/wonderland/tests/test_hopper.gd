extends SceneTree
## Headless test: the round-6 hopper critter, proven synthetically — a
## flat strip with a pit edge to the east (the strip simply ends; past
## its lip is the void): the pause→wind-up(squash)→hop cycle is
## frame-exact (the same 3-hop window twice from a reset), the readable
## wind-up squash reads on the body before every hop's impulse, the
## stomp kills without a heart and bounces the player, the fireball
## kills and the ball is spent, a ground touch costs a heart with
## knockback and i-frames holding a re-touch, `reset()` revives a dead
## hopper at its spawn with the cycle restarted, and the `hop_half`
## bounds hold over a long run — it never hops east past its bounds into
## the pit.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_hopper.gd

const GROUND_TOP := 500.0
const REST_Y := 484.0  # the ground rest center: feet 500, capsule top 468
# The strip ends at x 790 — beyond the lip is the void (the KILL_Y
# fall), the synthetic pit edge.
const PIT_EDGE := 790.0
# The hopper: spawned at (700, 488) with hop_half 60 → hop bounds
# 640…760, so the pit lip 790 sits 30 px east of the east bound — a
# bounds failure would carry it over the lip and into the pit. The
# hurt circle (r 16 at local (0, -8), the shared critter shape) reaches
# x ± 26 from the center.
const HOPPER_X := 700.0
const HOPPER_Y := 488.0
const HOP_HALF := 60.0
const BOUND_WEST := HOPPER_X - HOP_HALF
const BOUND_EAST := HOPPER_X + HOP_HALF
# The rich window: long enough for six hops — the hopper runs the
# whole bounds span (east bound, flip, back over spawn, west bound,
# flip) while the per-frame trace feeds (a) determinism, (b) the
# wind-up reads and (g) the bounds pin.
const WINDOW_A := 400
# The comparison window: three full hops land inside it — the
# observable cycle is 67 physics ticks (pause 30 + wind-up 18 + a
# 19-tick flight, and the reads lag the ticks by one), so the third
# landing reads at tick 201; 205 holds it with margin.
const WINDOW_B := 205
# The squash reads deep enough to call it a wind-up (the draw squash
# ramps 1.0 → 0.7 over windup_time; 0.95 is reached by wind-up
# tick 3).
const SQUASH_READ := 0.95
# Every launch must be preceded by at least this many consecutive
# squashed wind-up frames (windup_time is 18 ticks at 60 fps).
const WINDUP_FRAMES := 12

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic scene: one flat strip whose east end is the pit
	# edge, the hopper near that end, and the player starting far west
	# of the hop bounds.
	var strip := StaticBody2D.new()
	strip.position = Vector2(345.0, 550.0)
	var strip_shape := CollisionShape2D.new()
	var strip_rect := RectangleShape2D.new()
	strip_rect.size = Vector2(890.0, 100.0)  # spans x -100…790, top 500
	strip_shape.shape = strip_rect
	strip.add_child(strip_shape)
	root.add_child(strip)

	# The hopper scene loads at runtime (the test_brambling pattern):
	# the critter's script references the Audio autoload, so a parse-time
	# preload would compile it before the autoloads exist.
	var hopper: CharacterBody2D = load("res://scenes/critters/hopper.tscn").instantiate()
	hopper.hop_half = HOP_HALF
	root.add_child(hopper)
	hopper.position = Vector2(HOPPER_X, HOPPER_Y)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(200.0, REST_Y)
	root.add_child(player)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")

	# (a)+(b)+(g) — one rich trace: the reset re-phases the cycle from
	# frame zero, so window A and window B start from the identical
	# canonical state. (b) every launch is preceded by a squashed
	# wind-up with the impulse still held; (g) the bounds hold across
	# the whole run — six hops, both flips, never past the east bound,
	# never over the pit lip.
	var trace_a: Dictionary = await _trace_window(hopper, WINDOW_A)
	_check(
		(
			trace_a["landings"] >= 5
			and trace_a["windups_clean"]
			and trace_a["max_east"] <= BOUND_EAST + 0.5
			and trace_a["max_west"] >= BOUND_WEST - 0.5
			and trace_a["max_east"] < PIT_EDGE - 20.0
			and trace_a["min_room_east"] >= -0.5
			and trace_a["min_room_west"] >= -0.5
		),
		(
			"(g) the bounds hold over %d frames — %d landings, x span %.1f…%.1f (bounds %.0f…%.0f), pit lip %.0f never crossed"
			% [
				WINDOW_A,
				trace_a["landings"],
				trace_a["max_west"],
				trace_a["max_east"],
				BOUND_WEST,
				BOUND_EAST,
				PIT_EDGE,
			]
		)
	)
	_check(
		trace_a["windups_clean"] and trace_a["landings"] >= 5,
		(
			"(b) the wind-up squash precedes every hop (%d/%d launches clean, min %d squashed frames)"
			% [trace_a["clean_launches"], trace_a["launches"], trace_a["min_windup"]]
		)
	)

	# (a) Determinism: the same window from a fresh reset, frame-exact —
	# the first WINDOW_B frames of trace A against trace B (three hops
	# land inside the comparison window).
	var trace_b: Dictionary = await _trace_window(hopper, WINDOW_B)
	var drift := 0.0
	var same: bool = trace_a["positions"].size() >= WINDOW_B
	if same:
		for i in range(WINDOW_B):
			drift = maxf(drift, trace_a["positions"][i].distance_to(trace_b["positions"][i]))
	_check(
		(
			same
			and trace_b["positions"].size() == WINDOW_B
			and trace_b["landings"] >= 3
			and drift <= 0.001
		),
		(
			"(a) the same 3-hop window twice is frame-exact (max drift %.4f px, %d frames, %d landings)"
			% [drift, WINDOW_B, trace_b["landings"]]
		)
	)

	# (c) The stomp: fall onto it — hopper dead, no heart lost, the
	# player bounced up (a misclassification would have cost a heart).
	# The fresh reset parks the hopper in its 30-tick pause, longer
	# than the fall, so the stomp reads a standing hopper.
	hopper.reset()
	gs.restore_hearts()
	player.global_position = Vector2(HOPPER_X, GROUND_TOP - 60.0)
	player.velocity = Vector2(0.0, 100.0)
	var stomped := false
	var stomp_guard := 0
	while not stomped and stomp_guard < 30:
		await physics_frame
		stomp_guard += 1
		if hopper.is_dead:
			stomped = true
	await physics_frame
	_check(
		stomped and gs.hearts == 3 and player.velocity.y < 0.0,
		"(c) a stomp kills without a heart and bounces the player up"
	)

	# (f) reset() revives at spawn: the dead hopper comes back alive,
	# upright, visible, on its feet at the spawn, and the restarted
	# cycle winds up and hops again.
	hopper.reset()
	var revived_state: bool = (
		not hopper.is_dead
		and absf(hopper.global_position.x - HOPPER_X) < 0.01
		and absf(hopper.global_position.y - HOPPER_Y) < 0.5
		and hopper.scale == Vector2.ONE
		and absf(hopper.modulate.a - 1.0) < 0.001
	)
	var revived_hop := false
	var revive_guard := 0
	while not revived_hop and revive_guard < 70:
		await physics_frame
		revive_guard += 1
		if not hopper.is_on_floor():
			revived_hop = true
	_check(
		revived_state and revived_hop,
		"(f) reset() revives the hopper at its spawn and it hops again"
	)

	# (d) A fireball kills it and the ball is spent (no pierce). The
	# fresh reset parks the hopper through the shot's flight.
	hopper.reset()
	gs.restore_hearts()
	await _settle(player, Vector2(600.0, REST_Y))
	player.facing = 1
	gs.start_wonder(&"embers")
	await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	var shot := false
	var shot_guard := 0
	while not shot and shot_guard < 45:
		await physics_frame
		shot_guard += 1
		if hopper.is_dead:
			shot = true
	# The ball's queue_free is deferred — one frame later it is truly gone.
	await physics_frame
	gs.end_wonder()
	_check(
		shot and get_nodes_in_group("fireball").is_empty(),
		"(d) a fireball kills the hopper and the ball is freed"
	)

	# (e) A ground walk into it costs a heart with a knockback away,
	# and the i-frames hold a re-touch: walking back into the hopping
	# critter inside the invuln window costs nothing more.
	hopper.reset()
	gs.restore_hearts()
	await _settle(player, Vector2(640.0, REST_Y))
	var hit_x := 0.0
	var hit_vx := 0.0
	var hit := false
	Input.action_press("move_right")
	var walk_guard := 0
	while not hit and walk_guard < 60:
		await physics_frame
		walk_guard += 1
		if gs.hearts == 2:
			hit = true
			hit_x = player.global_position.x
			hit_vx = player.velocity.x
	# The i-frame hold: still walking east through the invuln window,
	# the hurt poll keeps firing take_damage and it keeps no-op-ing —
	# 45 frames inside the 60-frame window, back inside the hurt
	# reach, the bar must still read two.
	var hold := 0
	var re_touched := false
	while hold < 45:
		await physics_frame
		hold += 1
		if absf(player.global_position.x - hopper.global_position.x) < 26.0:
			re_touched = true
		if gs.hearts != 2:
			break
	Input.action_release("move_right")
	_check(
		hit and gs.hearts == 2 and hit_vx < 0.0 and hit_x < HOPPER_X and re_touched,
		(
			"(e) a ground touch costs a heart and knocks back west (hearts %d, hit vx %.1f, re-touched %s)"
			% [gs.hearts, hit_vx, str(re_touched)]
		)
	)

	if _failures == 0:
		print("HOPPER PASS")
		quit(0)
	else:
		quit(1)


func _trace_window(hopper: CharacterBody2D, frames: int) -> Dictionary:
	# The canonical window: reset (the cycle re-phases from frame
	# zero), then `frames` physics frames with the full per-frame
	# read — position, the wind-up flag, the squash, the held impulse,
	# floor contact. Landings count the airborne→floor transitions;
	# launches count the floor→airborne ones, each checked for its
	# preceding squashed wind-up run.
	hopper.reset()
	var positions := PackedVector2Array()
	var landings := 0
	var launches := 0
	var clean_launches := 0
	var windup_run := 0
	var min_windup := 999
	var max_east := -9999.0
	var max_west := 9999.0
	var min_room_east := 9999.0
	var min_room_west := 9999.0
	var on_floor_last := true
	for i in range(frames):
		await physics_frame
		positions.append(hopper.global_position)
		max_east = maxf(max_east, hopper.global_position.x)
		max_west = minf(max_west, hopper.global_position.x)
		min_room_east = minf(min_room_east, (BOUND_EAST) - hopper.global_position.x)
		min_room_west = minf(min_room_west, hopper.global_position.x - BOUND_WEST)
		var floor_now: bool = hopper.is_on_floor()
		if on_floor_last and not floor_now:
			# A launch: consume the wind-up run BEFORE this read's winding
			# check clears it — the launch read is already airborne, so
			# the run it must show is the one through the last wind-up
			# read (the impulse was held through every counted frame).
			launches += 1
			if windup_run >= WINDUP_FRAMES:
				clean_launches += 1
			min_windup = mini(min_windup, windup_run)
			windup_run = 0
		elif not on_floor_last and floor_now:
			landings += 1
		# The wind-up read: the squash rides the draw transform, never
		# the node scale (that scales the collision), so the seam is the
		# squash_scale accessor.
		var winding: bool = hopper.is_winding_up()
		if winding and hopper.squash_scale().y <= SQUASH_READ and hopper.velocity.x == 0.0:
			windup_run += 1
		else:
			windup_run = 0
		on_floor_last = floor_now
	return {
		"positions": positions,
		"landings": landings,
		"launches": launches,
		"clean_launches": clean_launches,
		"min_windup": min_windup,
		"windups_clean": launches >= 3 and clean_launches == launches,
		"max_east": max_east,
		"max_west": max_west,
		"min_room_east": min_room_east,
		"min_room_west": min_room_west,
	}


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
