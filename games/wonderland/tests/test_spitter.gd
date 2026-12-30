extends SceneTree
## Headless test: the round-6 spitter plant, proven synthetically — a
## flat strip with the plant mid-strip: the trigger band gates the
## whole cycle (nothing runs with the player outside it), the wind-up
## squash telegraphs the lob before it fires, the spore shot flies the
## closed-form parabola frame-exact (and the cycle re-arms on the
## settle's last tick while the player stays in band, the second arc
## identical to the first), a shot's touch costs a heart with knockback
## and the i-frames hold a plant touch, the shot pops on ground
## contact, the stomp kills without a heart and bounces the player,
## the fireball kills it with the ball spent, and a dead plant never
## fires.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_spitter.gd

const GROUND_TOP := 500.0
const REST_Y := 484.0  # the ground rest center: feet 500, capsule top 468
const TICK := 1.0 / 60.0
# The plant sits mid-strip; its trigger band (110) spans 590–810, the
# hurt circle's reach 26 px either side.
const PLANT_X := 700.0
const PLANT_Y := 488.0
const MUZZLE_Y: float = PLANT_Y - 22.0  # the spit-tube mouth: 466
# The lob recipe the plant reads at the lob tick (the trace player
# parks east of the plant, so the direction reads east).
const LOB_VX := 150.0
const LOB_VY := -300.0
const SHOT_GRAVITY := 1500.0
# Parked far west for the band gate — 450 px outside the band.
const FAR_X := 250.0
# The trace park: inside the band, east of the plant, outside the
# hurt reach and west of the arc's descent band — the parked player
# never intercepts the lobs (the arcs pass over her head and pop
# ~73 px east of the plant).
const TRACE_X := 740.0
# The hit park: inside the band, dead in the arc's descent band — the
# lob clips the walker on the way down, the shot's x clearly west of
# hers so the knockback reads east, away from the shot.
const HIT_X := 780.0
# The fireball stand: inside the band, west of the plant.
const SHOOT_X := 600.0
# The wind-up squash read: the draw squash ramps 1.0 → 0.7 over
# windup_time (30 ticks); 0.95 is reached by wind-up tick 5.
const SQUASH_READ := 0.95
const SQUASH_DEEP := 0.85
# Every lob must be preceded by at least this many consecutive
# squashed wind-up frames (windup_time is 30 ticks at 60 fps).
const WINDUP_FRAMES := 12
# The cycle arithmetic in observable ticks: the wind-up runs 30 ticks
# from the trigger, the settle 48, so the re-arm lob lands 78 ticks
# after the previous lob.
const WINDUP_TICKS := 30
const REARM_TICKS := 78
# The shot's flight to the ground: ~29 ticks — 45 guards the trace.
const FLIGHT_GUARD := 45
# The re-arm wait after a shot's pop: ~49 ticks to the next lob.
const REARM_GUARD := 70

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic scene: one flat strip, the plant mid-strip, the
	# player starting far west of the band.
	var strip := StaticBody2D.new()
	strip.position = Vector2(500.0, 550.0)
	var strip_shape := CollisionShape2D.new()
	var strip_rect := RectangleShape2D.new()
	strip_rect.size = Vector2(1200.0, 100.0)  # spans x -100…1100, top 500
	strip_shape.shape = strip_rect
	strip.add_child(strip_shape)
	root.add_child(strip)

	# The plant scene loads at runtime (the test_brambling pattern):
	# the critter's script references the Audio autoload, so a parse-time
	# preload would compile it before the autoloads exist. The position
	# lands after add_child (the hopper's harness order — the spawn
	# capture at _ready reads it).
	var plant: StaticBody2D = load("res://scenes/hazards/spitter_plant.tscn").instantiate()
	root.add_child(plant)
	plant.position = Vector2(PLANT_X, PLANT_Y)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(FAR_X, REST_Y)
	root.add_child(player)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")

	# (a) The trigger-band gate: with the player parked 450 px west,
	# nothing runs — no wind-up, no squash, no shot — over a window
	# longer than a whole cycle (wind-up 30 + settle 48).
	var gate_clean := true
	for i in range(100):
		await physics_frame
		if plant.is_winding_up() or plant.squash_scale() != Vector2.ONE:
			gate_clean = false
		if get_nodes_in_group("spore_shot").size() > 0:
			gate_clean = false
	_check(gate_clean, "(a) with the player outside the band no cycle runs (100 clean ticks)")

	# (b)+(c)+(e) — one shared window: the trace player steps into the
	# band; the wind-up telegraph builds to the lob; the shot's arc is
	# traced tick by tick to its ground pop; the cycle re-arms while
	# she stays and the second arc is traced too.
	await _settle(player, Vector2(TRACE_X, REST_Y))
	var windup_first := -1
	var windup_run := 0
	var telegraph_run := 0
	var min_squash := 2.0
	var lob_tick := -1
	var shot1: Area2D = null
	var ticks := 0
	while ticks < 130 and lob_tick < 0:
		await physics_frame
		ticks += 1
		var winding: bool = plant.is_winding_up()
		var squash_y: float = plant.squash_scale().y
		min_squash = minf(min_squash, squash_y)
		if winding:
			if windup_first < 0:
				windup_first = ticks
			if squash_y <= SQUASH_READ:
				windup_run += 1
				telegraph_run = maxi(telegraph_run, windup_run)
			else:
				windup_run = 0
		if get_nodes_in_group("spore_shot").size() > 0:
			shot1 = get_nodes_in_group("spore_shot")[0] as Area2D
			lob_tick = ticks
	_check(
		(
			windup_first >= 1
			and windup_first <= 4
			and telegraph_run >= WINDUP_FRAMES
			and min_squash <= SQUASH_DEEP
			and lob_tick - windup_first >= WINDUP_TICKS - 2
			and lob_tick - windup_first <= WINDUP_TICKS + 2
		),
		(
			"(b) the wind-up squash telegraphs the lob (first read %d, %d squashed frames, squash %.2f, lob at wind-up+%d)"
			% [windup_first, telegraph_run, min_squash, lob_tick - windup_first]
		)
	)

	# The lob reads are captured while the shot lives — a freed node
	# answers nothing, and a freed instance compares equal to null, so
	# the lob flags are read here too, before the traces free the shots
	# (the arc check replays the values below).
	var spawn1 := Vector2.ZERO
	var vel1 := Vector2.ZERO
	var lobbed1 := shot1 != null
	if lobbed1:
		spawn1 = shot1.spawn_point()
		vel1 = shot1.launch_velocity()
	# The first arc, traced to its pop: positions, times, and the
	# ground-contact read for (e).
	var trace1 := await _trace_shot(shot1, FLIGHT_GUARD)
	# The re-arm: the player stays in the band, so the cycle winds up
	# and lobs again — REARM_TICKS after the previous lob. The trace's
	# own frames count toward the physical cadence (the arc's ~30
	# ticks of flight pass inside the settle window).
	var shot2: Area2D = null
	var rearm_waited := 0
	while rearm_waited < REARM_GUARD and shot2 == null:
		await physics_frame
		rearm_waited += 1
		if get_nodes_in_group("spore_shot").size() > 0:
			shot2 = get_nodes_in_group("spore_shot")[0] as Area2D
	var spawn2 := Vector2.ZERO
	var vel2 := Vector2.ZERO
	var lobbed2 := shot2 != null
	if lobbed2:
		spawn2 = shot2.spawn_point()
		vel2 = shot2.launch_velocity()
	var trace2 := await _trace_shot(shot2, FLIGHT_GUARD)
	var rearm_cadence: int = trace1["ticks"] + rearm_waited

	var arc_ok := (
		_arc_matches_form(spawn1, vel1, trace1) and _arc_matches_form(spawn2, vel2, trace2)
	)
	var recipe_ok: bool = (
		lobbed1
		and lobbed2
		and absf(vel1.x - LOB_VX) <= 0.001
		and absf(vel1.y - LOB_VY) <= 0.001
		and spawn1.distance_to(Vector2(PLANT_X, MUZZLE_Y)) <= 0.001
		and absf(vel2.x - LOB_VX) <= 0.001
		and absf(vel2.y - LOB_VY) <= 0.001
		and spawn2.distance_to(spawn1) <= 0.001
	)
	var twin_ok: bool = (
		trace1["positions"].size() == trace2["positions"].size()
		and trace1["positions"].size() >= 25
	)
	var drift := 0.0
	if twin_ok:
		for i in range(trace1["positions"].size()):
			drift = maxf(drift, trace1["positions"][i].distance_to(trace2["positions"][i]))
	_check(
		(
			arc_ok
			and recipe_ok
			and twin_ok
			and drift <= 0.001
			and rearm_cadence >= REARM_TICKS - 2
			and rearm_cadence <= REARM_TICKS + 2
		),
		(
			"(c) the lob arc matches the closed form frame-exact, twice (re-arm +%d ticks, twin drift %.4f px)"
			% [rearm_cadence, drift]
		)
	)

	# (d) Shot contact damage: the player parks in the descent band —
	# the lob clips her on the way down. One heart, knockback away
	# from the shot, and the i-frames hold a plant touch: walking into
	# the bulb inside the invuln window costs nothing more.
	plant.reset()
	gs.restore_hearts()
	await _settle(player, Vector2(HIT_X, REST_Y))
	var hit := false
	var hit_vx := 0.0
	var hit_guard := 0
	while not hit and hit_guard < 90:
		await physics_frame
		hit_guard += 1
		if gs.hearts == 2:
			hit = true
			hit_vx = player.velocity.x
	# The i-frame hold: straight back to the plant, walk into the hurt
	# reach, and stand pressed against the bulb while the window
	# lasts — the poll keeps firing take_damage and it keeps
	# no-op-ing.
	await _settle(player, Vector2(TRACE_X, REST_Y))
	Input.action_press("move_left")
	var inside := false
	var inside_guard := 0
	while not inside and inside_guard < 20:
		await physics_frame
		inside_guard += 1
		if absf(player.global_position.x - PLANT_X) <= 26.0:
			inside = true
	var hold := 0
	while hold < 45:
		await physics_frame
		hold += 1
		if gs.hearts != 2:
			break
	Input.action_release("move_left")
	await _settle(player, Vector2(FAR_X, REST_Y))
	_check(
		hit and gs.hearts == 2 and hit_vx > 0.0 and inside,
		(
			"(d) a shot's touch costs a heart and knocks back (hearts %d, hit vx %.1f, i-frame re-touch held)"
			% [gs.hearts, hit_vx]
		)
	)
	# Out of band the last armed wind-up still completes (an honest
	# telegraph) — drain its spore before the next section's sky is
	# asserted.
	await _drain_spores(plant)

	# (e) The shot despawns on ground contact — the first arc's pop
	# read: a full flight, then gone, the last position down at the
	# strip's top on the flat east of the plant.
	_check(
		(
			trace1["freed"]
			and trace1["positions"].size() >= 25
			and trace1["last"].y >= 485.0
			and trace1["last"].y <= 500.0
			and trace1["last"].x >= PLANT_X + 60.0
			and trace1["last"].x <= PLANT_X + 80.0
		),
		(
			"(e) the shot pops on ground contact (freed after %d reads, last at %.1f, %.1f)"
			% [trace1["positions"].size(), trace1["last"].x, trace1["last"].y]
		)
	)

	# (f) The stomp: fall onto the bulb — plant dead, no heart lost,
	# the player bounced up (a misclassification would have cost a
	# heart).
	plant.reset()
	gs.restore_hearts()
	player.global_position = Vector2(PLANT_X, GROUND_TOP - 60.0)
	player.velocity = Vector2(0.0, 100.0)
	var stomped := false
	var stomp_guard := 0
	while not stomped and stomp_guard < 30:
		await physics_frame
		stomp_guard += 1
		if plant.is_dead:
			stomped = true
	await physics_frame
	_check(
		stomped and gs.hearts == 3 and player.velocity.y < 0.0,
		"(f) a stomp kills without a heart and bounces the player up"
	)

	# (g) A fireball kills it and the ball is spent (no pierce) — the
	# StaticBody routing the Brambling rides, unchanged. The stand is
	# taken while the plant is still dead (no cycle to race) and the
	# reset arms fresh — the kill lands well inside the wind-up.
	await _settle(player, Vector2(SHOOT_X, REST_Y))
	plant.reset()
	gs.restore_hearts()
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
		if plant.is_dead:
			shot = true
	# The ball's queue_free is deferred — one frame later it is truly gone.
	await physics_frame
	gs.end_wonder()
	_check(
		shot and get_nodes_in_group("fireball").is_empty(),
		"(g) a fireball kills the plant and the ball is freed"
	)

	# (h) A dead plant never fires: the player stands in the band
	# beside the corpse for longer than a whole cycle — no wind-up,
	# no shot, the spore lane stays empty.
	var dead_silent := true
	for i in range(100):
		await physics_frame
		if plant.is_winding_up() or get_nodes_in_group("spore_shot").size() > 0:
			dead_silent = false
	_check(
		dead_silent and plant.is_dead,
		"(h) a dead plant never fires (100 silent ticks, player in band)"
	)

	if _failures == 0:
		print("SPITTER PASS")
		quit(0)
	else:
		quit(1)


