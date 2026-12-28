extends Node
## Global game state. Autoloaded as GameState.

signal record_collected

var records := 0


func collect_record() -> void:
	records += 1
	record_collected.emit()
