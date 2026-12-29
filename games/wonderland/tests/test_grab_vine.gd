extends SceneTree
## Headless test: the swaying grab-vine — round 5's handhold, proven
## synthetically: two strips with a 70 px gap between, the vine hanging
## over it. An airborne touch through the grab circle grabs (velocity
## zeroed, hung 18 px under the handle); the ride tracks the analytic
## sway within 2 px across 120 frames; a jump press releases with the
## handle's momentum plus the jump impulse and the flight lands east
## past the gap; a hit while grabbed tears the hold (the knockback owns
## the body, no dangling ghost); the same grab-and-release twice is
## frame-exact; and a dead or completed run refuses the vine's offer
## mid-flight.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_grab_vine.gd

const GROUND_TOP := 300.0
const REST_Y := 284.0  # GROUND_TOP - 16: the capsule center at rest
const VINE_POS := Vector2(460.0, 170.0)
# The handle's y: the anchor plus the strand's 60 px length.
const HANDLE_Y := 230.0
const HANG_OFFSET := 18.0
# The drop starts this far above the handle: a short fall whose sway
# drift (≤ 15 px at the swing's top speed over the fall) stays well
# inside the grab circle's reach, so the touch is guaranteed whatever
# the phase.
const DROP_ABOVE := 56.0
const RIDE_FRAMES := 120
const DRIFT_MAX := 2.0
# The handle sweeps a wide honest arc through any 2 s window, so the
# ride pin proves motion, not a still point.
const SWEEP_MIN := 30.0
# The release wants a genuinely eastward swing — the poll exits two
# px/s early so the one frame to the release cannot sag below the pin
# (the momentum pin needs sign and size).
const MOMENTUM_MIN := 15.0
const MOMENTUM_POLL := MOMENTUM_MIN + 2.0
# Past the gap's east edge (520), 20 px onto the far strip.
const EAST_X := 540.0
const TRACE_FRAMES := 72

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The synthetic scene: a west strip, an east strip with a 70 px gap
	# between (x 450…520), and the vine anchored over the gap — the
	# vine BEFORE the player in the tree so its poll precedes the
	# player's step (the bounce flower's read, deterministic readings).
	var west := StaticBody2D.new()
	west.position = Vector2(250.0, GROUND_TOP + 50.0)
	var west_shape := CollisionShape2D.new()
	var west_rect := RectangleShape2D.new()
	west_rect.size = Vector2(400.0, 100.0)  # spans x 50…450, top 300
	west_shape.shape = west_rect
	west.add_child(west_shape)
	root.add_child(west)

	var east := StaticBody2D.new()
	east.position = Vector2(710.0, GROUND_TOP + 50.0)
	var east_shape := CollisionShape2D.new()
	var east_rect := RectangleShape2D.new()
	east_rect.size = Vector2(380.0, 100.0)  # spans x 520…900, top 300
	east_shape.shape = east_rect
	east.add_child(east_shape)
	root.add_child(east)

	var vine: GrabVine = _fresh_vine()
	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	await physics_frame
	await physics_frame

	# (a) An airborne touch grabs: drop through the circle above the
	# handle's live spot — no input, the fall alone. The grab zeroes
	# the velocity and hangs the capsule exactly HANG_OFFSET under the
	# handle's analytic spot.
	await _drop_and_grab(player, vine)
	_check(
		(
			player.is_grabbing
			and player.velocity.length() <= 0.01
			and (
				player.global_position.distance_to(
					vine.handle_position() + Vector2(0.0, HANG_OFFSET)
				)
				<= 0.5
			)
		),
		(
			"(a) an airborne touch grabs (hung %.1f px under the handle, velocity zeroed)"
			% (player.global_position.y - vine.handle_position().y)
		)
	)

	# (b) The sway ride: 120 frames held, the hang sampled against the
	# analytic spot every frame — the follow snaps, so the drift is
	# float-tight — and the handle sweeps a wide honest arc through the
	# window.
	var ride_west := vine.handle_position().x
	var ride_east := ride_west
	var ride_drift := 0.0
	for i in range(RIDE_FRAMES):
		await physics_frame
		ride_drift = maxf(
			ride_drift,
			player.global_position.distance_to(vine.handle_position() + Vector2(0.0, HANG_OFFSET))
		)
		ride_west = minf(ride_west, vine.handle_position().x)
		ride_east = maxf(ride_east, vine.handle_position().x)
	_check(
		player.is_grabbing and ride_drift <= DRIFT_MAX and ride_east - ride_west >= SWEEP_MIN,
		(
			"(b) the ride tracks the sway (%.2f px max drift over 120 frames, sweep %.1f px)"
			% [ride_drift, ride_east - ride_west]
		)
	)

	# (c) The momentum release: wait for an eastward swing (the release
	# inherits the handle's velocity, so the phase is the toss), then a
	# jump press. The release frame reads the handle's analytic
	# derivative plus the jump impulse — sampled post-frame, when the
	# vine's clock still holds the very value the player read mid-frame.
	var c_guard := 0
	while vine.handle_velocity().x < MOMENTUM_POLL and c_guard < 150:
		await physics_frame
		c_guard += 1
	Input.action_press("jump")
	Input.action_press("move_right")
	# The release fires on the first frame the buffered jump registers —
	# poll for it (the chute harness idiom), then sample the handle's
	# derivative and the flight velocity on that very frame.
	var c_release := 0
	while player.is_grabbing and c_release < 10:
		await physics_frame
		c_release += 1
	var momentum := vine.handle_velocity()
	var release_v: Vector2 = player.velocity
	_check(
		(
			not player.is_grabbing
			and absf(release_v.x - momentum.x) <= 0.01
			and absf(release_v.y - (momentum.y + player.jump_velocity)) <= 0.01
			and momentum.x >= MOMENTUM_MIN
		),
		(
			"(c) the release keeps the sway momentum + the jump (vx %.1f of swing %.1f, vy %.1f)"
			% [release_v.x, momentum.x, release_v.y]
		)
	)

	# (d) The same flight, held east, lands on the far strip past the
	# gap — the toss plus the run carries her over.
	var d_guard := 0
	while not player.is_on_floor() and d_guard < 90:
		await physics_frame
		d_guard += 1
	Input.action_release("jump")
	Input.action_release("move_right")
	_check(
		(
			player.is_on_floor()
			and player.position.x >= EAST_X
			and absf(player.position.y - REST_Y) <= 1.5
		),
		(
			"(d) the release lands east on the far strip (x %.1f, y %.1f)"
			% [player.position.x, player.position.y]
		)
	)

	# (e) A hit while grabbed tears the hold: re-drop onto the vine
	# (the circle emptied during the flight east, so the offer is fresh
	# again), then the standard hit from the west — the knockback owns
	# the body, the vine dangles no ghost.
	await _drop_and_grab(player, vine)
	player.take_damage(player.global_position.x - 50.0)
	await physics_frame
	_check(
		not player.is_grabbing and player.velocity.x > 100.0 and player.velocity.y < -180.0,
		(
			"(e) a hit tears the grab — the knockback owns the body (vx %.1f, vy %.1f)"
			% [player.velocity.x, player.velocity.y]
		)
	)

	# (f) Determinism: the same grab-and-release twice — a fresh vine
	# each run (the sway's phase is the vine's own clock, so both runs
	# ride the identical arc), drop, hang, eastward release, flight.
	# Frame-exact traces.
	vine.queue_free()
	await physics_frame
	await physics_frame
	var trace1: PackedVector2Array = await _scenario(player)
	var trace2: PackedVector2Array = await _scenario(player)
	var drift := 0.0
	var same := trace1.size() == trace2.size()
	if same:
		for i in range(trace1.size()):
			drift = maxf(drift, trace1[i].distance_to(trace2[i]))
	_check(
		same and drift <= 0.01,
		(
			"(f) the same grab-and-release twice is frame-exact (max drift %.4f px, %d frames)"
			% [drift, trace1.size()]
		)
	)

	# (g) The locked run never grabs: a fall through the circle killed
	# mid-flight (the death lock via the real signal, both hearts
	# spent), then — revived — the same fall under the completion lock.
	# Each pass sails through; the vine's offer is refused.
	var gs: Node = root.get_node("GameState")
	var vine_g: GrabVine = _fresh_vine()
	await physics_frame
	await physics_frame
	player.position = Vector2(vine_g.handle_position().x, HANDLE_Y - DROP_ABOVE)
	player.velocity = Vector2.ZERO
	for i in range(5):
		await physics_frame
	gs.lose_heart()
	gs.lose_heart()
	await _clear_circle(player)
	var g_dead: bool = not player.is_grabbing and player.is_dead
	player.revive()
	gs.complete_level()
	player.position = Vector2(vine_g.handle_position().x, HANDLE_Y - DROP_ABOVE)
	player.velocity = Vector2.ZERO
	await _clear_circle(player)
	_check(
		g_dead and not player.is_grabbing,
		"(g) the dead and completed runs never grab (both passes sailed through)"
	)

	if _failures == 0:
		print("GRAB VINE PASS")
		quit(0)
	else:
		quit(1)


