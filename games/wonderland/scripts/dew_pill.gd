extends Control
## The dew pill (round 6): the run's dew tally as a small capsule in the
## status cluster under the hearts row — pure flourish, never a gate.
## Self-syncing by design, so hud.gd is never edited: the pill reads the
## live GameState.dew_drops every frame (reset_run() clears the tally
## with no signal of its own) and subscribes to dew_collected for the
## collect pop; the completion fade sweeps it up with every other HUD
## child automatically. All motion is presentation — kill-and-restart
## tweens only, no timers, no randomness.

const REDUCED_MOTION := false
const FONT_SIZE := 14
# The bead icon's spot and the tally's text anchor (the capsule's own
# left margin, then the drawn column) — hint_card's baseline math.
const DROP_CENTER := Vector2(19.0, 19.0)
const TEXT_X := 32.0
const POP_APEX := 1.18
const POP_TIME := 0.3

@export var pill_style: StyleBoxFlat

# The tally mirror — the test-visible read (the drawn count's own var).
var count := 0
var _pop := 1.0
var _tween: Tween
# The bead's teardrop tail — built once (a packed array is not a
# constant expression).
var _tail := PackedVector2Array([Vector2(-1.4, -2.6), Vector2(1.4, -2.6), Vector2(0.0, -6.0)])


func _ready() -> void:
	count = GameState.dew_drops
	GameState.dew_collected.connect(_on_dew_collected)


func _process(_delta: float) -> void:
	# The tally is the single source of truth — the pill follows the live
	# value every frame, so a collect and a reset_run() both land honest.
	count = GameState.dew_drops
	queue_redraw()


func _on_dew_collected() -> void:
	# The collect beat: the bead pops and springs back (the record
	# icon's kill-and-restart pattern).
	if REDUCED_MOTION:
		return
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = create_tween()
	_tween.tween_method(_set_pop, POP_APEX, 1.0, POP_TIME).set_trans(Tween.TRANS_BACK).set_ease(
		Tween.EASE_OUT
	)


func _set_pop(value: float) -> void:
	_pop = value


func _draw() -> void:
	# The shared pill capsule, then the dew bead, then the tally.
	draw_style_box(pill_style, Rect2(Vector2.ZERO, size))
	draw_set_transform(DROP_CENTER, 0.0, Vector2.ONE * _pop)
	draw_circle(Vector2.ZERO, 4.2, Palette.EMERALD_BRIGHT)
	draw_colored_polygon(_tail, Palette.EMERALD_BRIGHT)
	draw_circle(Vector2(-1.2, -1.2), 1.4, Palette.EMERALD_BRIGHT.lerp(Color.WHITE, 0.55))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	var font := ThemeDB.fallback_font
	var baseline := size.y * 0.5 + (font.get_ascent(FONT_SIZE) - font.get_descent(FONT_SIZE)) * 0.5
	draw_string(
		font,
		Vector2(TEXT_X, baseline),
		str(count),
		HORIZONTAL_ALIGNMENT_LEFT,
		-1.0,
		FONT_SIZE,
		Palette.INK_DARK,
	)
