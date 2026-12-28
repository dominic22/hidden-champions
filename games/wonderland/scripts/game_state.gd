extends Node
## Global game state. Autoloaded as GameState.

signal record_collected
signal wonder_started(wonder: StringName)
signal wonder_ended
signal level_completed

var records := 0
# Total records placed in the level; scripts/level.gd counts them from the
# scene's Record* children at _ready — the scene is the single source.
var records_total := 0
var active_wonder: StringName = &""
var wonder_remaining := 0.0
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
	# Restart (E5): back to a clean run before the scene reloads.
	records = 0
	is_completed = false
	run_time = 0.0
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
