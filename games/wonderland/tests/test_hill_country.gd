extends SceneTree
## Headless test: zones 10–12 — the Rolling Meadow, the Canopy Climb and
## the Long Chute, the hill country between the gauntlet and the Sunken
## Hollow: (a) the gauntlet-exit walk over EastGround2's first berm — the floor held west of the crest,
## the crest's standing read, the task-5 hop-band read on the chute-face
## descent; (b) the teaching chute (~14°, the gentle read against the
## finale's 24°) boarded from rest under zero input, accelerating past
## 300 by the valley and exiting onto the 506 flat with the seam dark;
## (c) the bounce flower's sanctioned launch onto the cliff-flanked
## MeadowPlateau — the rise-81 the jump band forbids (apex 67.5, pinned
## synthetically in test_bounce_flower), read at the mid-top landing;
## (d) Record10 swept from the plateau top; (e) BounceFlower2's same
## warm-drop launch onto CanopyPlateau1 — the rise-80 floating slab over
## the walk lane, whose underside a lane walker's jump head-bonks long
## before the top; (f) the vine hop — the running jump east off plateau
## 1's lip sails the apex capsule into Vine1's grab circle, the 120-frame
## sway ride tracked against the analytic hang, the eastward-swing
## release landing on CanopyPlateau2; (g) Record11 swept from the canopy;
## (h) the Long Chute — the west-face ascent (the plan's steepest
## walkable up-face, on-floor throughout to the crest's standing read),
## the rest-boarding big slide sampled past 400 on the lower face,
## Record12 swept mid-ride, and the run-out sprint east onto the flat.
## The Sunken Hollow (i)–(l): the Gap A walk-off falls (the east lip's
## westward walk — the west lip's eastward walk would graze Hopper1's
## hurt circle at its east bound), the spitter's band runs in-band and
## never out (the lob traced against its closed form), the flyer's lane
## pins its origin and a 120-frame analytic trace, and the corridor
## audit holds every hazard, critter and flower west of 8270 with the
## shelf/wall pocket sealed without Strength. (m) The round-6 finale:
## the Wonder Gate stands at the corridor's mouth (8340, band 8320–8360)
## and the run-out sprint east crosses its band — completion fires on
## the corridor flat.
## Teleports place the walker — the gate's band sits east of every walk
## before (m), so no read completes the run early; (m)'s teleport start
## (8280, 484) is the corridor flat itself, 10 px east of the audit's
## 8270 line and clear of StrengthFlower13's 8267 reach.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_hill_country.gd

