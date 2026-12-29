extends Control
## The pages pill's sketchbook icon: the world page drawn as its calm HUD
## copy — a slow sway, the collect pop, a gold pickup-sparkle burst, and
## the pill's 32x4 sage progress line. The line lives here so RecordIcon
## stays RecordLabel's only child.

const PICKUP_SPARKLE := preload("res://scripts/pickup_sparkle.gd")
const SWAY_SPEED := 1.4
const ICON_CENTER := Vector2(11.0, 11.0)
const POP_OUT_TIME := 0.05
const POP_BACK_TIME := 0.18
const POP_APEX := 1.3
const FAST_FADE := 0.15
const LINE_POS := Vector2(30.0, 19.0)
const LINE_SIZE := Vector2(32.0, 4.0)
const LINE_MIN_FILL := 4.0
const LINE_TWEEN_TIME := 0.25

var reduced_motion := false

var _time := 0.0
var _pop := 1.0
var _progress := 0.0
var _show_line := false
var _pop_tween: Tween
var _line_tween: Tween


func _process(delta: float) -> void:
	# Idle loops freeze at phase 0 under reduced motion (design §5).
	if not reduced_motion:
		_time += delta
	queue_redraw()


func pop_collect() -> void:
	# The collect beat: page pop 1 -> 1.3 -> 1 plus the gold sparkle burst
	# (pickup_sparkle.gd's recipe, 0.45 s, self-freeing).
	if _pop_tween != null and _pop_tween.is_valid():
		_pop_tween.kill()
	if reduced_motion:
		# Pops collapse to a plain crossfade; radial sparks are motion.
		_pop_tween = create_tween()
		_pop_tween.tween_property(self, "modulate:a", 0.55, FAST_FADE * 0.5)
		_pop_tween.tween_property(self, "modulate:a", 1.0, FAST_FADE * 0.5)
		return
	_pop_tween = create_tween()
	(
		_pop_tween
		. tween_property(self, "_pop", POP_APEX, POP_OUT_TIME)
		. set_trans(Tween.TRANS_BACK)
		. set_ease(Tween.EASE_OUT)
	)
	(
		_pop_tween
		. tween_property(self, "_pop", 1.0, POP_BACK_TIME)
		. set_trans(Tween.TRANS_BACK)
		. set_ease(Tween.EASE_OUT)
	)
	var burst: Node2D = PICKUP_SPARKLE.new()
	add_child(burst)
	burst.position = ICON_CENTER


func set_progress(fraction: float) -> void:
	# The sage fill eases to the new width (0.25 s, cubic).
	_show_line = true
	if _line_tween != null and _line_tween.is_valid():
		_line_tween.kill()
	_line_tween = create_tween()
	(
		_line_tween
		. tween_property(self, "_progress", clampf(fraction, 0.0, 1.0), LINE_TWEEN_TIME)
		. set_trans(Tween.TRANS_CUBIC)
		. set_ease(Tween.EASE_OUT)
	)


func hide_progress() -> void:
	# Synthetic scenes with no counted records show no line (design §3.1).
	_show_line = false
	_progress = 0.0
	if _line_tween != null and _line_tween.is_valid():
		_line_tween.kill()
	queue_redraw()


func _draw() -> void:
	# The page pops around the icon centre; the progress line stays put.
	var sway := 0.0 if reduced_motion else sin(_time * SWAY_SPEED) * 0.16
	draw_set_transform(ICON_CENTER, sway, Vector2.ONE * _pop)
	_draw_page()
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	if _show_line:
		_draw_progress_line()


func _draw_page() -> void:
	# Same sheet as the world pickup, sized for the 22px HUD slot.
	var sheet := PackedVector2Array(
		[
			Vector2(-6.5, -8.5),
			Vector2(6.5, -8.5),
			Vector2(6.5, 4.6),
			Vector2(2.8, 8.5),
			Vector2(-6.5, 8.5),
		]
	)
	draw_colored_polygon(sheet, Palette.TUNIC_CREAM)
	var fold := PackedVector2Array([Vector2(6.5, 4.6), Vector2(2.8, 8.5), Vector2(6.5, 8.5)])
	draw_colored_polygon(fold, Color(0.86, 0.78, 0.62))
	draw_circle(Vector2(-0.3, 1.8), 2.1, Color(Palette.BERET_YELLOW, 0.9))
	draw_circle(Vector2(-0.3, 1.8), 0.7, Palette.BOOT_BROWN)
	draw_circle(Vector2(-2.4, 0.9), 1.2, Color(Palette.SAGE_GREEN, 0.85))


func _draw_progress_line() -> void:
	# 32x4 rounded-2 track under the text; the sage fill grows with the run
	# (pill-local (42, 27) is icon-local (30, 19) — the mockup's placement).
	_stadium(Rect2(LINE_POS, LINE_SIZE), Color(Palette.INK_DARK, 0.12))
	if _progress > 0.0:
		var fill_width := maxf(LINE_MIN_FILL, LINE_SIZE.x * _progress)
		_stadium(Rect2(LINE_POS, Vector2(fill_width, LINE_SIZE.y)), Palette.SAGE_GREEN)


func _stadium(rect: Rect2, color: Color) -> void:
	# A fully rounded bar: the body plus two end caps.
	var radius := rect.size.y * 0.5
	draw_rect(
		Rect2(rect.position + Vector2(radius, 0.0), rect.size - Vector2(radius * 2.0, 0.0)), color
	)
	draw_circle(rect.position + Vector2(radius, radius), radius, color)
	draw_circle(rect.position + Vector2(rect.size.x - radius, radius), radius, color)
