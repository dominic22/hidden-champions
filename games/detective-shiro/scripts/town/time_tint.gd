extends CanvasLayer
## The time-of-day wash: a full-viewport ColorRect above the whole world
## (camera-independent — a color grade, not a light), exponential-lerping
## toward the current slot's Palette tint target. Consumes the design's
## TINT_* constants only (map design §3/§8 — the contract lives there).
## Pausable with the tree; task 8's notebook sits on a layer above this.

const SLOT_TINTS: Array[Color] = [
	Palette.TINT_DAWN,
	Palette.TINT_MORNING,
	Palette.TINT_NOON,
	Palette.TINT_AFTERNOON,
	Palette.TINT_EVENING,
	Palette.TINT_NIGHT,
]

@export var lerp_speed := 4.0

@onready var _rect: ColorRect = $TintRect

var _target := Color.WHITE
var _current := Color.WHITE


func _ready() -> void:
	# Boot snaps to the current slot (Monday 6:30 = dawn peach) — no
	# fade-in from white; the day's evolution happens on slot changes.
	_target = SLOT_TINTS[GameClock.slot]
	_current = _target
	_rect.color = _current
	GameClock.slot_changed.connect(_on_slot_changed)


func _on_slot_changed(s: int, _day: int) -> void:
	_target = SLOT_TINTS[s]


func _process(delta: float) -> void:
	_current = _current.lerp(_target, 1.0 - exp(-lerp_speed * delta))
	_rect.color = _current