const CAPSULE_HALF := 16.0
# (a) The walk starts on the flat exit shelf just east of the gauntlet
# ledge's lip — the spot chosen clear of the gate's old 5880–5920 band
# when it stood here; the gate has since moved to the Hollow's corridor
# (8340), so no step of this walk can complete the run.
const WALK_START := Vector2(5940.0, 484.0)
const CREST_X := 6180.0
const CREST_STAND_Y := 456.0  # the berm's 472 top minus the capsule half
const WALK_END_X := 6340.0  # the valley flat east of the chute's foot
const HOP_BAND := 6.0  # the descent's micro-detach rides this close (task 5)
# (b) The teaching chute: boarded from rest on the face, zero input.
const CHUTE_BOARD_X := 6190.0
const RIDE_END_X := 6330.0
const VALLEY_STAND_Y := 490.0  # the 506 valley flat minus the capsule half
const MIN_VALLEY_SPEED := 300.0
# (c) The flower-sanctioned climb. The drop starts inside the pad circle's
# top (the bloom center sits at 492 − 16 = 476), so the geometric landing
# guard classifies the fall mid-flight: an Area2D's overlap list trails
# the capsule by a couple of physics frames, and a fast fall from outside
# the circle clears the guard's bottom-above-the-bloom window before the
# list ever registers the body — the pad never fires. The slow short fall
# is the guard's exact read: falling, the capsule bottom above the bloom
# center, genuinely inside the circle. The launch window is one gravity
# tick of slack either way — the stomp's −300 and the jump's −450 fail it.
const PAD_REST := Vector2(6350.0, 490.0)
const DROP_START := Vector2(6395.0, 440.0)
const BLOOM_Y := 476.0  # the flower node (6395, 492), pad circle at −16
const LAUNCH_MIN := -660.0
const LAUNCH_MAX := -600.0
const MIN_APEX_RISE := 130.0
const RELEASE_X := 6515.0  # let the east drift go over the plateau's west half
# MeadowPlateau's flat 425 top spans 6505–6539; the landing window is
# inset from both cliff edges, and the stand line is 425 − 16. A full
# east hold overshoots the 34-px top — the drift is released at 6515 so
# the fall drops onto the mid-top (the honest way the landing is reached).
const PLATEAU_TOP := 425.0
const PLATEAU_STAND_Y := 409.0
const PLATEAU_WEST_X := 6509.0
const PLATEAU_EAST_X := 6535.0
# (d) Record10 floats 40 above the top, bobbing ±4 — the west walk under
# it sweeps the pickup when the bob rides low, and a frame-bounded wait
# covers the bob's high phase (no clock, the sine is deterministic).
const RECORD_WALK_TO_X := 6518.0
# (e) The canopy's slab floats over the walk lane: CanopyPlateau1's top
# rises 80 above the ground (420 vs 500) while its 460 underside clears a
# lane walker's 468 head by 8 — the lane keeps running under, and a lane
# jump bonks the slab long before the top, so the flower is the only way
# up (rise 80 vs the jump's 67.5 apex). The same warm-drop launch as
# (c), the drift released over the slab's west half.
const CANOPY_PAD_REST := Vector2(6670.0, 484.0)
const CANOPY_DROP_START := Vector2(6720.0, 440.0)
const CANOPY_BLOOM_Y := 476.0  # the flower node (6720, 492), pad circle at −16
const CANOPY_RELEASE_X := 6795.0
const CANOPY_TOP := 420.0
const CANOPY_STAND_Y := 404.0
const CANOPY_WEST_X := 6790.0
const CANOPY_EAST_X := 6850.0
# (f) The vine hop: the running jump east off the plateau's lip —
# pressed at 6848, 7 px inside the flat top's 6855 edge so the buffered
# jump fires still on the top — puts the apex capsule at ≈ 336.5,
# inside Vine1's r-16 grab circle (handle at (6935, 340), the circle
# spanning 324–356) whatever the sway's phase: the y window alone holds
# ~25 flight frames, and the capsule's ±26 px overlap band around the
# handle covers the sweep's full ±36, so the catch is guaranteed, no
# phase polling. The ride tracks the analytic hang; the release polls a
# genuinely eastward swing (the momentum pin's two-px early poll), and
# the drift is released at 7030 so the toss lands on plateau 2's mid-top.
const CANOPY_LIP_X := 6848.0
const VINE_HANG_OFFSET := 18.0
const VINE_RIDE_FRAMES := 120
const VINE_RIDE_DRIFT_MAX := 2.0
const VINE_MOMENTUM_POLL := 17.0
const CANOPY2_RELEASE_X := 7030.0
const CANOPY2_TOP := 430.0
const CANOPY2_STAND_Y := 414.0
const CANOPY2_WEST_X := 6985.0
const CANOPY2_EAST_X := 7065.0
# (g) Record11 floats over the canopy, bobbing ±4 — the same west walk
# sweep as (d), the optional route's second page.
const CANOPY2_RECORD_WALK_TO_X := 7018.0
# (h) The Long Chute. The west face (7180→7290, the plan's steepest
# walkable ascent) reads on-floor throughout: an ascent presses the
# capsule into the surface, so the task-5/6 hop-band read — a descent's
# micro-detach — never applies; the crest's standing read is the
# boarding shelf's 430 top minus the capsule half. The chute face
# (7310→7470, the ~24° big slide) boards from rest like (b) — the
# teleport is the suite's placement idiom — and the ride's along-slope
# state is sampled on the lower face (≥ 400), Record12 (7445, 460)
# swept mid-ride, the run-out sprint east landing on the flat past
# round 5's planned band x: no completion read — the gate landed at the
# Hollow's corridor mouth (8340) instead, and this run-out stays west
# of its band; the crossing is (m)'s.
const RIDGE_WALK_START := Vector2(7140.0, 484.0)  # the flat, clear of Checkpoint9's trigger
const RIDGE_CREST_X := 7290.0
const RIDGE_CREST_STAND_Y := 414.0  # the shelf's 430 top minus the capsule half
const LONG_BOARD_X := 7320.0  # the face's upper stretch, 10 px off the shelf
const LONG_LOWER_X := 7400.0  # the lower face — the ride's speed window
const LONG_FOOT_X := 7470.0
const MIN_LONG_SPEED := 400.0
const RUNOUT_END_X := 7540.0  # round 5's planned band x — historic; the gate landed at 8340, west-run stays incomplete
const RUNOUT_STAND_Y := 484.0  # the run-out flat's 500 top minus the capsule half
# --- The Sunken Hollow (zone 13): (i)–(l) — the level's east build
# reads, the teleport idiom again. (i) The Gap A walk-off: the west
# lip's eastward walk would graze Hopper1's hurt circle at its east
# bound (its reach spans to 7750 and every west-lip stand puts the
# capsule's west edge under it), so the read walks WEST off the EAST
# lip — the same mouth, the hopper-safe side, the synthetic (a)'s
# mirror.
const HOLLOW_WALK_START := Vector2(7835.0, 484.0)  # the east lip's stand, west half over the mouth
const HOLLOW_STAND_Y := 484.0
const HOLLOW_MOUTH_WEST := 7760.0
const HOLLOW_LIP_X := 7830.0  # Gap A's east lip — the floor's western edge
# (j) The spitter's band: Spitter1 (7890, 488), band 7780–8000. The
# plan's 7820 stands inside Gap A's mouth (unstandable) — the nearest
# standable in-band flat is 7855, 35 west of the plant; the westward
# lob arcs 24 px over the capsule's head and falls into the mouth (no
# floor pops it there — the 3 s lifetime frees it over the void). The
# out-of-band stand is the plan's 8150, 260 east of the plant and clear
# of Checkpoint11's trigger circle (28.6 px against its r-18 reach).
const BAND_REST := Vector2(7855.0, 484.0)
const OUT_OF_BAND := Vector2(8150.0, 484.0)
const SPORE_TRACE_FRAMES := 31  # fire → apex → past the lip's fall line
const SPORE_TRACE_DRIFT := 0.01
const PLANT_IDLE_WINDOW := 45  # > the 30-frame windup — a cycle start is unmissable
# (k) The flyer's lane: the origin pin + the 120-frame trace, the
# samples riding (j)'s waits so the two beats share one window.
const FLYER_ORIGIN := Vector2(8015.0, 405.0)
const FLYER_TRACE_FRAMES := 120
const FLYER_TRACE_DRIFT := 0.01
# (l) The corridor audit: every standing hazard, critter and flower's
# east reach stays west of 8270 — the completion corridor the task-17
# gate move clears (StrengthFlower13's 8267 passes by 3 px) — and the
# shelf/wall pocket is sealed without Strength: the shelf's best jump
# (apex 67.5 over the 424 stand line) keeps the capsule's bottom 12.5
# px under the wall's 360 top, the west face blocking x at 8180.
const CORRIDOR_EDGE := 8270.0
const SHELF_REST := Vector2(8155.0, 424.0)  # the shelf's west half, clear of both edges
const WALL_FACE := 8180.0
const POCKET_CLEAR_LINE := 344.0  # the wall's 360 top minus the capsule half — the pass line
# (m) The finale — the round-6 Wonder Gate stands at the corridor's
# mouth: (8340, 400), the full-height band x 8320–8360. The run-out
# sprint east from the corridor teleport crosses the band and the run
# completes; the pinned position is honest — on the corridor flat's
# stand line, on the floor, the capsule overlapping the band (the east
# edge crossing 8320 is the overlap that fires it).
const CORRIDOR_RUN_START := Vector2(8280.0, 484.0)  # the corridor flat, 10 px east of the audit's edge
const GATE_BAND_WEST := 8320.0
const GATE_BAND_EAST := 8360.0
const CAPSULE_HALF_WIDTH := 10.0  # the capsule's radius — the band overlap's east edge
# The audit's script table — the east-reach formula is per family (the
# hurt circles' geometry), so the audit classifies every standing
# hazard, critter and flower by script. load() at runtime, never
# preload: these scripts reference the autoloads (Audio/GameState), and
# a preload compiles at test-parse time — before the autoloads register
# (the critter suites' established rule).
var BRAMBLING_SCRIPT: Script
var HOPPER_SCRIPT: Script
var FLYER_SCRIPT: Script
var SPITTER_SCRIPT: Script
var SPORE_SCRIPT: Script
var FLOWER_SCRIPT: Script

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The script table loads at runtime — the autoloads are registered by
	# now, so the critter/flower scripts compile clean.
	BRAMBLING_SCRIPT = load("res://scripts/brambling.gd")
	HOPPER_SCRIPT = load("res://scripts/hopper.gd")
	FLYER_SCRIPT = load("res://scripts/flyer.gd")
	SPITTER_SCRIPT = load("res://scripts/spitter_plant.gd")
	SPORE_SCRIPT = load("res://scripts/spore_shot.gd")
	FLOWER_SCRIPT = load("res://scripts/wonder_flower.gd")
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame
	await physics_frame

	var hill: HillTerrain = level.get_node("EastGround2") as HillTerrain
	var plateau: HillTerrain = level.get_node("MeadowPlateau") as HillTerrain
	var canopy1: HillTerrain = level.get_node("CanopyPlateau1") as HillTerrain
	var canopy2: HillTerrain = level.get_node("CanopyPlateau2") as HillTerrain
	var vine: GrabVine = level.get_node("Vine1") as GrabVine
	var lumi: CharacterBody2D = level.get_node("Spawn/Player")
	var gs: Node = root.get_node("GameState")

	# (a) The gauntlet-exit walk east over the first berm. West of the
	# crest the floor holds every frame; past it the run-speed descent
	# rides the chute face (the span owns 6180–6320, so the walk's descent
	# is the ride's) and the honest read is the task-5 hop band — every
	# airborne frame within HOP_BAND of the profile's stand line. The walk
	# never completes the level: the start is clear of the live gate band.
	var walk := await _walk_over_berm(hill, lumi)
	_check(
		(
			not gs.is_completed
			and walk.west_floor_ok
			and walk.descent_ok
			and walk.monotonic
			and absf(float(walk.crest_y) - CREST_STAND_Y) <= 3.0
			and absf(float(walk.valley_y) - VALLEY_STAND_Y) <= 3.0
			and float(walk.x) >= WALK_END_X
			and lumi.is_on_floor()
		),
		(
			"(a) the gauntlet-exit walk keeps the berm (crest %.1f, valley %.1f, max hop %.1f px)"
			% [float(walk.crest_y), float(walk.valley_y), float(walk.max_gap)]
		)
	)

	# (b) The teaching chute: boarded from rest on the face with no input
	# held, the slope alone carries the capsule — on the floor the whole
	# way, aboard the span, past 300 by the valley — and the run-out coasts
	# onto the 506 flat with the seam dark again.
	var ride := await _ride_chute(hill, lumi)
	_check(
		(
			ride.floor_ok
			and ride.aboard_ok
			and float(ride.valley_speed) >= MIN_VALLEY_SPEED
			and float(ride.x) >= RIDE_END_X
			and lumi.is_on_floor()
			and absf(lumi.global_position.y - VALLEY_STAND_Y) <= 3.0
			and not lumi._aboard_chute
		),
		(
			"(b) the teaching chute rides from rest to the valley (speed %.1f at the foot, exit y %.1f)"
			% [float(ride.valley_speed), lumi.global_position.y]
		)
	)

	# (c) The bounce flower is the way up: dropped from the valley floor
	# onto the pad, the launch reads ≈ −650, the apex rises ≥ 130 above the
	# bloom, and the east drift lands mid-top — the rise-81 the jump's
	# 67.5 apex can never top.
	var flight := await _bounce_flight(lumi, PAD_REST, DROP_START, RELEASE_X)
	_check(
		(
			flight.fired
			and float(flight.launch) >= LAUNCH_MIN
			and float(flight.launch) <= LAUNCH_MAX
			and BLOOM_Y - float(flight.apex_y) >= MIN_APEX_RISE
			and flight.released
			and lumi.is_on_floor()
			and lumi.global_position.x >= PLATEAU_WEST_X
			and lumi.global_position.x <= PLATEAU_EAST_X
			and absf(lumi.global_position.y - PLATEAU_STAND_Y) <= 3.0
			and plateau.ground_top_at(lumi.global_position.x) == PLATEAU_TOP
		),
		(
			"(c) the bounce flower carries onto the plateau (launch %.1f, apex rise %.1f, landed x %.1f — the jump's 67.5 apex can't)"
			% [float(flight.launch), BLOOM_Y - float(flight.apex_y), lumi.global_position.x]
		)
	)

	# (d) Record10, floating over the top, is swept by the plateau walk.
	var record_walk := 0
	Input.action_press("move_left")
	while lumi.global_position.x > RECORD_WALK_TO_X and record_walk < 30:
		await physics_frame
		record_walk += 1
	Input.action_release("move_left")
	var record_wait := 0
	while gs.records == 0 and record_wait < 120:
		await physics_frame
		record_wait += 1
	_check(
		(
			gs.records == 1
			and lumi.is_on_floor()
			and absf(lumi.global_position.y - PLATEAU_STAND_Y) <= 3.0
		),
		"(d) Record10 is swept from the plateau top (records=%d)" % gs.records
	)

	# (e) BounceFlower2 is the canopy's way up: the same warm-drop launch
	# onto CanopyPlateau1 — the rise-80 slab the jump's 67.5 apex can
	# never top, read at the mid-top landing over the walk lane.
	var canopy_flight := await _bounce_flight(
		lumi, CANOPY_PAD_REST, CANOPY_DROP_START, CANOPY_RELEASE_X
	)
	_check(
		(
			canopy_flight.fired
			and float(canopy_flight.launch) >= LAUNCH_MIN
			and float(canopy_flight.launch) <= LAUNCH_MAX
			and CANOPY_BLOOM_Y - float(canopy_flight.apex_y) >= MIN_APEX_RISE
			and canopy_flight.released
			and lumi.is_on_floor()
			and lumi.global_position.x >= CANOPY_WEST_X
			and lumi.global_position.x <= CANOPY_EAST_X
			and absf(lumi.global_position.y - CANOPY_STAND_Y) <= 3.0
			and canopy1.ground_top_at(lumi.global_position.x) == CANOPY_TOP
		),
		(
			"(e) BounceFlower2 carries onto CanopyPlateau1 (launch %.1f, apex rise %.1f, landed x %.1f)"
			% [
				float(canopy_flight.launch),
				CANOPY_BLOOM_Y - float(canopy_flight.apex_y),
				lumi.global_position.x
			]
		)
	)

	# (f) The vine carries the canopy crossing: the running jump east off
	# the lip is caught mid-flight, the sway ride holds the analytic hang
	# for 120 frames, and the eastward-swing release lands on plateau 2.
	var hop := await _vine_hop(lumi, vine)
	_check(
		(
			hop.caught
			and float(hop.ride_drift) <= VINE_RIDE_DRIFT_MAX
			and hop.released
			and hop.drift_released
			and lumi.is_on_floor()
			and lumi.global_position.x >= CANOPY2_WEST_X
			and lumi.global_position.x <= CANOPY2_EAST_X
			and absf(lumi.global_position.y - CANOPY2_STAND_Y) <= 3.0
			and canopy2.ground_top_at(lumi.global_position.x) == CANOPY2_TOP
		),
		(
			"(f) the vine ride crosses onto CanopyPlateau2 (ride drift %.2f px, landed x %.1f)"
			% [float(hop.ride_drift), lumi.global_position.x]
		)
	)

	# (g) Record11, floating over the canopy, is swept by the plateau-2
	# walk — the optional route's second page.
	Input.action_press("move_left")
	var canopy_record_walk := 0
	while lumi.global_position.x > CANOPY2_RECORD_WALK_TO_X and canopy_record_walk < 30:
		await physics_frame
		canopy_record_walk += 1
	Input.action_release("move_left")
	var canopy_record_wait := 0
	while gs.records < 2 and canopy_record_wait < 120:
		await physics_frame
		canopy_record_wait += 1
	_check(
		(
			gs.records == 2
			and lumi.is_on_floor()
			and absf(lumi.global_position.y - CANOPY2_STAND_Y) <= 3.0
		),
		"(g) Record11 is swept from the canopy top (records=%d)" % gs.records
	)

	# (h) The Long Chute: the west-face ascent to the boarding shelf, the
	# rest-boarding big slide, Record12's mid-ride sweep, and the run-out
	# sprint east — the zone's four behaviors in ONE combined check (the
	# suite's convention, so the ok-count arithmetic stays honest). No
	# completion read: the gate stands at the Hollow's corridor mouth
	# (band 8320–8360) and this run-out stays west of it — (m) owns the
	# crossing.
	var ridge: HillTerrain = level.get_node("ChuteRidge") as HillTerrain
	var long_chute := await _chute_run(ridge, lumi)
	_check(
		(
			not gs.is_completed
			and long_chute.ascent_floor_ok
			and long_chute.monotonic
			and absf(float(long_chute.crest_y) - RIDGE_CREST_STAND_Y) <= 3.0
			and long_chute.ride_floor_ok
			and long_chute.aboard_ok
			and float(long_chute.lower_speed) >= MIN_LONG_SPEED
			and gs.records == 3
			and not lumi._aboard_chute
			and lumi.is_on_floor()
			and lumi.global_position.x >= RUNOUT_END_X
			and absf(lumi.global_position.y - RUNOUT_STAND_Y) <= 3.0
		),
		(
			"(h) the long chute runs the ridge to the run-out (crest %.1f, lower-face speed %.1f, records=%d, sprint x %.1f)"
			% [
				float(long_chute.crest_y),
				float(long_chute.lower_speed),
				gs.records,
				lumi.global_position.x
			]
		)
	)

	# (i) The Sunken Hollow's Gap A walk-off: the east lip's westward
	# walk sheds the walker into the mouth — the mirror of the synthetic
	# (a), read on the level's real pit. The west lip's eastward walk
	# would graze Hopper1's hurt circle at its east bound (its reach
	# spans to 7750 and every west-lip stand puts the capsule's west
	# edge under it), so the read takes the east lip — the same mouth,
	# the hopper-safe side.
	lumi.global_position = HOLLOW_WALK_START
	lumi.velocity = Vector2.ZERO
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	for i in range(10):
		await physics_frame
		if lumi.is_on_floor():
			break
	Input.action_press("move_left")
	var hollow_monotone := true
	var hollow_last_x := lumi.global_position.x
	var hollow_off_frames := 0
	var hollow_fall_x := 0.0
	var guard := 0
	while guard < 60:
		await physics_frame
		guard += 1
		if lumi.global_position.x >= hollow_last_x:
			hollow_monotone = false
		hollow_last_x = lumi.global_position.x
		if not lumi.is_on_floor():
			hollow_off_frames += 1
			if hollow_off_frames == 1:
				hollow_fall_x = lumi.global_position.x
			if hollow_off_frames >= 3:
				break
		else:
			hollow_off_frames = 0
	Input.action_release("move_left")
	var hollow_y_past := false
	for i in range(4):
		await physics_frame
		if lumi.global_position.y > HOLLOW_STAND_Y + 1.0:
			hollow_y_past = true
			break
	_check(
		(
			hollow_monotone
			and hollow_off_frames >= 3
			and hollow_fall_x > HOLLOW_MOUTH_WEST
			and hollow_fall_x < HOLLOW_LIP_X
			and hollow_y_past
		),
		"(i) the Gap A walk-off falls into the mouth (left floor at x %.1f)" % hollow_fall_x
	)

	# (j)+(k) The hollow's hazards in one merged pass — (j) the
	# spitter's band, (k) the flyer's lane — because (k)'s 120-frame
	# trace rides (j)'s waits: the in-band windup, the lob's traced
	# arc, and the out-of-band idle window all sample the flyer's
	# closed form alongside their own reads, so the two beats share
	# one window, not two. The in-band stand (i)'s own 7835 already
	# started the windup — the player never left the band between the
	# two sections — so the lob lands inside the wait's guard.
	var plant: Node2D = level.get_node("Spitter1")
	var flyer: Node2D = level.get_node("Flyer1")
	var hollow := await _hollow_hazards(lumi, plant, flyer)
	_check(
		(
			hollow.lob_seen
			and hollow.lob_drift <= SPORE_TRACE_DRIFT
			and hollow.idle_ok
			and not plant.is_winding_up()
		),
		(
			"(j) the spitter cycles in-band and never out-of-band (lob traced over %d frames, drift %.2f px)"
			% [SPORE_TRACE_FRAMES, float(hollow.lob_drift)]
		)
	)
	_check(
		(
			flyer.origin.distance_to(FLYER_ORIGIN) <= 0.01
			and hollow.fly_frames >= FLYER_TRACE_FRAMES
			and hollow.fly_drift <= FLYER_TRACE_DRIFT
			and hollow.fly_bounds_ok
		),
		(
			"(k) the flyer's lane pins origin and a %d-frame trace (drift %.2f px, bounds held)"
			% [FLYER_TRACE_FRAMES, float(hollow.fly_drift)]
		)
	)

	# (l) The corridor audit + the pocket seal: every standing hazard,
	# critter and flower's east reach stays west of 8270 — the
	# completion corridor the task-17 gate move clears
	# (StrengthFlower13's 8267 passes by 3 px) — and the shelf/wall
	# pocket is sealed without Strength: the shelf's best jump keeps
	# the capsule's bottom 12.5 px under the wall's 360 top, the west
	# face blocking x at 8180.
	var audit_ok := true
	var worst_east := 0.0
	for hazard in get_nodes_in_group("hazard"):
		# The hazard group's members are all bramble patches — the
		# patch's own width is its reach.
		var edge: float = hazard.global_position.x + hazard.patch_width * 0.5
		worst_east = maxf(worst_east, edge)
		if edge >= CORRIDOR_EDGE:
			audit_ok = false
	for critter in get_nodes_in_group("critter"):
		# The east reach is the hurt circle's edge at the patrol's
		# bound — per family, classified by script.
		var edge := 0.0
		var script: Script = critter.get_script()
		if script == BRAMBLING_SCRIPT:
			edge = critter.global_position.x + critter.patrol_half + 16.0
		elif script == HOPPER_SCRIPT:
			edge = critter.global_position.x + critter.hop_half + 16.0
		elif script == FLYER_SCRIPT:
			edge = critter.origin.x + critter.amplitude.x + 16.0
		elif script == SPITTER_SCRIPT:
			edge = critter.global_position.x + 16.0
		else:
			audit_ok = false  # an unclassified critter fails the audit loudly
		worst_east = maxf(worst_east, edge)
		if edge >= CORRIDOR_EDGE:
			audit_ok = false
	for child in level.get_children():
		if child.get_script() == FLOWER_SCRIPT:
			# The wonder flower's pickup circle is r-12.
			var edge: float = child.global_position.x + 12.0
			worst_east = maxf(worst_east, edge)
			if edge >= CORRIDOR_EDGE:
				audit_ok = false
	# The pocket seal: the shelf's west-half jump, blocked at the face.
	lumi.global_position = SHELF_REST
	lumi.velocity = Vector2.ZERO
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	for i in range(10):
		await physics_frame
		if lumi.is_on_floor():
			break
	Input.action_press("jump")
	Input.action_press("move_right")
	var pocket_min_y := lumi.global_position.y
	var pocket_max_x := lumi.global_position.x
	guard = 0
	while guard < 40:
		await physics_frame
		guard += 1
		pocket_min_y = minf(pocket_min_y, lumi.global_position.y)
		pocket_max_x = maxf(pocket_max_x, lumi.global_position.x)
		if guard > 1 and lumi.velocity.y >= 0.0:
			break
	Input.action_release("jump")
	Input.action_release("move_right")
	_check(
		(
			audit_ok
			and worst_east < CORRIDOR_EDGE
			and pocket_min_y > POCKET_CLEAR_LINE
			and pocket_max_x < WALL_FACE
		),
		(
			"(l) the corridor holds west of 8270 (worst east reach %.1f) and the shelf jump seals the pocket (apex %.1f, blocked x %.1f)"
			% [worst_east, pocket_min_y, pocket_max_x]
		)
	)

	# (m) The finale: the run-out sprint east from the corridor teleport
	# crosses the moved gate's band — the round-6 completion. The pinned
	# position is honest: on the floor of the corridor flat, at its stand
	# line, the capsule overlapping the band — the east edge's crossing
	# of 8320 is the overlap that fired the completion, and the input
	# lock's settle drift stays inside the band's span.
	lumi.global_position = CORRIDOR_RUN_START
	lumi.velocity = Vector2.ZERO
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	for i in range(10):
		await physics_frame
		if lumi.is_on_floor():
			break
	Input.action_press("move_right")
	var finish_guard := 0
	while not gs.is_completed and finish_guard < 90:
		await physics_frame
		finish_guard += 1
	Input.action_release("move_right")
	_check(
		(
			gs.is_completed
			and lumi.is_on_floor()
			and lumi.global_position.x + CAPSULE_HALF_WIDTH >= GATE_BAND_WEST
			and lumi.global_position.x - CAPSULE_HALF_WIDTH <= GATE_BAND_EAST
			and absf(lumi.global_position.y - HOLLOW_STAND_Y) <= 3.0
		),
		(
			"(m) the run-out sprint crosses the gate band and completes (x=%.1f on the corridor flat)"
			% lumi.global_position.x
		)
	)

	if _failures == 0:
		print("HILL COUNTRY PASS")
		quit(0)
	else:
		quit(1)


