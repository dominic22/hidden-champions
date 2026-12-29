extends SceneTree
## Headless test: the springy bounce flower — round 5's sanctioned
## launcher, proven synthetically. A flat strip, one pad at the ground
## line (its r-12 circle riding 16 px above, at the bloom), and a rise-80
## plateau no jump can top (apex 67.5 < 80). The geometric guard bounces
## only a genuine falling landing (≈ −650 within a frame, apex ≥ 130
## above the rest pose); a flat walk-past never fires; the bounce carries
## onto the plateau; re-landing bounces again (idempotent pad); the same
## drop is frame-exact 3×; a fireball passes the pad unimpeded; and in
## the LEVEL scene every bounce flower sits ≥ 300 px from every gate band
## (live node positions — vacuous until the zone tasks place flowers,
## real thereafter).
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_bounce_flower.gd

const FIREBALL_SCENE := preload("res://scenes/wonders/fireball.tscn")
const GROUND_TOP := 500.0
const REST_Y := 484.0  # GROUND_TOP - 16: the capsule center at rest
const PAD_X := 600.0
const DROP_Y := 380.0  # 104 px above the rest pose — a jump-height fall
# The launch reading window: the flower polls before the player's step,
# so the first negative frame reads −650 (or −625 once gravity has bitten)
# — one gravity tick of slack either way. Anything weaker — the stomp's
# −300, the jump's −450 — fails the window.
const LAUNCH_MIN := -660.0
const LAUNCH_MAX := -600.0
# The launch impulse's apex: 650²/(2·1500) ≈ 140.8 above the launch point
# (mid-pad, capsule center ~459…468) — ≥ 130 above the rest pose with
# room to spare; the jump's 67.5 apex can never reach it.
const MIN_APEX_RISE := 130.0
# The gate band rule: a band spans gate x ± 20, and no flower may sit
# within 300 px of one — the placements' pinned rule, read live.
const BAND_HALF := 20.0
const CLEARANCE := 300.0
# Long enough to cover the launch, the apex and the fall-back refire.
const TRACE_FRAMES := 75

