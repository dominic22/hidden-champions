extends Node
## GameState — the notebook's data model, autoloaded as GameState.
## Everything the notebook UI renders comes from here (task 8 renders;
## this is data + flow). Clue timestamps read GameClock.hhmm at note
## time — this autoload registers AFTER GameClock.
##
## Idempotency is the contract: opening, noting, and solving are safe to
## re-trigger; duplicate clues and fragments are impossible.

signal case_opened(id: StringName)
signal clue_noted(id: StringName, text: String)
signal case_solved(id: StringName)
signal fragment_gained(total: int)

enum CaseState { ACTIVE, SOLVED }


class ClueRecord:
	var text: String
	var timestamp: String

	func _init(note: String, stamp: String) -> void:
		text = note
		timestamp = stamp


class CaseRecord:
	var id: StringName
	var title: String
	var state: CaseState = CaseState.ACTIVE
	var clues: Array[ClueRecord] = []

	func _init(case_id: StringName, case_title: String) -> void:
		id = case_id
		title = case_title


var star_fragments := 0
## The notebook UI's open flag lives with the data (task 8 toggles it).
var notebook_open := false

var _cases: Dictionary = {}


func open_case(id: StringName, title: String) -> void:
	if _cases.has(id):
		return
	_cases[id] = CaseRecord.new(id, title)
	case_opened.emit(id)


## Notes a clue, stamped with the current hhmm. Re-noting the same text in
## the same case is a no-op (returns the existing record).
func note_clue(id: StringName, text: String) -> ClueRecord:
	var record: CaseRecord = _cases.get(id)
	if record == null:
		return null
	for clue: ClueRecord in record.clues:
		if clue.text == text:
			return clue
	var clue := ClueRecord.new(text, GameClock.hhmm)
	record.clues.append(clue)
	clue_noted.emit(id, text)
	return clue


## Solving grants exactly one Star Fragment, once.
func solve_case(id: StringName) -> void:
	var record: CaseRecord = _cases.get(id)
	if record == null or record.state == CaseState.SOLVED:
		return
	record.state = CaseState.SOLVED
	star_fragments += 1
	case_solved.emit(id)
	fragment_gained.emit(star_fragments)


func get_case(id: StringName) -> CaseRecord:
	return _cases.get(id)


func has_case(id: StringName) -> bool:
	return _cases.has(id)


## The notebook and its map page read the live records through this (the
## render contract: no cached copies) — treat the dictionary as read-only.
func cases() -> Dictionary:
	return _cases
