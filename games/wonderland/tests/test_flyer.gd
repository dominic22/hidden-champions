extends SceneTree
## Headless test: the round-6 flyer critter, proven synthetically — a
## flat strip with a flyer lane whose dip reaches down into the jump
## band above the ground: the analytic lane is frame-exact (the
## position is the closed form at the tick's time, and the same flight
## window twice from a reset is bit-identical), the stomp at the lane's
## lowest point kills without a heart and bounces the player, the
## fireball kills it mid-lane and the ball is spent (the physics-body
## routing is the point — an Area2D critter would be invisible to the
## shot), a walking touch into the flyer's low sweep costs a heart with
## knockback and the i-frames hold a re-touch, and `reset()` revives a
## dead flyer at its lane origin with the flight re-phased from zero.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_flyer.gd

const GROUND_TOP := 500.0
const REST_Y := 484.0  # the ground rest center: feet 500, capsule top 468
const TICK := 1.0 / 60.0
# The lane: a diagonal sweep whose lowest point (the dip) hangs 20 px
# over the ground — the hurt circle at the dip reaches down to y 488,
# grazing a walker's capsule top (468), exactly the level's planned
# graze read. The dip lands at the lane's east end, tick 45 after a
# reset (t = period/4), and the sine's turning point dwells there.
const ORIGIN := Vector2(700.0, 420.0)
const AMPLITUDE := Vector2(60.0, 60.0)
const PERIOD := 3.0
const DIP := ORIGIN + AMPLITUDE
const DIP_Y: float = DIP.y
# The dip tick after a reset — sin(TAU * t / period) first peaks at
# t = period/4 (45 physics ticks), where the flyer is momentarily
# still: the stomp and fireball windows both aim there.
const DIP_TICK := 45
# The rich window: from a reset the trace covers the whole first dip
# and back up past the lane's crest crossing.
const TRACE_FRAMES := 90
# The player's parked x during the traces — far west of the lane's hurt
# reach (the dip's hurt circle spans x 744…776).
const PARK_X := 300.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic scene: one flat strip, the flyer on its lane, the
	# player parked far west of the lane's reach.
	var strip := StaticBody2D.new()
	strip.position = Vector2(600.0, 550.0)
	var strip_shape := CollisionShape2D.new()
	var strip_rect := RectangleShape2D.new()
	strip_rect.size = Vector2(700.0, 100.0)  # spans x 250…950, top 500
	strip_shape.shape = strip_rect
	strip.add_child(strip_shape)
	root.add_child(strip)

	# The flyer scene loads at runtime (the test_brambling pattern):
	# the critter's script references the Audio autoload, so a parse-time
	# preload would compile it before the autoloads exist. The position
	# lands after add_child (the hopper's harness order — the origin
	# capture at _ready reads it).
	var flyer: AnimatableBody2D = load("res://scenes/critters/flyer.tscn").instantiate()
	flyer.amplitude = AMPLITUDE
	flyer.period = PERIOD
	root.add_child(flyer)
	flyer.position = ORIGIN

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(PARK_X, REST_Y)
	root.add_child(player)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")

	# (a) The path's determinism, first window: the position is the
	# closed form at the observed tick time — the test's own arithmetic
	# computes the expected lane point, and the flight time steps
	# exactly one tick per frame, never drifting. The window spans the
	# dip, so the lane's lowest point is witnessed inside it.
	var trace_a: Dictionary = await _trace(flyer, TRACE_FRAMES)
	var t0: float = trace_a["times"][0]
	var step_ok := t0 >= 0.0 and t0 <= 2.5 * TICK
	var form_ok := true
	for i in range(TRACE_FRAMES):
		var t := t0 + float(i) * TICK
		if absf(float(trace_a["times"][i]) - t) > 0.000001:
			step_ok = false
		var expected: Vector2 = ORIGIN + AMPLITUDE * sin(TAU * t / PERIOD)
		if trace_a["positions"][i].distance_to(expected) > 0.001:
			form_ok = false
	var dip_seen := -9999.0
	for i in range(TRACE_FRAMES):
		dip_seen = maxf(dip_seen, trace_a["positions"][i].y)
	_check(
		step_ok and form_ok and dip_seen >= DIP_Y - 10.0,
		(
			"(a) the position is the closed form at t, one tick per frame (dip y %.1f witnessed in-window)"
			% dip_seen
		)
	)

	# (b) The stomp at the dip: the flyer reset so its dip lands DIP_TICK
	# ticks in, the player dropped from above the dip a few ticks early
	# — the fall meets the dwell (the sine's turning point), the
	# capsule bottom crosses the hurt circle while still above the
	# centerline, and the poll classifies the stomp. A misread would
	# cost a heart; the bounce is the reward.
	gs.restore_hearts()
	flyer.reset()
	await _wait_ticks(DIP_TICK - 7)
	player.global_position = Vector2(DIP.x, DIP.y - 50.0)
	player.velocity = Vector2(0.0, 100.0)
	var stomped := false
	var death_y := 0.0
	var stomp_guard := 0
	while not stomped and stomp_guard < 25:
		await physics_frame
		stomp_guard += 1
		if flyer.is_dead:
			stomped = true
			death_y = flyer.global_position.y
	await physics_frame
	_check(
		stomped and gs.hearts == 3 and player.velocity.y < 0.0 and death_y >= DIP_Y - 10.0,
		(
			"(b) a stomp at the dip kills without a heart and bounces the player up (death y %.1f)"
			% death_y
		)
	)

	# (c) The fireball kills it and the ball is spent (no pierce) — the
	# physics-body routing is the point: the shot's body_entered sees
	# the AnimatableBody2D and the critter routing pops it. The shot
	# rides the same dip dwell: fired a shade before the dip tick, the
	# ball meets the dwelling flyer at the lane's lowest corner.
	flyer.reset()
	await _settle(player, Vector2(600.0, REST_Y))
	await _wait_ticks(DIP_TICK - 20)
	gs.start_wonder(&"embers")
	await physics_frame
	Input.action_press("shoot")
	await physics_frame
	Input.action_release("shoot")
	var shot := false
	var shot_guard := 0
	while not shot and shot_guard < 40:
		await physics_frame
		shot_guard += 1
		if flyer.is_dead:
			shot = true
	# The ball's queue_free is deferred — one frame later it is truly gone.
	await physics_frame
	gs.end_wonder()
	_check(
		shot and get_nodes_in_group("fireball").is_empty(),
		"(c) a fireball kills the flyer and the ball is freed"
	)

	# (d) A walking touch into the flyer's low sweep costs a heart with
	# a knockback away, and the i-frames hold a re-touch: walking back
	# into the grazing dip inside the invuln window costs nothing more.
	flyer.reset()
	await _settle(player, Vector2(600.0, REST_Y))
	gs.restore_hearts()
	var hit_x := 0.0
	var hit_vx := 0.0
	var hit := false
	Input.action_press("move_right")
	var walk_guard := 0
	while not hit and walk_guard < 90:
		await physics_frame
		walk_guard += 1
		if gs.hearts == 2:
			hit = true
			hit_x = player.global_position.x
			hit_vx = player.velocity.x
	# The i-frame hold: still walking east through the invuln window,
	# the hurt poll keeps firing take_damage and it keeps no-op-ing —
	# 45 frames inside the 60-frame window, the bar must still read two.
	var hold := 0
	while hold < 45:
		await physics_frame
		hold += 1
		if gs.hearts != 2:
			break
	Input.action_release("move_right")
	_check(
		hit and gs.hearts == 2 and hit_vx < 0.0 and hit_x < DIP.x,
		(
			"(d) a mid-flight touch costs a heart and knocks back west (hearts %d, hit vx %.1f)"
			% [gs.hearts, hit_vx]
		)
	)

	# (e) reset() revives at the lane's origin: the corpse comes back
	# alive, upright and fully visible at the origin, the ticker
	# rewound to zero — and the flight runs again, leaving the origin
	# on the closed form's sweep (the reset re-phases the whole lane).
	flyer.die()
	var corpse_dead: bool = flyer.is_dead
	flyer.reset()
	var revived_state: bool = (
		not flyer.is_dead
		and flyer.global_position.distance_to(ORIGIN) < 0.01
		and flyer.scale == Vector2.ONE
		and absf(flyer.modulate.a - 1.0) < 0.001
	)
	await _wait_ticks(14)
	var flies_again: bool = (
		flyer.global_position.distance_to(ORIGIN) > 20.0
		and flyer.global_position.distance_to(flyer.lane_position(flyer.flight_time())) < 0.001
	)
	_check(
		corpse_dead and revived_state and flies_again,
		"(e) reset() revives the flyer at its lane origin and it flies again"
	)

	# (f) Determinism: the same flight window from a fresh reset,
	# frame-exact — trace B against trace A, position by position.
	await _settle(player, Vector2(PARK_X, REST_Y))
	var trace_b: Dictionary = await _trace(flyer, TRACE_FRAMES)
	var drift := 0.0
	for i in range(TRACE_FRAMES):
		drift = maxf(drift, trace_a["positions"][i].distance_to(trace_b["positions"][i]))
	_check(
		drift <= 0.001,
		"(f) the same flight window twice is frame-exact (max drift %.4f px)" % drift
	)

	if _failures == 0:
		print("FLYER PASS")
		quit(0)
	else:
		quit(1)


func _trace(flyer: AnimatableBody2D, frames: int) -> Dictionary:
	# The canonical window: reset (the flight re-phases from tick
	# zero), then `frames` physics frames with the per-frame read — the
	# position and the flight time.
	flyer.reset()
	var positions := PackedVector2Array()
	var times: Array[float] = []
	for i in range(frames):
		await physics_frame
		positions.append(flyer.global_position)
		times.append(flyer.flight_time())
	return {"positions": positions, "times": times}


func _wait_ticks(ticks: int) -> void:
	for i in range(ticks):
		await physics_frame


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