func _walk_over_berm(hill: HillTerrain, lumi: CharacterBody2D) -> Dictionary:
	# One eastward walk from the flat exit shelf over the berm into the
	# valley, holding east throughout. Reads whether the floor held west
	# of the crest, whether the descent's airborne frames stayed inside
	# the hop band of the profile's stand line, whether x never went
	# backwards, the stand height at the crest, and the valley rest.
	lumi.global_position = WALK_START
	lumi.velocity = Vector2.ZERO
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	for i in range(10):
		await physics_frame
	Input.action_press("move_right")
	var west_floor_ok := true
	var descent_ok := true
	var monotonic := true
	var max_gap := 0.0
	var crest_y := -1.0
	var last_x := lumi.global_position.x
	var guard := 0
	while lumi.global_position.x < WALK_END_X and guard < 300:
		await physics_frame
		guard += 1
		var pos := lumi.global_position
		if pos.x < last_x:
			monotonic = false
		last_x = pos.x
		if crest_y < 0.0 and pos.x >= CREST_X:
			crest_y = pos.y
		if pos.x <= CREST_X:
			if not lumi.is_on_floor():
				west_floor_ok = false
		elif not lumi.is_on_floor():
			var gap := absf(pos.y + CAPSULE_HALF - hill.ground_top_at(pos.x))
			max_gap = maxf(max_gap, gap)
			if gap > HOP_BAND:
				descent_ok = false
	Input.action_release("move_right")
	return {
		"west_floor_ok": west_floor_ok,
		"descent_ok": descent_ok,
		"monotonic": monotonic,
		"crest_y": crest_y,
		"valley_y": lumi.global_position.y,
		"max_gap": max_gap,
		"x": lumi.global_position.x,
	}


