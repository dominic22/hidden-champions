extends CanvasLayer
## Level-completion overlay (docs/level-01-design.md, Completion criteria):
## shown when the Wonder Gate completes the run — the final run time, the
## records found, and the restart prompt. The restart action itself is E5's
## restart item; this overlay only reports.

const TIME_FORMAT := "Time: %.1fs"
const RECORDS_FORMAT := "Records: %d/%d"

@onready var _time_label: Label = $Center/VBox/TimeLabel
@onready var _records_label: Label = $Center/VBox/RecordsLabel


func _ready() -> void:
	visible = false
	GameState.level_completed.connect(_on_level_completed)


func _on_level_completed() -> void:
	_time_label.text = TIME_FORMAT % GameState.run_time
	# maxi keeps the label honest in synthetic scenes with no level to
	# count from (records_total 0) — the level itself always re-counts 9.
	var total: int = maxi(GameState.records_total, GameState.records)
	_records_label.text = RECORDS_FORMAT % [GameState.records, total]
	visible = true
	Audio.play_flourish()
