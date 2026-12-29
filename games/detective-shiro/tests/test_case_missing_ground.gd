extends SceneTree
## Headless test: The Case of the Missing Ground — the full beat flow
## driven through the public seams (player-polled interacts, bench wait,
## dialogue runner), the notebook data model (case, clues with hhmm
## timestamps, exactly one Star Fragment), idempotent beats, the dialogue
## input lock, and the double-interact-in-one-frame edge.
## Run: godot --headless --path games/detective-shiro --fixed-fps 60
##      -s res://tests/test_case_missing_ground.gd

var _failures := 0
var _finished_count := 0
var _case_opened_count := 0
var _solved_count := 0
var _fragment_total := -1
var _line_events: Array = []


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The -s compile gotcha: resolve the live autoloads dynamically.
	var clock = root.get_node("GameClock")
	var state = root.get_node("GameState")
	var runner = root.get_node("DialogueRunner")
	var game_state_script := load("res://scripts/game_state.gd")
	var case_script := load("res://scripts/cases/missing_ground.gd")

	# (a) DialogueRunner unit pins.
	runner.connect("finished", Callable(self, "_bump_finished"))
	runner.connect("line_changed", Callable(self, "_record_line"))
	runner.start([{"speaker": "X", "text": "one"}, {"speaker": "X", "text": "two"}])
	_check(runner.is_active, "(a) start() activates the dialogue")
	_check(
		runner.current_line().get("text", "") == "one" and _line_events == [0],
		"(a) start() shows line 0 and fires line_changed(0)"
	)
	runner.advance()
	_check(
		runner.current_line().get("text", "") == "two" and _line_events == [0, 1],
		"(a) advance() steps exactly one line"
	)
	runner.advance()
	_check(
		not runner.is_active and _finished_count == 1, "(a) stepping past the last line finishes"
	)
	runner.start([])
	_check(not runner.is_active, "(a) starting an empty conversation is a no-op")

	# Boot: freeze the ambient tick at the story state, then instantiate
	# the slice the way the game boots — Monday 06:30 Dawn.
	clock.game_minutes_per_real_second = 0.0
	clock.set_time(0, 390.0)
	var town: Node2D = load("res://scenes/town/soramachi_slice.tscn").instantiate()
	root.add_child(town)
	await physics_frame
	var shiro: CharacterBody2D = town.get_node("Shiro")
	var pose: Sprite2D = town.get_node("Shiro/ShiroVisual/Pose")
	var case: Node = town.get_node("MissingGround")
	var inspect_tex: Texture2D = load("res://sprites/characters/shiro-inspect.png")
	_check(case.beat == case_script.Beat.UNNOTICED, "(boot) the case starts unnoticed")
	_check(state.star_fragments == 0, "(boot) no Star Fragments yet")
	_check(not state.has_case(&"missing-ground"), "(boot) the case is not open yet")

	# (b) The input lock: movement zeroed while a conversation is live,
	# and the interact verb becomes "next line".
	runner.start([{"speaker": "X", "text": "hold"}, {"speaker": "X", "text": "still"}])
	Input.action_press("move_right")
	for i in range(30):
		await physics_frame
	var moved := shiro.position.length()
	Input.action_release("move_right")
	_check(moved < 1.0, "(b) Shiro moves < 1 px while a conversation is live (moved %.2f)" % moved)
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		runner.current_line().get("text", "") == "still",
		"(b) interact advances the line while locked"
	)
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(not runner.is_active, "(b) the last interact finishes the conversation")

	# (c) The notice beat at the south-rim overlook: case opens, clue 1 is
	# stamped, the inspect pose holds for the conversation.
	shiro.position = Vector2(700.0, 530.0)
	shiro.velocity = Vector2.ZERO
	for i in range(8):
		await physics_frame
	state.connect("case_opened", Callable(self, "_bump_case_opened"))
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(runner.is_active, "(c) noticing opens a conversation")
	_check(case.beat == case_script.Beat.NOTICED, "(c) the beat advances to NOTICED")
	_check(_case_opened_count == 1, "(c) the case opens (case_opened fired once)")
	var record = state.get_case(&"missing-ground")
	_check(record != null and record.clues.size() == 1, "(c) clue 1 is noted")
	_check(
		(
			record != null
			and record.clues[0].text == "No ground under Soramachi"
			and record.clues[0].timestamp == "Mon 06:30"
		),
		"(c) clue 1 reads 'No ground under Soramachi', stamped Mon 06:30"
	)
	_check(pose.texture == inspect_tex, "(c) Shiro holds the inspect pose during the notice")
	await _advance_dialogue(2)
	_check(not runner.is_active, "(c) the notice conversation ends")
	_check(pose.texture != inspect_tex, "(c) the inspect pose releases after the conversation")

	# (d) Idempotent notice: flavor only — no new clue, no re-open.
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		(
			runner.is_active
			and record.clues.size() == 1
			and _case_opened_count == 1
			and case.beat == case_script.Beat.NOTICED
		),
		"(d) re-noticing repeats a flavor line and notes nothing"
	)
	await _advance_dialogue(1)

	# (e) Aoi talk 1 by the fountain: "come back when the bakery opens".
	shiro.position = Vector2(1140.0, 350.0)
	shiro.velocity = Vector2.ZERO
	for i in range(8):
		await physics_frame
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		runner.is_active and case.beat == case_script.Beat.TALKED,
		"(e) Aoi talk 1 advances the beat to TALKED"
	)
	await _advance_dialogue(2)

	# (f) Aoi repeat: flavor only.
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		runner.is_active and case.beat == case_script.Beat.TALKED,
		"(f) talking again before the gate repeats the flavor line"
	)
	await _advance_dialogue(1)

	# (g) The bench wait: the clock skips to 07:00, the gate opens, clue 2
	# lands stamped with the opening time.
	shiro.position = Vector2(930.0, 470.0)
	shiro.velocity = Vector2.ZERO
	for i in range(8):
		await physics_frame
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		clock.minutes == 420.0 and clock.slot == 1, "(g) the bench wait advances the clock to 07:00"
	)
	_check(
		case.beat == case_script.Beat.GATE_SEEN,
		"(g) observing the opening advances the beat to GATE_SEEN"
	)
	_check(
		(
			record.clues.size() == 2
			and record.clues[1].text == "Bakery opened on time"
			and record.clues[1].timestamp == "Mon 07:00"
		),
		"(g) clue 2 reads 'Bakery opened on time', stamped Mon 07:00"
	)

	# (h) Aoi talk 2: the deduction, then the reveal solves the case with
	# exactly one Star Fragment.
	state.connect("case_solved", Callable(self, "_bump_solved"))
	state.connect("fragment_gained", Callable(self, "_record_fragment"))
	shiro.position = Vector2(1140.0, 350.0)
	shiro.velocity = Vector2.ZERO
	for i in range(8):
		await physics_frame
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		runner.is_active and case.beat == case_script.Beat.DEDUCED,
		"(h) Aoi talk 2 starts the deduction (beat DEDUCED)"
	)
	await _advance_dialogue(3)
	_check(
		case.beat == case_script.Beat.REVEALED and _solved_count == 1 and _fragment_total == 1,
		"(h) finishing the deduction reveals, solves the case, grants 1 fragment"
	)
	_check(
		(
			record.state == game_state_script.CaseState.SOLVED
			and record.clues.size() == 2
			and state.star_fragments == 1
		),
		"(h) the case record is SOLVED with both clues and 1 fragment total"
	)

	# (i) Idempotency after the reveal: flavor everywhere, nothing doubles.
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		runner.is_active and state.star_fragments == 1 and record.clues.size() == 2,
		"(i) Aoi after the reveal repeats a flavor line, grants nothing"
	)
	await _advance_dialogue(1)
	shiro.position = Vector2(700.0, 530.0)
	shiro.velocity = Vector2.ZERO
	for i in range(8):
		await physics_frame
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		runner.is_active and state.star_fragments == 1 and record.clues.size() == 2,
		"(i) the overlook after the reveal notes nothing new"
	)
	await _advance_dialogue(1)

	# (j) A double interact in one frame advances exactly one line.
	(
		runner
		. start(
			[
				{"speaker": "X", "text": "l0"},
				{"speaker": "X", "text": "l1"},
				{"speaker": "X", "text": "l2"},
			]
		)
	)
	var events_before := _line_events.size()
	Input.action_press("interact")
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		runner.current_line().get("text", "") == "l1" and _line_events.size() == events_before + 1,
		"(j) a double interact in one frame advances exactly one dialogue line"
	)
	await _advance_dialogue(2)

	# (k) The day is still Monday, the clock unharmed.
	_check(
		clock.day == 0 and clock.minutes == 420.0, "(k) the case closes with the day still Monday"
	)

	if _failures == 0:
		print("CASE PASS")
		quit(0)
	else:
		quit(1)


## One faithful interact press: press, a physics step, release, a step.
func _press_interact() -> void:
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame


## Advance a live conversation `count` lines (each press = one line).
func _advance_dialogue(count: int) -> void:
	for i in range(count):
		await _press_interact()


func _bump_finished() -> void:
	_finished_count += 1


func _bump_case_opened(_id: StringName) -> void:
	_case_opened_count += 1


func _bump_solved(_id: StringName) -> void:
	_solved_count += 1


func _record_fragment(total: int) -> void:
	_fragment_total = total


func _record_line(index: int) -> void:
	_line_events.append(index)


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
