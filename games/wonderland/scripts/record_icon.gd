extends Control
## The records pill's vinyl icon (design: .opencode/design/hud, §3.1): the
## world record drawn as its calm HUD copy — a 0.8 rad/s spin (the world
## spins at 1.5), the collect pop in the _punch_squash rhythm, a gold
## pickup-sparkle burst, and the pill's 32x4 sage progress line. The line
## lives here so RecordIcon stays RecordLabel's only child (§8). The disc
## recipe is vinyl_record.gd's language at the mockup's proportions.

const PICKUP_SPARKLE := preload("res://scripts/pickup_sparkle.gd")
const DISC_BODY := Color(0.15, 0.13, 0.11, 1.0)
const SPIN_SPEED := 0.8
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
	# The collect beat: disc pop 1 -> 1.3 -> 1 plus the gold sparkle burst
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
	# The disc pops around the icon centre; the progress line stays put.
	draw_set_transform(ICON_CENTER, 0.0, Vector2.ONE * _pop)
	_draw_disc()
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	if _show_line:
		_draw_progress_line()


func _draw_disc() -> void:
	# Warm-black disc, cream groove rings, gold label with a cream ring, an
	# ink spindle, a spin mark riding the disc, and the world-fixed top-left
	# shine — vinyl_record.gd's recipe at the mockup's proportions.
	draw_circle(Vector2.ZERO, 9.5, DISC_BODY)
	for radius in [4.6, 5.7, 6.7, 7.6, 8.5]:
		draw_arc(Vector2.ZERO, radius, 0.0, TAU, 28, Color(Palette.TUNIC_CREAM, 0.13), 0.9)
	draw_circle(Vector2.ZERO, 3.4, Palette.BERET_YELLOW)
	draw_arc(Vector2.ZERO, 3.4, 0.0, TAU, 20, Palette.TUNIC_CREAM, 0.9)
	draw_circle(Vector2.ZERO, 0.85, Palette.INK_DARK)
	var spin := _time * SPIN_SPEED
	var mark := Vector2(cos(spin), sin(spin)) * 2.1
	draw_circle(mark, 0.55, Palette.BERET_YELLOW.lerp(Palette.INK_DARK, 0.25))
	var shine_angle := PI * 1.25
	draw_arc(
		Vector2.ZERO, 7.6, shine_angle - 0.5, shine_angle + 0.5, 6, Color(1.0, 1.0, 0.95, 0.5), 1.7
	)
	draw_circle(
		Vector2(cos(shine_angle), sin(shine_angle)) * 7.6, 0.85, Color(1.0, 1.0, 0.95, 0.35)
	)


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
