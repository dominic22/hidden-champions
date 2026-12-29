extends SceneTree
## Headless test: the notebook UI pass (design/ui/design.md §14) — the
## grep pins (palette hexes + rect constants verbatim in the sources), the
## notebook's open/close pause semantics (flag + pause land together, the
## clock frozen while open, close unpauses and the clock resumes), page
## turning, the zero-case "???" placeholder snapshot, the SOLVED render
## through the full task-7 case flow, the dialogue box show/advance/hide
## with the movement lock, and the interact prompt's four visibility rules
## with per-class verbs. The prompt's PROCESS_MODE_ALWAYS + pause guard is
## the documented design deviation — rule 4 is pinned live here.
## Run: godot --headless --path games/detective-shiro --fixed-fps 60
##      -s res://tests/test_notebook_ui.gd

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The -s compile gotcha: resolve the live autoloads dynamically.
	var clock = root.get_node("GameClock")
	var state = root.get_node("GameState")
	var runner = root.get_node("DialogueRunner")

	# (a) Grep pins (§14): the design values live verbatim in the sources.
	_pin_contains(
		"res://scripts/palette.gd",
		[
			"#FDFBF7",
			"#3D3D3D",
			"#E74C3C",
			"#5DADE2",
			"#8B4513",
			"#FFD700",
			"#FFF9C4",
			"#BBDEFB",
			"#F8BBD0",
		],
		"(a) all nine UI palette hexes are in palette.gd"
	)
	_pin_contains(
		"res://scripts/ui/notebook.gd",
		["Rect2(96, 44, 1088, 632)", "Rect2(660, 44, 524, 632)"],
		"(a) the notebook spread rects are grep-pinned"
	)
	_pin_contains(
		"res://scripts/ui/dialogue_box.gd",
		["Rect2(88, 580, 1104, 108)", "Rect2(112, 556, 168, 48)"],
		"(a) the dialogue strip + plate rects are grep-pinned"
	)
	_pin_contains(
		"res://scripts/ui/interact_prompt.gd",
		["Vector2(92, 44)", "152.0"],
		"(a) the prompt size + Aoi lift are grep-pinned"
	)
	_pin_contains(
		"res://scripts/ui/notebook_map.gd",
		["Rect2(-900, -660, 2400, 1460)", "Rect2(708, 190, 428, 260)"],
		"(a) the map projection rects are grep-pinned"
	)
	_pin_contains(
		"res://scenes/ui/notebook.tscn", ["layer = 70"], "(a) the notebook sits on layer 70"
	)
	_pin_contains(
		"res://scenes/ui/dialogue_box.tscn", ["layer = 60"], "(a) the dialogue box sits on layer 60"
	)

	# Boot: the town with its three UI instances, the clock ticking at the
	# story pace (the freeze pin below must stop a RUNNING clock).
	var town: Node2D = load("res://scenes/town/soramachi_slice.tscn").instantiate()
	root.add_child(town)
	await physics_frame
	await process_frame
	var shiro: CharacterBody2D = town.get_node("Shiro")
	var camera: Camera2D = town.get_node("TownCamera")
	var notebook = town.get_node("Notebook")
	var box = town.get_node("DialogueBox")
	var prompt = town.get_node("InteractPrompt")
	var case_node: Node = town.get_node("MissingGround")
	var case_script := load("res://scripts/cases/missing_ground.gd")

	# (b) Zero-case snapshot (GameState is fresh): the "???" placeholder path.
	var snap: Dictionary = notebook.snapshot()
	var snap_cases: Array = snap["cases"]
	_check(
		bool(snap["placeholder"]) == true and snap_cases.is_empty(),
		"(b) the zero-case snapshot shows the ??? placeholder path"
	)
	_check(
		int(snap["star_fragments"]) == 0 and bool(snap["open"]) == false,
		"(b) the notebook starts closed with no fragments"
	)

	# (c) Open: flag + pause land together in the press's frame — the
	# entrance tween is still mid-flight, proving the pause never waits
	# for the paper animation.
	Input.action_press("notebook")
	await physics_frame
	await process_frame
	await process_frame
	var entrance_at_open: float = notebook._entrance
	_check(
		self.paused == true and state.notebook_open == true,
		"(c) the notebook press opens and pauses in the same frame"
	)
	_check(
		entrance_at_open < 1.0,
		"(c) the pause does not wait for the entrance tween (entrance %.2f)" % entrance_at_open
	)
	Input.action_release("notebook")
	await physics_frame
	await process_frame

	# (d) Clock freeze while open: the pausable clock holds the exact
	# minute across 60 frames at the running pace.
	var ref_minutes: float = clock.minutes
	for i in range(60):
		await process_frame
	_check(
		clock.minutes == ref_minutes,
		"(d) GameClock.minutes identical across 60 frames while open (%.3f)" % clock.minutes
	)

	# (e) Page turning (§3): move_right → the map page, move_left → back.
	await _press_ui("move_right")
	snap = notebook.snapshot()
	_check(int(snap["page"]) == 1, "(e) move_right turns to the map page")
	await _press_ui("move_left")
	snap = notebook.snapshot()
	_check(int(snap["page"]) == 0, "(e) move_left turns back to the cases page")

	# (f) Close: unpause the same frame, and the clock actually resumes.
	await _press_ui("notebook")
	_check(
		self.paused == false and state.notebook_open == false,
		"(f) the second notebook press closes and unpauses"
	)
	var resumed_minutes: float = clock.minutes
	for i in range(10):
		await process_frame
	_check(
		clock.minutes > resumed_minutes,
		"(f) the clock resumes after the close (%.3f > %.3f)" % [clock.minutes, resumed_minutes]
	)

	# (g) Esc closes too (§3's contract).
	await _press_ui("notebook")
	_check(
		self.paused == true and state.notebook_open == true,
		"(g) the notebook reopens for the Esc pin"
	)
	await _press_ui("ui_cancel")
	_check(
		self.paused == false and state.notebook_open == false,
		"(g) Esc closes the notebook and unpauses"
	)

	# From here the pins are exact-minute: freeze the ambient tick and
	# return to the story boot state.
	clock.game_minutes_per_real_second = 0.0
	clock.set_time(0, 390.0)

	# (h) The task-7 case flow with the prompt pins riding along.
	# Notice point: the prompt says Look; during the conversation rule 3
	# hides it; the case opens with clue 1 stamped Mon 06:30.
	await _settle(shiro, Vector2(700.0, 530.0))
	_check(
		prompt.visible == true and prompt.verb == "Look",
		"(h) the notice prompt reads Look at street zoom"
	)
	await _interact()
	_check(prompt.visible == false, "(h) rule 3: the prompt hides during the conversation")
	_check(runner.is_active, "(h) noticing opens the notice conversation")
	_check(case_node.beat == case_script.Beat.NOTICED, "(h) the beat advances to NOTICED")
	await _advance_dialogue(2)
	_check(runner.is_active == false, "(h) the notice conversation ends")
	_check(prompt.visible == true, "(h) the prompt returns once the conversation ends")
	var record = state.get_case(&"missing-ground")
	_check(
		record != null and record.clues.size() == 1,
		"(h) clue 1 'No ground under Soramachi' is noted"
	)

	# Aoi talk 1: the prompt says Talk; the beat reaches TALKED.
	await _settle(shiro, Vector2(1140.0, 350.0))
	_check(
		prompt.visible == true and prompt.verb == "Talk",
		"(h) the Aoi prompt reads Talk at street zoom"
	)
	await _interact()
	_check(case_node.beat == case_script.Beat.TALKED, "(h) Aoi talk 1 advances the beat to TALKED")
	await _advance_dialogue(2)

	# Bench: the prompt says Wait...; the wait lands on 07:00 and clue 2
	# is stamped with the opening.
	await _settle(shiro, Vector2(930.0, 470.0))
	_check(
		prompt.visible == true and prompt.verb == "Wait...",
		"(h) the bench prompt reads Wait... at street zoom"
	)
	await _interact()
	_check(
		clock.minutes == 420.0 and clock.slot == 1, "(h) the bench wait lands on the 07:00 boundary"
	)
	_check(
		case_node.beat == case_script.Beat.GATE_SEEN and record.clues.size() == 2,
		"(h) observing the opening reaches GATE_SEEN with clue 2 noted"
	)

	# Street-only rule (§7 rule 1): district zoom hides the prompt even
	# in range; back at street it returns.
	await _step_camera("zoom_out")
	_check(camera.preset == 1, "(h) zoom_out reaches the district preset")
	_check(prompt.visible == false, "(h) rule 1: the prompt hides at the district preset")
	await _step_camera("zoom_in")
	_check(camera.preset == 0, "(h) zoom_in returns to the street preset")
	_check(prompt.visible == true, "(h) the prompt returns at street zoom")

	# Aoi talk 2: the deduction, then the reveal solves the case.
	await _settle(shiro, Vector2(1140.0, 350.0))
	await _interact()
	_check(case_node.beat == case_script.Beat.DEDUCED, "(h) Aoi talk 2 starts the deduction")
	await _advance_dialogue(3)
	_check(
		case_node.beat == case_script.Beat.REVEALED and state.star_fragments == 1,
		"(h) the reveal solves the case and grants exactly one fragment"
	)

	# Out of range: no prompt at all.
	await _settle(shiro, Vector2(0.0, 0.0))
	_check(prompt.visible == false, "(h) out of range the prompt stays hidden")

	# (i) The SOLVED render: in range at the bench, rule 4 hides the
	# prompt under the open book, and the snapshot shows the solved case.
	await _settle(shiro, Vector2(930.0, 470.0))
	_check(prompt.visible == true, "(i) back in range, the prompt shows before the open")
	await _press_ui("notebook")
	_check(self.paused == true, "(i) the notebook opens paused for the solved render")
	_check(prompt.visible == false, "(i) rule 4: the prompt hides while the notebook is open")
	snap = notebook.snapshot()
	snap_cases = snap["cases"]
	var case_row: Dictionary = snap_cases[0]
	var clue_rows: Array = case_row["clues"]
	var clue0: Dictionary = clue_rows[0]
	var clue1: Dictionary = clue_rows[1]
	_check(
		bool(snap["placeholder"]) == false and snap_cases.size() == 1,
		"(i) the solved snapshot shows the case (no placeholder)"
	)
	_check(
		(
			bool(case_row["solved"]) == true
			and str(case_row["title"]) == "The Case of the Missing Ground"
		),
		"(i) the case renders SOLVED with its title"
	)
	_check(
		(
			str(clue0["text"]) == "No ground under Soramachi"
			and str(clue0["timestamp"]).begins_with("Mon 06:")
		),
		"(i) clue 1 stamps Mon 06:xx (%s)" % str(clue0["timestamp"])
	)
	_check(
		str(clue1["text"]) == "Bakery opened on time" and str(clue1["timestamp"]) == "Mon 07:00",
		"(i) clue 2 stamps exactly Mon 07:00"
	)
	_check(
		int(snap["star_fragments"]) == 1 and state.star_fragments == 1,
		"(i) the badge renders the same fragment source (1)"
	)
	await _press_ui("notebook")
	_check(self.paused == false, "(i) closing the solved notebook unpauses")
	for i in range(3):
		await physics_frame
	_check(prompt.visible == true, "(i) the prompt returns after the close")

	# (j) The dialogue box: show + plate, the blocked-open contract, the
	# movement lock, advance, and the same-frame hide on finish.
	runner.start([{"speaker": "Aoi", "text": "hi"}, {"speaker": "Aoi", "text": "there"}])
	await physics_frame
	await process_frame
	_check(box.visible == true, "(j) the box shows when a conversation starts")
	_check(
		box.plate_text == "Aoi" and box.body_text == "hi",
		"(j) the plate reads the speaker and the strip the line"
	)
	# The design-gate decision: the notebook is blocked during dialogue.
	await _press_ui("notebook")
	_check(
		self.paused == false and state.notebook_open == false,
		"(j) the notebook refuses to open during a conversation"
	)
	# Movement lock: the world stays alive but Shiro listens.
	var before: Vector2 = shiro.position
	Input.action_press("move_right")
	for i in range(30):
		await physics_frame
	Input.action_release("move_right")
	await physics_frame
	var moved: float = shiro.position.distance_to(before)
	_check(moved < 1.0, "(j) Shiro moves < 1 px while a conversation is live (moved %.2f)" % moved)
	# Advance + hide: interact steps lines; the last one hides the box in
	# the same frame (no exit animation).
	await _interact()
	_check(
		runner.is_active and box.body_text == "there" and box.visible == true,
		"(j) interact advances to the second line"
	)
	await _interact()
	_check(
		runner.is_active == false and box.visible == false,
		"(j) finishing hides the box the same frame"
	)

	if _failures == 0:
		print("NOTEBOOK PASS")
		quit(0)
	else:
		quit(1)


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


## A faithful interact press (the player polls in _physics_process).
func _interact() -> void:
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame


## A faithful camera-action press (the camera polls in _physics_process).
func _step_camera(action: String) -> void:
	Input.action_press(action)
	await physics_frame
	Input.action_release(action)
	await physics_frame


## Advance a live conversation `count` lines (each press = one line).
func _advance_dialogue(count: int) -> void:
	for i in range(count):
		await _interact()


## Teleport Shiro and let the physics steps settle the area detection.
func _settle(shiro: CharacterBody2D, pos: Vector2) -> void:
	shiro.position = pos
	shiro.velocity = Vector2.ZERO
	for i in range(8):
		await physics_frame


func _pin_contains(path: String, needles: Array, msg: String) -> void:
	var src := FileAccess.get_file_as_string(path)
	var ok := true
	for n in needles:
		if not src.contains(str(n)):
			ok = false
			push_error("missing pin '%s' in %s" % [str(n), path])
	_check(ok, msg)


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
