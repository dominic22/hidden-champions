extends CanvasLayer
## Minimal HUD: record counter, the hearts pill, and the active-wonder
## pill (round 3: the name only — wonders never expire, so there is no
## countdown), bound to GameState signals.

const FORMAT_STRING := "Records: %d"
const HEARTS_FORMAT := "Hearts: %d"

@onready var _label: Label = $RecordLabel
@onready var _wonder_label: Label = $WonderLabel
@onready var _hearts_label: Label = $HeartsLabel


func _ready() -> void:
	GameState.record_collected.connect(_update_count)
	_update_count()
	GameState.hearts_changed.connect(_update_hearts)
	_update_hearts()
	GameState.wonder_started.connect(_on_wonder_started)
	GameState.wonder_ended.connect(_on_wonder_ended)
	_wonder_label.visible = false


func _update_count() -> void:
	_label.text = FORMAT_STRING % GameState.records


func _update_hearts() -> void:
	_hearts_label.text = HEARTS_FORMAT % GameState.hearts


func _on_wonder_started(wonder: StringName) -> void:
	_wonder_label.text = String(wonder).capitalize()
	_wonder_label.visible = true


func _on_wonder_ended() -> void:
	_wonder_label.visible = false