var _failures := 0
var _last_launch := 0.0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic scene: a flat strip (top 500), the pad flower at the
	# ground line, and the player. The flower polls before the player's
	# step (added first), so launch readings are deterministic.
	var strip := StaticBody2D.new()
	strip.position = Vector2(700.0, 550.0)
	var strip_shape := CollisionShape2D.new()
	var strip_rect := RectangleShape2D.new()
	strip_rect.size = Vector2(1400.0, 100.0)  # spans x 0…1400, top 500
	strip_shape.shape = strip_rect
	strip.add_child(strip_shape)
	root.add_child(strip)

	var flower: Area2D = load("res://scenes/props/bounce_flower.tscn").instantiate()
	flower.position = Vector2(PAD_X, GROUND_TOP)
	root.add_child(flower)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(200.0, REST_Y)
	root.add_child(player)
	await physics_frame
	await physics_frame

	# (a) A falling landing bounces: dropped from rest 104 px above the
	# pad with no input, the first negative frame reads ≈ −650 within a
	# frame, and the apex rises ≥ 130 above the rest pose. The fall
	# arrives at ~490 px/s — an 8-px step, far under the 12-px window the
	# geometric guard samples, so it can never be skipped.
	var flight_a: Dictionary = await _drop_and_bounce(player)
	_check(
		(
			flight_a["fired"]
			and flight_a["launch"] >= LAUNCH_MIN
			and flight_a["launch"] <= LAUNCH_MAX
			and REST_Y - flight_a["apex_y"] >= MIN_APEX_RISE
		),
		(
			"(a) a falling landing bounces (launch %.1f, apex rise %.1f ≥ 130)"
			% [flight_a["launch"], REST_Y - flight_a["apex_y"]]
		)
	)

	# (d) The same flight falls back onto the pad and bounces again —
	# idempotent, no cooldown, no spent state. The fall-back arrives at
	# ~650 px/s — a 10.8-px step, still inside the window.
	var refire := await _wait_refire(player)
	_check(
		refire >= LAUNCH_MIN and refire <= LAUNCH_MAX,
		"(d) re-landing bounces again (launch %.1f)" % refire
	)

	# (b) A flat walk-past never fires: run east straight through the
	# pad's circle — floor jitter stays tiny, the capsule bottom never
	# rises above the bloom center, no launch of any strength.
	await _settle(player, Vector2(200.0, REST_Y))
	Input.action_press("move_right")
	var b_launched := false
	var b_highest := 0.0
	var b_floor := true
	var b_guard := 0
	while player.position.x < 760.0 and b_guard < 180:
		await physics_frame
		b_guard += 1
		if player.velocity.y <= -50.0:
			b_launched = true
		b_highest = maxf(b_highest, REST_Y - player.position.y)
		if not player.is_on_floor():
			b_floor = false
	Input.action_release("move_right")
	_check(
		not b_launched and b_floor and b_highest <= 0.5 and player.position.x > PAD_X + 20.0,
		(
			"(b) a flat walk-past never fires (walked to %.1f, max rise %.2f)"
			% [player.position.x, b_highest]
		)
	)

	# (f) A fireball passes the pad unimpeded: an Area2D pad is no solid
	# body to the ball and no torch to its routing — it flies clean
	# through the pad's circle, level with the bloom.
	var ball: Area2D = FIREBALL_SCENE.instantiate()
	root.add_child(ball)
	ball.position = Vector2(500.0, 480.0)
	var f_guard := 0
	while ball.position.x < 660.0 and f_guard < 60:
		await physics_frame
		f_guard += 1
	_check(
		is_instance_valid(ball) and ball.position.x >= 660.0,
		"(f) a fireball passes the pad unimpeded (reached x %.1f)" % ball.position.x
	)
	ball.queue_free()

	# (c) The bounce carries onto the plateau: a rise-80 shelf east of
	# the pad — unjumpable (apex 67.5, and the jump band forbids it) —
	# dropped onto, riding east as it fires.
	await _settle(player, Vector2(200.0, REST_Y))
	var plateau := StaticBody2D.new()
	plateau.position = Vector2(740.0, 460.0)
	var plateau_shape := CollisionShape2D.new()
	var plateau_rect := RectangleShape2D.new()
	plateau_rect.size = Vector2(200.0, 80.0)  # spans x 640…840, top 420
	plateau_shape.shape = plateau_rect
	plateau.add_child(plateau_shape)
	root.add_child(plateau)
	var flight_c: Dictionary = await _drop_and_bounce(player, true)
	var c_guard := 0
	while not player.is_on_floor() and c_guard < 90:
		await physics_frame
		c_guard += 1
	Input.action_release("move_right")
	_check(
		(
			flight_c["fired"]
			and player.is_on_floor()
			and absf(player.position.y - 404.0) <= 1.5
			and player.position.x > 645.0
			and player.position.x < 835.0
		),
		(
			"(c) the bounce carries onto the rise-80 plateau (landed x %.1f, y %.1f — the jump's 67.5 apex can't)"
			% [player.position.x, player.position.y]
		)
	)
	plateau.queue_free()
	await physics_frame
	await physics_frame

	# (e) Determinism: the same straight drop three times is frame-exact —
	# the pad's launch is a pure function of the fall, no randomness, no
	# clocks, and the squash tween never touches the trajectory.
	var traces: Array[PackedVector2Array] = []
	var launches: Array[float] = []
	for run in range(3):
		traces.append(await _trace_drop(player))
		launches.append(_last_launch)
	var drift := 0.0
	var same := true
	for i in range(1, traces.size()):
		if traces[i].size() != traces[0].size():
			same = false
			break
		for j in range(traces[i].size()):
			drift = maxf(drift, traces[i][j].distance_to(traces[0][j]))
	_check(
		same and drift <= 0.01 and launches[0] == launches[1] and launches[1] == launches[2],
		(
			"(e) the same drop 3× is frame-exact (max drift %.4f px, %d frames, launch %.1f identical)"
			% [drift, traces[0].size(), launches[0]]
		)
	)

	# (g) The level's placement rule: every bounce flower in the LEVEL
	# scene sits ≥ 300 px from every gate band (the five puzzle gates,
	# live node positions) — vacuously green until the zone tasks place
	# flowers, genuinely protective thereafter. The pad script loads at
	# runtime (the -s startup preload chain compiles before the Audio
	# autoload registers — the flower's boing would break it).
	var flower_script: Script = load("res://scripts/bounce_flower.gd")
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame
	var gates := [
		level.get_node("Gatekeeper/Gate"),
		level.get_node("BloomstonePath/ThornGate"),
		level.get_node("TwinGates/ThornGate"),
		level.get_node("TwinGates/VineGate"),
		level.get_node("LanternHollow/VineGate"),
	]
	var flower_count := 0
	var nearest := INF
	for node in get_nodes_in_group(&"flower"):
		# Only the level's own pads count — the synthetic scene's pad is
		# not a placement, and the wonder blooms join the group only with
		# round 6's ambient task.
		if node is not Node2D or node.get_script() != flower_script:
			continue
		if not level.is_ancestor_of(node):
			continue
		flower_count += 1
		for gate in gates:
			nearest = minf(nearest, absf(node.global_position.x - gate.global_position.x))
	var g_detail := "no pads placed yet — vacuously green until the zone tasks land flowers"
	if nearest < INF:
		g_detail = "nearest pair %.0f px" % nearest
	_check(
		nearest == INF or nearest >= CLEARANCE + BAND_HALF,
		(
			"(g) %d level bounce flower(s) vs 5 gate bands, all ≥ 300 px clear (%s)"
			% [flower_count, g_detail]
		)
	)

	if _failures == 0:
		print("BOUNCE FLOWER PASS")
		quit(0)
	else:
		quit(1)


