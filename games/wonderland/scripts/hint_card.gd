extends Control
## The spawn controls card (design §3.4): two keycap rows — [A][D] Move,
## [Space] Jump — in a soft cream capsule. It fades in after the world
## lands, then sinks away once the player commits to moving. Teach once,
## then leave; it returns only on a fresh scene. The crouch row joins this
## card in the same keycap format when the action exists.

const ENTER_DELAY := 0.3
const ENTER_TIME := 0.4
const ENTER_RISE := 8.0
const MOVE_ARM_TIME := 0.25
const GRACE_TIME := 0.8
const EXIT_TIME := 0.5
const EXIT_SINK := 6.0
const FAST_FADE := 0.15
const KEYCAP_SIZE := 22.0
const SPACE_KEY_WIDTH := 52.0
const ROW_1_Y := 14.0
const ROW_2_Y := 46.0
const LETTER_SIZE := 12
const LABEL_SIZE := 15

var reduced_motion := false

var _started := false
var _armed := false
var _move_time := 0.0
var _base_y := 0.0
var _tween: Tween
var _card_style: StyleBoxFlat
var _keycap_style: StyleBoxFlat
var _shadow_style: StyleBoxFlat


func _ready() -> void:
	_base_y = position.y
	_build_styles()


func _process(delta: float) -> void:
	# The entrance starts on the first process tick so hud.gd has already
	# pushed REDUCED_MOTION (children ready before their parents).
	if not _started:
		_started = true
		_begin_entrance()
		return
	if _armed:
		return
	# Cumulative sustained move input arms the dismissal.
	if Input.is_action_pressed("move_left") or Input.is_action_pressed("move_right"):
		_move_time += delta
		if _move_time >= MOVE_ARM_TIME:
			_begin_dismiss()


func _build_styles() -> void:
	# The card is the completion panel's little sibling; the keycaps are
	# soft plastic with a 2 px offset shadow rect beneath.
	_card_style = StyleBoxFlat.new()
	_card_style.bg_color = Color(Palette.TUNIC_CREAM, 0.92)
	_card_style.set_corner_radius_all(16)
	_card_style.set_border_width_all(1)
	_card_style.border_color = Color(Palette.INK_DARK, 0.10)
	_card_style.shadow_color = Color(Palette.INK_DARK, 0.25)
	_card_style.shadow_size = 8
	_keycap_style = StyleBoxFlat.new()
	_keycap_style.bg_color = Color(Palette.TUNIC_CREAM, 0.95)
	_keycap_style.set_corner_radius_all(6)
	_keycap_style.set_border_width_all(1)
	_keycap_style.border_color = Color(Palette.INK_DARK, 0.15)
	_shadow_style = StyleBoxFlat.new()
	_shadow_style.bg_color = Color(Palette.INK_DARK, 0.12)
	_shadow_style.set_corner_radius_all(6)


func _draw() -> void:
	draw_style_box(_card_style, Rect2(Vector2.ZERO, size))
	_draw_keycap(Vector2(16.0, ROW_1_Y), KEYCAP_SIZE, "A")
	_draw_keycap(Vector2(44.0, ROW_1_Y), KEYCAP_SIZE, "D")
	_draw_row_label("Move", Vector2(76.0, ROW_1_Y))
	_draw_keycap(Vector2(16.0, ROW_2_Y), SPACE_KEY_WIDTH, "Space")
	_draw_row_label("Jump", Vector2(78.0, ROW_2_Y))


func _draw_keycap(top_left: Vector2, width: float, letter: String) -> void:
	draw_style_box(_shadow_style, Rect2(top_left + Vector2(0.0, 2.0), Vector2(width, KEYCAP_SIZE)))
	draw_style_box(_keycap_style, Rect2(top_left, Vector2(width, KEYCAP_SIZE)))
	var font := ThemeDB.fallback_font
	var baseline := (
		top_left.y
		+ KEYCAP_SIZE * 0.5
		+ (font.get_ascent(LETTER_SIZE) - font.get_descent(LETTER_SIZE)) * 0.5
	)
	draw_string(
		font,
		Vector2(top_left.x, baseline),
		letter,
		HORIZONTAL_ALIGNMENT_CENTER,
		width,
		LETTER_SIZE,
		Palette.INK_DARK,
	)


func _draw_row_label(label: String, row_pos: Vector2) -> void:
	var font := ThemeDB.fallback_font
	var baseline := (
		row_pos.y
		+ KEYCAP_SIZE * 0.5
		+ (font.get_ascent(LABEL_SIZE) - font.get_descent(LABEL_SIZE)) * 0.5
	)
	draw_string(
		font,
		Vector2(row_pos.x, baseline),
		label,
		HORIZONTAL_ALIGNMENT_LEFT,
		-1.0,
		LABEL_SIZE,
		Color(Palette.INK_DARK, 0.8),
	)


func _begin_entrance() -> void:
	# Fade in and rise 8 px over 0.4 s, starting 0.3 s after scene load —
	# the world lands first.
	if _tween != null and _tween.is_valid():
		_tween.kill()
	modulate.a = 0.0
	_tween = create_tween()
	if reduced_motion:
		_tween.tween_property(self, "modulate:a", 1.0, FAST_FADE).set_delay(ENTER_DELAY)
		return
	position.y = _base_y + ENTER_RISE
	_tween.tween_property(self, "modulate:a", 1.0, ENTER_TIME).set_delay(ENTER_DELAY)
	_tween.parallel().tween_property(self, "position:y", _base_y, ENTER_TIME).set_delay(ENTER_DELAY)


func _begin_dismiss() -> void:
	# 0.25 s of move input, 0.8 s of grace, then sink 6 px and fade —
	# the corner returns to the world.
	_armed = true
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = create_tween()
	if reduced_motion:
		_tween.tween_property(self, "modulate:a", 0.0, FAST_FADE).set_delay(GRACE_TIME)
		_tween.tween_callback(_hide)
		return
	_tween.tween_property(self, "modulate:a", 0.0, EXIT_TIME).set_delay(GRACE_TIME)
	_tween.parallel().tween_property(self, "position:y", _base_y + EXIT_SINK, EXIT_TIME).set_delay(
		GRACE_TIME
	)
	_tween.tween_callback(_hide)


func _hide() -> void:
	visible = false
