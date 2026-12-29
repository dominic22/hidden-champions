extends SceneTree
## Headless test: the week clock — slot derivation, the dawn-rollover
## calendar (nights keep their evening's day label), tick determinism at
## fixed fps, advance_to_next_slot across the night wrap and Sunday→Monday,
## the bench wait through the full player-poll path, the bakery shutter
## schedule with its once-per-opening gate signal, and the tint convergence.
## Run: godot --headless --path games/detective-shiro --fixed-fps 60
##      -s res://tests/test_clock.gd

var _failures := 0
var _slot_events: Array = []
var _day_events: Array = []
var _gate_opens: Array = []
var _gate_closes := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# The -s compile gotcha: the GameClock autoload global is unavailable
	# here — resolve the live autoload and dispatch dynamically.
	var clock = root.get_node("GameClock")
	_check(clock != null, "GameClock autoload is registered")

	# (a) Slot derivation across the whole day.
	clock.set_time(0, 419.0)
	_check(clock.slot == 0, "(a) 06:59 is Dawn")
	clock.set_time(0, 420.0)
	_check(clock.slot == 1, "(a) 07:00 is Morning")
	clock.set_time(0, 660.0)
	_check(clock.slot == 2, "(a) 11:00 is Noon")
	clock.set_time(0, 840.0)
	_check(clock.slot == 3, "(a) 14:00 is Afternoon")
	clock.set_time(0, 1020.0)
	_check(clock.slot == 4, "(a) 17:00 is Evening")
	clock.set_time(0, 1200.0)
	_check(clock.slot == 5, "(a) 20:00 is Night")
	clock.set_time(0, 1320.0)
	_check(clock.slot == 5, "(a) 22:00 is Night")
	clock.set_time(0, 299.0)
	_check(clock.slot == 5, "(a) 04:59 is Night")
	clock.set_time(0, 300.0)
	_check(clock.slot == 0, "(a) 05:00 is Dawn")

	# (b) The night keeps its evening's day label — the calendar turns at
	# dawn, not midnight.
	clock.set_time(0, 90.0)
	_check(clock.day == 0 and clock.slot == 5, "(b) 01:30 is Night of the SAME day")
	_check(clock.hhmm == "Mon 01:30", "(b) hhmm reads Mon 01:30")
	clock.set_time(0, 390.0)
	_check(clock.hhmm == "Mon 06:30", "(b) hhmm reads Mon 06:30")
	clock.set_time(6, 1380.0)
	_check(clock.hhmm == "Sun 23:00", "(b) hhmm reads Sun 23:00")

	# (c) Tick determinism: two identical 60-frame windows agree to the
	# float, and the fixed-fps pace advances ≈ 2.4 game minutes. The phase
	# sync await pins both runs to the same point in the frame cycle —
	# otherwise the first window can span 59 process invocations and the
	# second 60 (a harness artifact, not clock drift).
	await process_frame
	clock.set_time(0, 390.0)
	for i in range(60):
		await process_frame
	var run1: float = clock.minutes
	await process_frame
	clock.set_time(0, 390.0)
	for i in range(60):
		await process_frame
	var run2: float = clock.minutes
	_check(
		run1 == run2,
		"(c) two identical 60-frame ticks agree to the float (%.6f == %.6f)" % [run1, run2]
	)
	_check(
		absf(run1 - 392.4) < 0.05,
		"(c) 60 frames at 60 fps advance ≈ 2.4 game minutes (got %.3f)" % (run1 - 390.0)
	)

	# (d) advance_to_next_slot: same-day boundaries and the night wrap.
	clock.set_time(0, 390.0)
	clock.advance_to_next_slot()
	_check(
		clock.day == 0 and clock.minutes == 420.0,
		"(d) advance from 06:30 lands on 07:00 the same day"
	)
	clock.set_time(0, 1260.0)
	clock.advance_to_next_slot()
	_check(
		clock.day == 1 and clock.minutes == 300.0,
		"(d) advance from 21:00 lands on 05:00 the next day"
	)
	clock.set_time(0, 180.0)
	clock.advance_to_next_slot()
	_check(
		clock.day == 1 and clock.minutes == 300.0,
		"(d) advance from Monday 03:00 lands on the next day's dawn"
	)
	clock.set_time(6, 1260.0)
	clock.advance_to_next_slot()
	_check(clock.day == 0 and clock.minutes == 300.0, "(d) Sunday 21:00 wraps to Monday 05:00")

	# (e) Signals fire once, with the right arguments; a same-slot set_time
	# stays silent.
	_slot_events = []
	_day_events = []
	clock.connect("slot_changed", Callable(self, "_record_slot"))
	clock.connect("day_changed", Callable(self, "_record_day"))
	clock.set_time(0, 390.0)
	clock.advance_to_next_slot()
	clock.advance_to_next_slot()
	_check(
		_slot_events == [[1, 0], [2, 0]] and _day_events == [],
		"(e) slot_changed fires once per boundary with (slot, day) args"
	)
	# Sunday 21:00 (the set_time itself emits day/slot changes — clear the
	# recorders so the wrap emissions pin exactly).
	clock.set_time(6, 1260.0)
	_slot_events = []
	_day_events = []
	clock.advance_to_next_slot()
	_check(
		_slot_events == [[0, 0]] and _day_events == [0],
		"(e) the Sunday-night wrap fires slot_changed(0, 0) and day_changed(0)"
	)
	# Same-slot set_time stays silent (the wrap landed at Monday Dawn;
	# 05:50 is still Dawn).
	clock.set_time(0, 350.0)
	_check(_slot_events.size() == 1, "(e) set_time to the SAME slot emits nothing")

	# From here the pins are exact-minute: freeze the ambient tick (the
	# pace export is the honest seam) and return to the story boot state —
	# the town below boots the way the game does, Monday 06:30 Dawn.
	clock.game_minutes_per_real_second = 0.0
	clock.set_time(0, 390.0)

	# (boot) The slice boots like the game: shutter closed, noren hidden,
	# tint snapped to dawn.
	var town: Node2D = load("res://scenes/town/soramachi_slice.tscn").instantiate()
	root.add_child(town)
	await physics_frame
	var shiro: CharacterBody2D = town.get_node("Shiro")
	var wait_west: Area2D = town.get_node("WaitSpotWest")
	var shutter: Node2D = town.get_node("Bakery/BakeryShutter")
	var noren: CanvasItem = town.get_node("NorenBread")
	var tint_rect: ColorRect = town.get_node("TimeTint/TintRect")
	_check(
		shutter.is_open == false and shutter._open_amount == 0.0 and not noren.visible,
		"(boot) Monday 06:30: the shutter is closed, noren hidden"
	)
	_check(tint_rect.color == Palette.TINT_DAWN, "(boot) the tint boots snapped to the dawn target")
	_gate_opens = []
	_gate_closes = 0
	shutter.connect("gate_opened", Callable(self, "_record_gate_open"))
	shutter.connect("gate_closed", Callable(self, "_record_gate_close"))

	# (f) The bench wait through the full player-poll path: Shiro stands at
	# the west bench, presses interact, the clock skips to the boundary —
	# and the 7:00 opening is observed through the shutter's gate signal.
	shiro.position = Vector2(930.0, 470.0)
	shiro.velocity = Vector2.ZERO
	for i in range(8):
		await physics_frame
	_check(wait_west.in_range, "(f) standing at the bench puts the wait spot in range")
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(
		clock.minutes == 420.0 and clock.slot == 1,
		"(f) bench interact advances the clock to the 07:00 boundary"
	)
	_check(
		shutter.is_open == true and noren.visible and _gate_opens == ["Mon 07:00"],
		"(f) the waited-for 07:00 opening fires gate_opened once, timestamped Mon 07:00"
	)
	# Out of range: the same press does nothing.
	shiro.position = Vector2(0.0, 0.0)
	shiro.velocity = Vector2.ZERO
	for i in range(8):
		await physics_frame
	Input.action_press("interact")
	await physics_frame
	Input.action_release("interact")
	await physics_frame
	_check(clock.minutes == 420.0, "(f) the interact press out of range leaves the clock untouched")

	# (g) The shutter schedule: tween convergence and the daily cycle.
	for i in range(90):
		await physics_frame
	_check(shutter._open_amount >= 0.99, "(g) the open tween converges (rolled up out of sight)")
	# Still inside the open schedule: no duplicate opening.
	clock.set_time(0, 600.0)
	_check(_gate_opens.size() == 1, "(g) no duplicate gate_opened within the open schedule")
	# Night rolls it closed.
	clock.set_time(0, 1300.0)
	_check(
		shutter.is_open == false and not noren.visible and _gate_closes == 1,
		"(g) the 20:00 Night slot rolls the shutter closed"
	)
	for i in range(90):
		await physics_frame
	_check(
		shutter._open_amount <= 0.01, "(g) the close tween converges (storefront fully shuttered)"
	)
	# Tuesday: closed at dawn, re-opens at 07:00 — the daily cycle.
	clock.advance_to_next_slot()
	_check(
		clock.day == 1 and clock.minutes == 300.0 and not shutter.is_open,
		"(g) Tuesday dawn: still closed before 07:00"
	)
	clock.advance_to_next_slot()
	_check(
		shutter.is_open == true and _gate_opens.size() == 2,
		"(g) the shutter re-opens next morning (gate_opened fired again)"
	)

	# (h) The tint converges to the slot target within ±2% per channel.
	clock.set_time(0, 1300.0)
	for i in range(150):
		await process_frame
	_check(
		_color_within(tint_rect.color, Palette.TINT_NIGHT, 0.02),
		"(h) the tint converges to the night indigo within ±2%"
	)
	clock.set_time(0, 720.0)
	for i in range(150):
		await process_frame
	_check(
		_color_within(tint_rect.color, Palette.TINT_NOON, 0.02),
		"(h) the tint converges back to clear noon"
	)

	if _failures == 0:
		print("CLOCK PASS")
		quit(0)
	else:
		quit(1)


func _record_slot(s: int, d: int) -> void:
	_slot_events.append([s, d])


func _record_day(d: int) -> void:
	_day_events.append(d)


func _record_gate_open() -> void:
	_gate_opens.append(root.get_node("GameClock").hhmm)


func _record_gate_close() -> void:
	_gate_closes += 1


func _color_within(c: Color, target: Color, tol: float) -> bool:
	return (
		absf(c.r - target.r) <= tol
		and absf(c.g - target.g) <= tol
		and absf(c.b - target.b) <= tol
		and absf(c.a - target.a) <= tol
	)


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