func _ride_chute(hill: HillTerrain, lumi: CharacterBody2D) -> Dictionary:
	# Board the teaching chute from rest on its upper face with no input
	# held, sampling floor contact, the aboard flag and the ride speed —
	# the branch's along-slope state — every frame until past the span's
	# foot, then let the run-out coast to a stop on the valley flat.
	lumi.global_position = Vector2(CHUTE_BOARD_X, hill.ground_top_at(CHUTE_BOARD_X) - CAPSULE_HALF)
	lumi.velocity = Vector2.ZERO
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	for i in range(60):
		await physics_frame
		if lumi.is_on_floor():
			break
	var aboard_ok := false
	var floor_ok := true
	var valley_speed := 0.0
	var guard := 0
	while lumi.global_position.x < RIDE_END_X and guard < 200:
		await physics_frame
		guard += 1
		if not lumi.is_on_floor():
			floor_ok = false
		if lumi._aboard_chute:
			aboard_ok = true
		if hill.is_chute(lumi.global_position.x):
			valley_speed = lumi._chute_speed
	for i in range(25):
		await physics_frame
	return {
		"aboard_ok": aboard_ok,
		"floor_ok": floor_ok,
		"valley_speed": valley_speed,
		"x": lumi.global_position.x
	}


func _bounce_flight(
	lumi: CharacterBody2D, pad_rest: Vector2, drop_start: Vector2, release_x: float
) -> Dictionary:
	# The flower-sanctioned climb, shared by the meadow and the canopy:
	# rest on the floor west of the pad, drop onto it from inside the
	# circle's top, and read the launch the frame the guard classifies
	# the fall. The east drift is held from the launch and released at
	# release_x so the fall drops onto the plateau's mid-top (the honest
	# way the landing is reached); the flight is sampled to its apex.
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	lumi.global_position = pad_rest
	lumi.velocity = Vector2.ZERO
	for i in range(12):
		await physics_frame
	lumi.global_position = drop_start
	lumi.velocity = Vector2.ZERO
	var launch := 0.0
	var guard := 0
	while launch == 0.0 and guard < 60:
		await physics_frame
		guard += 1
		if lumi.velocity.y <= LAUNCH_MAX:
			launch = lumi.velocity.y
			Input.action_press("move_right")
	var apex_y := lumi.global_position.y
	var released := false
	var flight := 0
	while not lumi.is_on_floor() and flight < 150:
		await physics_frame
		flight += 1
		apex_y = minf(apex_y, lumi.global_position.y)
		if not released and lumi.global_position.x >= release_x:
			Input.action_release("move_right")
			released = true
	Input.action_release("move_right")
	return {"fired": launch != 0.0, "launch": launch, "apex_y": apex_y, "released": released}