func _drop_and_bounce(player: CharacterBody2D, press_east := false) -> Dictionary:
	# Drop from rest at the pad's x with no input, watch for the launch
	# (the first frame the seam flips velocity negative), then ride to the
	# apex. With press_east, the east run is held from the launch — the
	# honest way a player rides a pad somewhere.
	player.position = Vector2(PAD_X, DROP_Y)
	player.velocity = Vector2.ZERO
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	var fired := false
	var launch := 0.0
	var apex_y := player.position.y
	var guard := 0
	while not fired and guard < 90:
		await physics_frame
		guard += 1
		if player.velocity.y <= LAUNCH_MAX:
			fired = true
			launch = player.velocity.y
			if press_east:
				Input.action_press("move_right")
	if not fired:
		return {"fired": false, "launch": launch, "apex_y": apex_y}
	while player.velocity.y < 0.0 and guard < 150:
		await physics_frame
		guard += 1
		apex_y = minf(apex_y, player.position.y)
	return {"fired": fired, "launch": launch, "apex_y": apex_y}


func _wait_refire(player: CharacterBody2D) -> float:
	# After the apex: the fall-back onto the pad refires — returns the
	# second launch reading (0.0 on timeout, an honest fail).
	var guard := 0
	while guard < 60:
		await physics_frame
		guard += 1
		if player.velocity.y <= LAUNCH_MAX:
			return player.velocity.y
	return 0.0


func _trace_drop(player: CharacterBody2D) -> PackedVector2Array:
	# The (e) probe: the same straight drop, sampled every frame for a
	# fixed window — long enough to cover the launch, the apex and the
	# fall-back refire.
	player.position = Vector2(PAD_X, DROP_Y)
	player.velocity = Vector2.ZERO
	_last_launch = 0.0
	var trace := PackedVector2Array()
	for i in range(TRACE_FRAMES):
		await physics_frame
		trace.append(player.position)
		if _last_launch == 0.0 and player.velocity.y <= LAUNCH_MAX:
			_last_launch = player.velocity.y
	return trace


func _settle(player: CharacterBody2D, pos: Vector2) -> void:
	# Reposition, zero out, release every held action, and wait for the
	# floor.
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
