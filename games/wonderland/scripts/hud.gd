extends CanvasLayer
## Minimal HUD: record counter, bound to GameState signals.

const FORMAT_STRING := "Records: %d"

@onready var _label: Label = $RecordLabel


func _ready() -> void:
	GameState.record_collected.connect(_update_count)
	_update_count()


func _update_count() -> void:
	_label.text = FORMAT_STRING % GameState.records