func _vine_hop(lumi: CharacterBody2D, vine: GrabVine) -> Dictionary:
	# The canopy crossing: a running jump east off plateau 1's lip — the
	# jump pressed at the lip so the buffer fires within a frame, still
	# on the flat top — sails the apex capsule into the vine's grab
	# circle; the catch poll rides the flight, the sway ride tracks the
	# analytic hang for 120 frames, and the release polls a genuinely
	# eastward swing before the jump press hands back the sway momentum.
	# The toss drifts east with the run held and is released at
	# CANOPY2_RELEASE_X so the fall drops onto plateau 2's mid-top (the
	# honest way the landing is reached).
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	lumi.global_position = Vector2(CANOPY_LIP_X - 40.0, CANOPY_STAND_Y)
	lumi.velocity = Vector2.ZERO
	for i in range(10):
		await physics_frame
	Input.action_press("move_right")
	var hopped := false
	var run_guard := 0
	while not hopped and run_guard < 90:
		await physics_frame
		run_guard += 1
		if lumi.global_position.x >= CANOPY_LIP_X:
			Input.action_press("jump")
			hopped = true
	var caught := false
	var catch_guard := 0
	while not lumi.is_grabbing and catch_guard < 90:
		await physics_frame
		catch_guard += 1
	caught = lumi.is_grabbing
	Input.action_release("move_right")
	Input.action_release("jump")
	var ride_drift := 0.0
	if caught:
		for i in range(VINE_RIDE_FRAMES):
			await physics_frame
			ride_drift = maxf(
				ride_drift,
				lumi.global_position.distance_to(
					vine.handle_position() + Vector2(0.0, VINE_HANG_OFFSET)
				)
			)
	var swing_guard := 0
	while vine.handle_velocity().x < VINE_MOMENTUM_POLL and swing_guard < 150:
		await physics_frame
		swing_guard += 1
	Input.action_press("jump")
	Input.action_press("move_right")
	var release_guard := 0
	while lumi.is_grabbing and release_guard < 10:
		await physics_frame
		release_guard += 1
	var released: bool = not lumi.is_grabbing
	var drift_released := false
	var fall_guard := 0
	while not lumi.is_on_floor() and fall_guard < 120:
		await physics_frame
		fall_guard += 1
		if not drift_released and lumi.global_position.x >= CANOPY2_RELEASE_X:
			Input.action_release("move_right")
			drift_released = true
	Input.action_release("move_right")
	Input.action_release("jump")
	return {
		"caught": caught,
		"ride_drift": ride_drift,
		"released": released,
		"drift_released": drift_released,
	}


