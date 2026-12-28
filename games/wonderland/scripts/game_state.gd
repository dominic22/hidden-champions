extends Node
## Global game state. Autoloaded as GameState.

signal record_collected
signal wonder_started(wonder: StringName)
signal wonder_ended

var records := 0
var active_wonder: StringName = &""
var wonder_remaining := 0.0


func collect_record() -> void:
	records += 1
	record_collected.emit()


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


func _process(delta: float) -> void:
	if active_wonder == &"":
		return
	wonder_remaining -= delta
	if wonder_remaining <= 0.0:
		active_wonder = &""
		wonder_remaining = 0.0
		wonder_ended.emit()
