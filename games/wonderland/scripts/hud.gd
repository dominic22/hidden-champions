extends CanvasLayer
## Minimal HUD: record counter and the active-wonder countdown,
## bound to GameState signals.

const FORMAT_STRING := "Records: %d"

@onready var _label: Label = $RecordLabel
@onready var _wonder_label: Label = $WonderLabel


func _ready() -> void:
	GameState.record_collected.connect(_update_count)
	_update_count()
	GameState.wonder_started.connect(_on_wonder_started)
	GameState.wonder_ended.connect(_on_wonder_ended)
	_wonder_label.visible = false


func _process(_delta: float) -> void:
	if _wonder_label.visible:
		_wonder_label.text = (
			"%s — %.1fs"
			% [String(GameState.active_wonder).capitalize(), GameState.wonder_remaining]
		)


func _update_count() -> void:
	_label.text = FORMAT_STRING % GameState.records


func _on_wonder_started(_wonder: StringName) -> void:
	_wonder_label.visible = true


func _on_wonder_ended() -> void:
	_wonder_label.visible = false
