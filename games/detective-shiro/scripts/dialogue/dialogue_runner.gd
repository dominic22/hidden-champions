extends Node
## DialogueRunner — the conversation state, autoloaded as DialogueRunner.
## start(lines) begins a conversation of {speaker, text} records; advance()
## steps exactly one line; finished fires when the last line steps away.
## The player zeroes movement while active (the world stays alive behind
## the box) and the interact verb becomes "next line" — world
## interactables are locked out for the conversation's duration.

signal line_changed(index: int)
signal finished

## True while a conversation is live.
var is_active := false

var _lines: Array = []
var _index := 0


func start(lines: Array) -> void:
	if lines.is_empty():
		return
	_lines = lines
	_index = 0
	is_active = true
	line_changed.emit(0)


func advance() -> void:
	if not is_active:
		return
	_index += 1
	if _index >= _lines.size():
		is_active = false
		_lines = []
		_index = 0
		finished.emit()
	else:
		line_changed.emit(_index)


## The current line's {speaker, text} record (empty when inactive).
func current_line() -> Dictionary:
	if not is_active:
		return {}
	return _lines[_index]