func _chute_run(ridge: HillTerrain, lumi: CharacterBody2D) -> Dictionary:
	# The Long Chute's whole beat in one pass: the west-face ascent — the
	# plan's steepest walkable up-face, on-floor throughout because an
	# ascent presses the capsule into the surface — read at the boarding
	# shelf's standing line; the chute face boarded from rest with zero
	# input (the (b) idiom), its along-slope state sampled while the
	# lower face holds; then the run-out sprint east onto the flat.
	# Record12 (7445, 460) is crossed mid-ride — the caller reads its
	# sweep off the record counter, the only 7445 crossing the run
	# makes.
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	lumi.global_position = RIDGE_WALK_START
	lumi.velocity = Vector2.ZERO
	for i in range(10):
		await physics_frame
	Input.action_press("move_right")
	var ascent_floor_ok := true
	var monotonic := true
	var last_x := lumi.global_position.x
	var guard := 0
	while lumi.global_position.x < RIDGE_CREST_X and guard < 240:
		await physics_frame
		guard += 1
		if lumi.global_position.x < last_x:
			monotonic = false
		last_x = lumi.global_position.x
		if not lumi.is_on_floor():
			ascent_floor_ok = false
	var crest_y := lumi.global_position.y
	Input.action_release("move_right")
	for i in range(10):
		await physics_frame
	# Board the chute face from rest, zero input.
	lumi.global_position = Vector2(LONG_BOARD_X, ridge.ground_top_at(LONG_BOARD_X) - CAPSULE_HALF)
	lumi.velocity = Vector2.ZERO
	for i in range(60):
		await physics_frame
		if lumi.is_on_floor():
			break
	var ride_floor_ok := true
	var aboard_ok := false
	var lower_speed := 0.0
	guard = 0
	while lumi.global_position.x < LONG_FOOT_X and guard < 200:
		await physics_frame
		guard += 1
		if not lumi.is_on_floor():
			ride_floor_ok = false
		if lumi._aboard_chute:
			aboard_ok = true
		if ridge.is_chute(lumi.global_position.x) and lumi.global_position.x >= LONG_LOWER_X:
			lower_speed = maxf(lower_speed, lumi._chute_speed)
	# The run-out sprint east onto the flat.
	Input.action_press("move_right")
	guard = 0
	while lumi.global_position.x < RUNOUT_END_X and guard < 120:
		await physics_frame
		guard += 1
	Input.action_release("move_right")
	for i in range(12):
		await physics_frame
	return {
		"ascent_floor_ok": ascent_floor_ok,
		"monotonic": monotonic,
		"crest_y": crest_y,
		"ride_floor_ok": ride_floor_ok,
		"aboard_ok": aboard_ok,
		"lower_speed": lower_speed,
	}


