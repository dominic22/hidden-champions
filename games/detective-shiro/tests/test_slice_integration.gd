extends SceneTree
## Headless test: the full slice run-through — the Case of the Missing
## Ground played as one continuous scripted run with held-input walking
## across the plaza (teleports only for the overlook spawn), plus the
## hardening seams pinned where the flow crosses them: the notebook and
## the bench wait refuse during a live conversation, zoom stays live
## mid-dialogue while prompts hide off the street preset, a double
## interact advances one line, the notebook opened mid-shutter-roll
## freezes the tween and the clock and both resume cleanly, the shutter
## keeps its daily schedule (closed at Night, re-opened Tuesday 07:00),
## and the Y-sort order flips as Shiro crosses the fountain's foot line.
## Run: godot --headless --path games/detective-shiro --fixed-fps 60
##      -s res://tests/test_slice_integration.gd

var _failures := 0
var _gate_count := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The -s compile gotcha: resolve the live autoloads dynamically.
	var clock = root.get_node("GameClock")
	var state = root.get_node("GameState")
	var runner = root.get_node("DialogueRunner")
	var game_state_script := load("res://scripts/game_state.gd")
	var case_script := load("res://scripts/cases/missing_ground.gd")

	# Boot: freeze the ambient tick for exact stamps, Monday 6:30 Dawn.
	clock.game_minutes_per_real_second = 0.0
	clock.set_time(0, 390.0)
	var town: Node2D = load("res://scenes/town/soramachi_slice.tscn").instantiate()
	root.add_child(town)
	await physics_frame
	await process_frame
	var shiro: CharacterBody2D = town.get_node("Shiro")
	var camera: Camera2D = town.get_node("TownCamera")
	var notebook = town.get_node("Notebook")
	var prompt = town.get_node("InteractPrompt")
	var tint = town.get_node("TimeTint")
	var shutter = town.get_node("Bakery/BakeryShutter")
	var fountain: Node2D = town.get_node("Fountain")
	var case_node = town.get_node("MissingGround")

	# (a) The boot states: Monday 06:30 Dawn, shop shut, dawn wash, book
	# closed, nothing in range at the lane spawn.
	_check(
		clock.day == 0 and clock.minutes == 390.0 and clock.slot == 0,
		"(a) the slice boots Monday 06:30 Dawn"
	)
	_check(shutter.is_open == false, "(a) the bakery shutter is closed at Dawn")
	_check(tint._target == Palette.TINT_DAWN, "(a) the tint snaps to the Dawn wash")
	_check(
		state.notebook_open == false and self.paused == false,
		"(a) the notebook starts closed and the world runs"
	)
	_check(prompt.visible == false, "(a) no prompt at the lane spawn")

	# (b) Spawn at the south-rim overlook; the notice opens the case.
	await _settle(shiro, Vector2(700.0, 530.0))
	_check(
		prompt.visible == true and prompt.verb == "Look",
		"(b) the notice prompt reads Look at the overlook"
	)
	await _interact()
	_check(
		runner.is_active == true and case_node.beat == case_script.Beat.NOTICED,
		"(b) the notice opens the conversation and the case"
	)
	var record = state.get_case(&"missing-ground")
	_check(
		(
			record != null
			and record.clues.size() == 1
			and record.clues[0].text == "No ground under Soramachi"
			and record.clues[0].timestamp == "Mon 06:30"
		),
		"(b) clue 1 'No ground under Soramachi' stamps Mon 06:30"
	)
	await _advance_dialogue(2)
	_check(runner.is_active == false, "(b) the notice conversation ends")

	# (c) The walk to Aoi — held input across the plaza, no teleports:
	# east along the south rim, north through the bench gap past the
	# fountain, east into Aoi's circle.
	var ok_c1 := await _walk_leg(shiro, "move_right", 1050.0)
	_check(ok_c1, "(c) walk east along the south rim to the fountain meridian")
	var ok_c2 := await _walk_leg(shiro, "move_up", 350.0)
	_check(ok_c2, "(c) walk north through the bench gap")
	_check(
		shiro.global_position.y > fountain.position.y,
		"(c) south of the fountain, Shiro's foot Y > the fountain's (Y-sort draws him in front)"
	)
	var ok_c3 := await _walk_leg(shiro, "move_right", 1140.0)
	_check(ok_c3, "(c) walk east into Aoi's circle")
	_check(
		prompt.visible == true and prompt.verb == "Talk",
		"(c) the Aoi prompt reads Talk after the walk"
	)

	# (d) Aoi talk 1: "come back when the bakery opens."
	await _interact()
	_check(case_node.beat == case_script.Beat.TALKED, "(d) talk 1 advances the beat to TALKED")
	await _advance_dialogue(2)
	_check(runner.is_active == false, "(d) talk 1 ends")

	# (e) The walk to the bench — west over the fountain's south shoulder,
	# south through the gap, west below the west bench.
	var ok_e1 := await _walk_leg(shiro, "move_left", 1000.0)
	_check(ok_e1, "(e) walk west over the fountain's south shoulder")
	var ok_e2 := await _walk_leg(shiro, "move_down", 480.0)
	_check(ok_e2, "(e) walk south through the bench gap")
	var ok_e3 := await _walk_leg(shiro, "move_left", 930.0)
	_check(ok_e3, "(e) walk west to the bench")
	_check(
		prompt.visible == true and prompt.verb == "Wait...",
		"(e) the bench prompt reads Wait... after the walk"
	)

	# (f) Hardening at the bench: a live conversation locks the world's
	# verbs out while the camera and the dialogue keep working.
	var bench_minutes: float = clock.minutes
	_check(bench_minutes == 390.0, "(f) the clock still reads 06:30 at the bench")
	runner.start(
		[
			{"speaker": "X", "text": "w0"},
			{"speaker": "X", "text": "w1"},
			{"speaker": "X", "text": "w2"}
		]
	)
	await physics_frame
	await process_frame
	_check(prompt.visible == false, "(f) rule 3: the prompt hides during the conversation")
	await _press_ui("notebook")
	_check(
		self.paused == false and state.notebook_open == false,
		"(f) the notebook refuses to open during a conversation"
	)
	await _step_camera("zoom_out")
	_check(camera.preset == 1, "(f) zoom_out steps to the district preset mid-conversation")
	await _step_camera("zoom_in")
	_check(camera.preset == 0, "(f) zoom_in returns to the street preset mid-conversation")
	# A double interact in one physics frame advances exactly one line.
	Input.action_press("interact")
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		runner.current_line().get("text", "") == "w1",
		"(f) a double interact in one frame advances exactly one line"
	)
	# The wait verb is locked out: each interact feeds the dialogue, the
	# clock never moves.
	await _interact()
	_check(
		runner.current_line().get("text", "") == "w2" and clock.minutes == bench_minutes,
		"(f) interact feeds the conversation, not the bench"
	)
	await _interact()
	_check(
		runner.is_active == false and clock.minutes == bench_minutes,
		"(f) the wait never fired while the conversation was live"
	)
	_check(
		prompt.visible == true and prompt.verb == "Wait...",
		"(f) the bench prompt returns with the conversation closed"
	)

	# (g) The bench wait: 07:00 Morning, the gate opens at the boundary
	# instant and clue 2 stamps the opening.
	await _interact()
	_check(
		clock.minutes == 420.0 and clock.slot == 1,
		"(g) the wait lands on the 07:00 Morning boundary"
	)
	_check(shutter.is_open == true, "(g) the shutter opens at the boundary")
	_check(
		(
			case_node.beat == case_script.Beat.GATE_SEEN
			and record.clues.size() == 2
			and record.clues[1].text == "Bakery opened on time"
			and record.clues[1].timestamp == "Mon 07:00"
		),
		"(g) clue 2 'Bakery opened on time' stamps Mon 07:00 (beat GATE_SEEN)"
	)

	# (h) The notebook mid-roll: the open tween freezes under the pause,
	# the clock holds at full pace, and both resume cleanly on close.
	for i in range(8):
		await physics_frame
	var mid_roll: float = shutter._open_amount
	_check(mid_roll > 0.0 and mid_roll < 1.0, "(h) the shutter tween is mid-roll (%.3f)" % mid_roll)
	await _press_ui("notebook")
	_check(
		self.paused == true and state.notebook_open == true,
		"(h) the notebook opens and pauses mid-roll"
	)
	_check(prompt.visible == false, "(h) the prompt hides under the pause (ALWAYS + guard, live)")
	# The pause, not the frozen test tick, is doing the holding: run the
	# pace at full speed under the book and the minute must not move.
	clock.game_minutes_per_real_second = 2.4
	var paused_minutes: float = clock.minutes
	for i in range(30):
		await process_frame
	_check(
		clock.minutes == paused_minutes,
		"(h) the clock holds its minute under the notebook at full pace"
	)
	clock.game_minutes_per_real_second = 0.0
	var frozen_roll: float = shutter._open_amount
	for i in range(20):
		await process_frame
	_check(
		shutter._open_amount == frozen_roll, "(h) the open tween freezes exactly under the pause"
	)
	# The live mid-flow render: both clues noted, the case still open.
	var snap: Dictionary = notebook.snapshot()
	var snap_cases: Array = snap["cases"]
	var case_row: Dictionary = snap_cases[0]
	_check(
		(
			bool(snap["placeholder"]) == false
			and bool(snap["open"]) == true
			and snap_cases.size() == 1
		),
		"(h) the mid-flow notebook reads the live case with no placeholder"
	)
	_check(
		(case_row["clues"] as Array).size() == 2 and bool(case_row["solved"]) == false,
		"(h) the mid-flow notebook renders both clues, the case unsolved"
	)
	await _press_ui("notebook")
	_check(self.paused == false, "(h) closing the notebook unpauses the world")
	var rolled_done := false
	for i in range(150):
		if shutter._open_amount >= 0.999:
			rolled_done = true
			break
		await physics_frame
	_check(rolled_done, "(h) the tween resumes after the close and completes")

	# (i) Back across the plaza for the deduction, then the reveal.
	var ok_i1 := await _walk_leg(shiro, "move_right", 1000.0)
	_check(ok_i1, "(i) walk east below the benches")
	var ok_i2 := await _walk_leg(shiro, "move_up", 350.0)
	_check(ok_i2, "(i) walk north through the gap")
	var ok_i3 := await _walk_leg(shiro, "move_right", 1140.0)
	_check(ok_i3, "(i) walk east back to Aoi")
	await _interact()
	_check(case_node.beat == case_script.Beat.DEDUCED, "(i) talk 2 starts the deduction")
	await _advance_dialogue(3)
	_check(
		case_node.beat == case_script.Beat.REVEALED and state.star_fragments == 1,
		"(i) the reveal solves the case and grants exactly one Star Fragment"
	)
	_check(
		record.state == game_state_script.CaseState.SOLVED and record.clues.size() == 2,
		"(i) the record reads SOLVED with both clues"
	)

	# (j) The closing states: the zoom round-trip keeps its prompt gating,
	# the notebook renders the solved spread, the wash is Morning, and
	# the camera rides Shiro at the street preset.
	await _step_camera("zoom_out")
	_check(
		camera.preset == 1 and prompt.visible == false,
		"(j) the district zoom hides the in-range prompt (rule 1)"
	)
	await _step_camera("zoom_in")
	_check(
		camera.preset == 0 and prompt.visible == true,
		"(j) back at the street preset the prompt returns"
	)
	await _press_ui("notebook")
	_check(self.paused == true, "(j) the notebook opens for the solved render")
	snap = notebook.snapshot()
	snap_cases = snap["cases"]
	case_row = snap_cases[0]
	var clue_rows: Array = case_row["clues"]
	_check(
		(
			bool(case_row["solved"]) == true
			and str(case_row["title"]) == "The Case of the Missing Ground"
		),
		"(j) the notebook renders the case SOLVED with its title"
	)
	_check(
		(
			str(clue_rows[0]["text"]) == "No ground under Soramachi"
			and str(clue_rows[0]["timestamp"]) == "Mon 06:30"
			and str(clue_rows[1]["text"]) == "Bakery opened on time"
			and str(clue_rows[1]["timestamp"]) == "Mon 07:00"
		),
		"(j) the notebook renders both clues with their stamps"
	)
	_check(
		int(snap["star_fragments"]) == 1 and state.star_fragments == 1,
		"(j) the badge renders the one Star Fragment"
	)
	await _press_ui("notebook")
	_check(self.paused == false, "(j) closing the solved notebook unpauses")
	for i in range(60):
		if _tint_converged(tint):
			break
		await process_frame
	_check(
		tint._target == Palette.TINT_MORNING and _tint_converged(tint),
		"(j) the wash has converged to Morning after the wait"
	)
	for i in range(160):
		await physics_frame
	_check(
		(
			camera.preset == 0
			and camera.global_position == shiro.global_position + camera.follow_offset
		),
		"(j) the camera pins to Shiro + the street offset at the settled street preset"
	)

	# (k) The shutter keeps its daily schedule: shut for the night, open
	# again Tuesday morning — and the solved case notes nothing new.
	shutter.gate_opened.connect(_bump_gate)
	clock.set_time(0, 1200.0)
	_check(shutter.is_open == false and clock.slot == 5, "(k) the 20:00 Night slot closes the shop")
	for i in range(60):
		await physics_frame
	_check(shutter._open_amount <= 0.001, "(k) the close tween completes")
	clock.set_time(1, 420.0)
	_check(
		shutter.is_open == true and _gate_count == 1 and clock.day == 1,
		"(k) the shutter re-opens Tuesday 07:00 (gate_opened fired once)"
	)
	_check(
		record.clues.size() == 2 and state.star_fragments == 1,
		"(k) the daily re-open notes nothing new on the solved case"
	)
	var reopened := false
	for i in range(120):
		if shutter._open_amount >= 0.999:
			reopened = true
			break
		await physics_frame
	_check(reopened, "(k) the re-open tween completes")

	# (l) Y-sort, behind: the walk around the fountain's west shoulder to
	# its north side flips the draw order.
	var ok_l1 := await _walk_leg(shiro, "move_left", 940.0)
	_check(ok_l1, "(l) walk west clear of the fountain")
	var ok_l2 := await _walk_leg(shiro, "move_up", 120.0)
	_check(ok_l2, "(l) walk north past the fountain's west shoulder")
	var ok_l3 := await _walk_leg(shiro, "move_right", 1050.0)
	_check(ok_l3, "(l) walk east in behind the fountain")
	_check(
		shiro.global_position.y < fountain.position.y,
		"(l) north of the fountain, Shiro's foot Y < the fountain's (Y-sort draws him behind)"
	)

	if _failures == 0:
		print("SLICE PASS")
		quit(0)
	else:
		quit(1)


