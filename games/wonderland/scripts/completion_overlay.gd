extends CanvasLayer
## Level-completion overlay (docs/level-01-design.md, Completion criteria):
## shown when the Wonder Gate completes the run — the final run time, the
## records found, and the restart prompt, now in the HUD pass's cream-card
## family (design §3.5): a rounded panel with a golden bloom flourishing
## above the title, the labels staggering in behind their untouched
## `Center/VBox` paths. The restart action itself is E5's restart item;
## this overlay only reports.

const TIME_FORMAT := "Time: %.1fs"
const RECORDS_FORMAT := "Records: %d/%d"
## Mirrors hud.gd's REDUCED_MOTION — the pass keeps one visual-motion
## switch; scripts cannot share a const without an autoload (out of
## scope), so the twin sits beside its only other consumer.
const REDUCED_MOTION := false

const BACKDROP_FADE := 0.3
const CARD_TIME := 0.35
const CARD_FROM_SCALE := 0.92
const LABEL_FADE := 0.2
const LABEL_STAGGER := 0.06

@onready var _backdrop: ColorRect = $Backdrop
@onready var _card: Panel = $CardPanel
@onready var _flourish: Control = $CardPanel/Flourish
@onready var _title_label: Label = $Center/VBox/TitleLabel
@onready var _time_label: Label = $Center/VBox/TimeLabel
@onready var _records_label: Label = $Center/VBox/RecordsLabel
@onready var _prompt_label: Label = $Center/VBox/PromptLabel

var _entrance_tween: Tween


func _ready() -> void:
	visible = false
	_flourish.reduced_motion = REDUCED_MOTION
	GameState.level_completed.connect(_on_level_completed)


func _on_level_completed() -> void:
	_time_label.text = TIME_FORMAT % GameState.run_time
	# maxi keeps the label honest in synthetic scenes with no level to
	# count from (records_total 0) — the level itself always re-counts 9.
	var total: int = maxi(GameState.records_total, GameState.records)
	_records_label.text = RECORDS_FORMAT % [GameState.records, total]
	_play_entrance()
	visible = true
	Audio.play_flourish()


func _play_entrance() -> void:
	# The arrival: the backdrop rises to its 0.55 ink, the card scales up
	# from 0.92 while fading in (cubic, out), and the labels stagger-fade
	# 60 ms apart — under reduced motion, plain crossfades.
	if _entrance_tween != null and _entrance_tween.is_valid():
		_entrance_tween.kill()
	_backdrop.modulate.a = 0.0
	_card.modulate.a = 0.0
	var labels: Array = [_title_label, _time_label, _records_label, _prompt_label]
	for label in labels:
		label.modulate.a = 0.0
	_entrance_tween = create_tween()
	_entrance_tween.tween_property(_backdrop, "modulate:a", 1.0, BACKDROP_FADE)
	(
		_entrance_tween
		. parallel()
		. tween_property(_card, "modulate:a", 1.0, CARD_TIME)
		. set_trans(Tween.TRANS_CUBIC)
		. set_ease(Tween.EASE_OUT)
	)
	if not REDUCED_MOTION:
		_card.scale = Vector2.ONE * CARD_FROM_SCALE
		(
			_entrance_tween
			. parallel()
			. tween_property(_card, "scale", Vector2.ONE, CARD_TIME)
			. set_trans(Tween.TRANS_CUBIC)
			. set_ease(Tween.EASE_OUT)
		)
	for i in range(labels.size()):
		var label: CanvasItem = labels[i]
		_entrance_tween.parallel().tween_property(label, "modulate:a", 1.0, LABEL_FADE).set_delay(
			LABEL_STAGGER * i
		)
