extends Node
## GameClock — the week clock autoload. Six day slots (Dawn 5:00, Morning
## 7:00, Noon 11:00, Afternoon 14:00, Evening 17:00, Night 20:00–5:00
## wrapping midnight), Monday 6:30 start (the story's wake-up).
##
## Calendar model: the day label turns over at DAWN, not midnight — the
## night belongs to the evening that started it, so Monday 01:30 reads
## "Mon 01:30" (Monday night). Sunday night wraps to a Monday loop.
## Pausable (default process mode): a tree pause (the notebook, task 8)
## freezes the tick with the world.
##
## Input is never read here; `advance_to_next_slot()` is the wait-spot verb
## and `set_time(day, minutes)` the test/start seam.

## Minutes-of-day each slot starts at (0 Dawn … 5 Night).
const SLOT_STARTS := [300.0, 420.0, 660.0, 840.0, 1020.0, 1200.0]
const SLOT_DAWN := 0
const SLOT_MORNING := 1
const SLOT_NIGHT := 5
const MINUTES_PER_DAY := 1440.0
const DAY_NAMES := ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]

signal slot_changed(slot: int, day: int)
signal day_changed(day: int)

## 0 = Monday … 6 = Sunday.
var day := 0
## 0–1440 within the current day label.
var minutes := 390.0
## The plan-gate pace: ≈2.4 game minutes per real second — a 10-minute Monday.
@export var game_minutes_per_real_second := 2.4

var _last_slot := SLOT_DAWN


func _ready() -> void:
	day = 0
	minutes = 390.0
	_last_slot = slot


## The current slot (0–5) — derived, read-only.
var slot: int:
	get:
		return slot_for_minutes(minutes)

## "Mon 06:47" — the notebook's clue-timestamp format.
var hhmm: String:
	get:
		return "%s %02d:%02d" % [DAY_NAMES[day], int(minutes / 60.0), int(minutes) % 60]


func slot_for_minutes(m: float) -> int:
	if m >= SLOT_STARTS[SLOT_NIGHT] or m < SLOT_STARTS[SLOT_DAWN]:
		return SLOT_NIGHT
	for s in range(SLOT_DAWN, SLOT_NIGHT):
		if m < SLOT_STARTS[s + 1]:
			return s
	return SLOT_NIGHT


## The wait-spot verb: skip to the next slot boundary. From Night that is
## next day's dawn — the day label turns over (Sunday night → Monday).
func advance_to_next_slot() -> void:
	if slot == SLOT_NIGHT:
		day = (day + 1) % 7
		minutes = SLOT_STARTS[SLOT_DAWN]
		day_changed.emit(day)
		_last_slot = SLOT_DAWN
		slot_changed.emit(SLOT_DAWN, day)
		return
	var next := slot + 1
	minutes = SLOT_STARTS[next]
	_last_slot = next
	slot_changed.emit(next, day)


## Test/start seam: set the clock explicitly. Emits the same signals a tick
## would, so tint and shop schedules sync honestly.
func set_time(new_day: int, new_minutes: float) -> void:
	var old_day := day
	day = new_day
	minutes = new_minutes
	if day != old_day:
		day_changed.emit(day)
	var s := slot
	if s != _last_slot:
		_last_slot = s
		slot_changed.emit(s, day)


func _process(delta: float) -> void:
	_tick(game_minutes_per_real_second * delta)


func _tick(game_minutes: float) -> void:
	var prev := minutes
	minutes += game_minutes
	# Stall-proof wrap: one huge delta (a suspended process) must still
	# land inside the day.
	while minutes >= MINUTES_PER_DAY:
		minutes -= MINUTES_PER_DAY
	# The dawn crossing (not midnight) is the calendar day boundary.
	if prev < SLOT_STARTS[SLOT_DAWN] and minutes >= SLOT_STARTS[SLOT_DAWN]:
		day = (day + 1) % 7
		day_changed.emit(day)
	var s := slot
	if s != _last_slot:
		_last_slot = s
		slot_changed.emit(s, day)