func _fresh_vine() -> GrabVine:
	# A vine at the anchor — loaded at runtime like the bounce flower's
	# scene (the -s startup preload chain compiles before the autoloads
	# register).
	var vine: GrabVine = load("res://scenes/props/grab_vine.tscn").instantiate()
	vine.position = VINE_POS
	root.add_child(vine)
	return vine


func _drop_and_grab(player: CharacterBody2D, vine: GrabVine) -> void:
	# Drop from rest a short way above the handle's live x — no input,
	# no floor, a pure fall through the circle — and wait for the grab.
	var drop_x := vine.handle_position().x
	player.position = Vector2(drop_x, HANDLE_Y - DROP_ABOVE)
	player.velocity = Vector2.ZERO
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	var guard := 0
	while not player.is_grabbing and guard < 60:
		await physics_frame
		guard += 1


func _scenario(player: CharacterBody2D) -> PackedVector2Array:
	# One full vine ride, self-contained for the determinism pair: the
	# player parked far from the vine column first — run one follows
	# (e)'s knockback and would still hang inside the fresh circle, so
	# without the park the vine offers mid-air and grabs her without
	# the fall, thirteen vine-frames early: a shifted sway phase and a
	# drifted trace. The park hands both runs the identical state —
	# then a fresh vine (its own clock — both runs ride the identical
	# arc), a drop through the circle, a 30-frame hang, an eastward
	# release and the flight east sampled every frame. The vine is
	# freed after so the next run starts clean.
	player.position = Vector2(200.0, 100.0)
	player.velocity = Vector2.ZERO
	var vine: GrabVine = _fresh_vine()
	await physics_frame
	await physics_frame
	await _drop_and_grab(player, vine)
	for i in range(30):
		await physics_frame
	var guard := 0
	while vine.handle_velocity().x < MOMENTUM_POLL and guard < 150:
		await physics_frame
		guard += 1
	Input.action_press("jump")
	Input.action_press("move_right")
	var trace := PackedVector2Array()
	for i in range(TRACE_FRAMES):
		await physics_frame
		trace.append(player.position)
	Input.action_release("jump")
	Input.action_release("move_right")
	vine.queue_free()
	await physics_frame
	await physics_frame
	return trace


func _clear_circle(player: CharacterBody2D) -> void:
	# Wait until the fall has sailed clear of the grab circle — the
	# offer had its whole window.
	var guard := 0
	while player.global_position.y < HANDLE_Y + 40.0 and guard < 60:
		await physics_frame
		guard += 1


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