## Walk one axis-aligned leg with held input: press the action, hold
## until the along-axis coordinate crosses the target, release, and let
## the body settle to a stop. Returns false when the leg never arrives
## (blocked or short of the target) — a hard, walkable failure.
func _walk_leg(shiro: CharacterBody2D, action: String, target: float, max_frames := 400) -> bool:
	var vertical := action == "move_up" or action == "move_down"
	var negative := action == "move_left" or action == "move_up"
	Input.action_press(action)
	var arrived := false
	for i in range(max_frames):
		await physics_frame
		var here: float = shiro.position.y if vertical else shiro.position.x
		var crossed := here <= target if negative else here >= target
		if crossed:
			arrived = true
			break
	Input.action_release(action)
	for i in range(12):
		await physics_frame
	return arrived


## Teleport Shiro and let the physics steps settle the area detection.
func _settle(shiro: CharacterBody2D, pos: Vector2) -> void:
	shiro.position = pos
	shiro.velocity = Vector2.ZERO
	for i in range(8):
		await physics_frame


## A faithful interact press (the player polls in _physics_process). The
## press is held across two physics steps — a one-step hold can land its
## release between the physics signal and the node poll and go unobserved.
func _interact() -> void:
	Input.action_press("interact")
	await physics_frame
	await physics_frame
	Input.action_release("interact")
	await physics_frame


## A faithful UI-key press (the notebook polls in _process, the world in
## _physics_process): press, let both step observe it, release, let both
## step observe the release — one clean edge under any signal ordering.
func _press_ui(action: String) -> void:
	Input.action_press(action)
	await physics_frame
	await process_frame
	await process_frame
	Input.action_release(action)
	await physics_frame
	await process_frame


## A faithful camera-action press (the camera polls in _physics_process).
## Like _interact: the press spans two physics steps so the poll always
## observes it.
func _step_camera(action: String) -> void:
	Input.action_press(action)
	await physics_frame
	await physics_frame
	Input.action_release(action)
	await physics_frame


## Advance a live conversation `count` lines (each press = one line).
func _advance_dialogue(count: int) -> void:
	for i in range(count):
		await _interact()


## All four channels of the wash within 0.001 of the slot target.
func _tint_converged(tint) -> bool:
	var target: Color = tint._target
	var current: Color = tint._current
	return (
		absf(current.r - target.r) < 0.001
		and absf(current.g - target.g) < 0.001
		and absf(current.b - target.b) < 0.001
		and absf(current.a - target.a) < 0.001
	)


func _bump_gate() -> void:
	_gate_count += 1


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