func _find_spore(plant: Node2D) -> Area2D:
	# The in-flight lob: a transient node the spitter added to its own
	# parent (the level) — projectiles carry no group (the fireball's
	# precedent), so the read is the script match.
	for child in plant.get_parent().get_children():
		if child.get_script() == SPORE_SCRIPT:
			return child
	return null


func _hollow_hazards(lumi: CharacterBody2D, plant: Node2D, flyer: Node2D) -> Dictionary:
	# The merged (j)+(k) pass. (j) In band: the windup began at (i)'s
	# stand (the player never left the band), the lob appears in the
	# tree within the guard, and its first 31 frames trace the closed
	# form (the spore's own headless seam — an assigned, never
	# integrated, position reads zero drift). Out of band: the plant
	# never winds up through the window's tail (the settle after the
	# lob is not a cycle start; the re-arm finds the player 260 px east
	# and stays idle). (k) Every frame of the pass samples the flyer's
	# lane against its closed form, accumulating to the 120-frame
	# trace.
	Input.action_release("move_left")
	Input.action_release("move_right")
	Input.action_release("crouch")
	Input.action_release("jump")
	lumi.global_position = BAND_REST
	lumi.velocity = Vector2.ZERO
	for i in range(10):
		await physics_frame
		if lumi.is_on_floor():
			break
	var fly_frames := 0
	var fly_drift := 0.0
	var fly_bounds_ok := true
	# In band: wait for the lob.
	var lob_seen := false
	var lob: Area2D = null
	var guard := 0
	while guard < 60:
		await physics_frame
		guard += 1
		fly_drift = maxf(fly_drift, _flyer_sample(flyer))
		fly_frames += 1
		if not _flyer_in_bounds(flyer):
			fly_bounds_ok = false
		var spore := _find_spore(plant)
		if spore != null:
			lob_seen = true
			lob = spore
			break
	# The lob's arc: the traced window.
	var lob_drift := 0.0
	if lob_seen:
		for i in range(SPORE_TRACE_FRAMES):
			await physics_frame
			fly_drift = maxf(fly_drift, _flyer_sample(flyer))
			fly_frames += 1
			if not _flyer_in_bounds(flyer):
				fly_bounds_ok = false
			lob_drift = maxf(
				lob_drift, lob.global_position.distance_to(lob.shot_position(lob.shot_time()))
			)
	# Out of band: the idle window, the trace completing alongside.
	lumi.global_position = OUT_OF_BAND
	lumi.velocity = Vector2.ZERO
	for i in range(10):
		await physics_frame
		if lumi.is_on_floor():
			break
	var idle_ok := true
	var idle_frames := 0
	guard = 0
	while (fly_frames < FLYER_TRACE_FRAMES or idle_frames < PLANT_IDLE_WINDOW) and guard < 120:
		await physics_frame
		guard += 1
		fly_drift = maxf(fly_drift, _flyer_sample(flyer))
		fly_frames += 1
		idle_frames += 1
		if not _flyer_in_bounds(flyer):
			fly_bounds_ok = false
		if plant.is_winding_up():
			idle_ok = false
	return {
		"lob_seen": lob_seen,
		"lob_drift": lob_drift,
		"idle_ok": idle_ok,
		"fly_frames": fly_frames,
		"fly_drift": fly_drift,
		"fly_bounds_ok": fly_bounds_ok,
	}


func _flyer_sample(flyer: Node2D) -> float:
	# The lane's closed form against the body's position — the same
	# frame's flight_time feeds both, so an assigned (never integrated)
	# lane reads zero drift.
	return flyer.global_position.distance_to(flyer.lane_position(flyer.flight_time()))


func _flyer_in_bounds(flyer: Node2D) -> bool:
	# The lane's analytic bounds: the position never leaves the origin
	# ± amplitude box — the sine's range, the amplitude exports' reach.
	var pos := flyer.global_position
	var origin: Vector2 = flyer.origin
	var amplitude: Vector2 = flyer.amplitude
	return (
		pos.x >= origin.x - amplitude.x - 0.01
		and pos.x <= origin.x + amplitude.x + 0.01
		and pos.y >= origin.y - amplitude.y - 0.01
		and pos.y <= origin.y + amplitude.y + 0.01
	)


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
