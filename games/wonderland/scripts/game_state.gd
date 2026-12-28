extends Node
## Global game state. Autoloaded as GameState.

signal record_collected
signal wonder_started(wonder: StringName)
signal wonder_ended
signal level_completed
signal hearts_changed
signal player_died

const MAX_HEARTS := 3

var records := 0
# Total records placed in the level; scripts/level.gd counts them from the
# scene's Record* children at _ready — the scene is the single source.
var records_total := 0
var active_wonder: StringName = &""
var wonder_remaining := 0.0
var hearts := MAX_HEARTS
var is_completed := false
var run_time := 0.0


func collect_record() -> void:
	records += 1
	record_collected.emit()


func complete_level() -> void:
	if is_completed:
		return
	is_completed = true
	level_completed.emit()


func lose_heart() -> void:
	# One heart of damage, floored at zero; the last lost heart is death.
	# Emits hearts_changed for every loss (the HUD pill follows it) and
	# player_died exactly once per life.
	hearts = maxi(hearts - 1, 0)
	hearts_changed.emit()
	if hearts == 0:
		player_died.emit()


func restore_hearts() -> void:
	# Refill to full — lantern touches and the death/revive flow.
	if hearts == MAX_HEARTS:
		return
	hearts = MAX_HEARTS
	hearts_changed.emit()


func start_wonder(wonder: StringName, duration: float) -> void:
	active_wonder = wonder
	wonder_remaining = duration
	wonder_started.emit(wonder)


func end_wonder() -> void:
	if active_wonder == &"":
		return
	active_wonder = &""
	wonder_remaining = 0.0
	wonder_ended.emit()


func reset_run() -> void:
	# Restart (E5): back to a clean run before the scene reloads. Hearts
	# restore here too — a restart never inherits a dead run's empty bar.
	records = 0
	is_completed = false
	run_time = 0.0
	restore_hearts()
	if active_wonder != &"":
		end_wonder()


func _process(delta: float) -> void:
	if not is_completed:
		run_time += delta
	if active_wonder == &"":
		return
	wonder_remaining -= delta
	if wonder_remaining <= 0.0:
		end_wonder()