func _trace_shot(shot: Area2D, max_frames: int) -> Dictionary:
	# The canonical arc window: per-frame reads of the shot's position
	# and closed-form time, until the node is freed (the deferred free
	# leaves the pop tick readable — the last position is the ground
	# contact itself). A null shot (a missed lob) traces empty and the
	# checks read it as a failure. `ticks` is the physics time the
	# trace consumed — the re-arm cadence counts it.
	var positions := PackedVector2Array()
	var times: Array[float] = []
	var last := Vector2.ZERO
	var freed := false
	var frames := 0
	while frames < max_frames and not freed:
		await physics_frame
		if shot == null or not is_instance_valid(shot):
			freed = true
			continue
		positions.append(shot.global_position)
		times.append(shot.shot_time())
		last = shot.global_position
		frames += 1
	var consumed := frames + (1 if freed else 0)
	return {
		"positions": positions,
		"times": times,
		"last": last,
		"freed": freed,
		"ticks": consumed,
	}


func _arc_matches_form(spawn: Vector2, vel: Vector2, trace: Dictionary) -> bool:
	# The frame-exact read: the time steps exactly one tick per frame
	# from a fresh-lob zero, the position is the closed form at that
	# time, and the form recomputed from the launch reads (the test's
	# own arithmetic) agrees.
	var times: Array[float] = trace["times"]
	var positions: PackedVector2Array = trace["positions"]
	if times.size() < 25 or positions.size() != times.size():
		return false
	var t0: float = times[0]
	if t0 < -0.000001 or t0 > 2.5 * TICK:
		return false
	for i in range(times.size()):
		var t := t0 + float(i) * TICK
		if absf(times[i] - t) > 0.000001:
			return false
		var expected := Vector2(
			spawn.x + vel.x * t, spawn.y + vel.y * t + 0.5 * SHOT_GRAVITY * t * t
		)
		if positions[i].distance_to(expected) > 0.001:
			return false
	return true


func _drain_spores(plant: StaticBody2D) -> void:
	# Out of band the plant still finishes an armed wind-up (the lob
	# always comes) — wait the last spore out of the sky so the next
	# section reads a clean lane.
	var waited := 0
	while waited < 150:
		await physics_frame
		waited += 1
		if get_nodes_in_group("spore_shot").is_empty() and not plant.is_winding_up():
			return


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
