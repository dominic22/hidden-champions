extends Control
## The hearts pill (design §3.2): three drawn hearts in a soft capsule.
## Damage is a calm crossfade red -> outline with one ring pulse — the HUD
## never mirrors the player's i-frame flicker; refills are staggered happy
## pops; death is a single gentle wilt. The hidden HeartsLabel remains the
## test-visible state mirror.

const HEART_X := [24.0, 52.0, 80.0]
const HEART_Y := 19.0
const LOBE_OFFSET := Vector2(3.5, -2.5)
const LOBE_RADIUS := 4.5
const SPECULAR := Vector2(-3.0, -3.0)
const SPECULAR_RADIUS := 1.8
# A packed-array constructor is not a constant expression — built once here.
var _triangle := PackedVector2Array([Vector2(-6.8, -2.5), Vector2(6.8, -2.5), Vector2(0.0, 7.4)])
const EMPTY_OUTLINE_ALPHA := 0.28
const EMPTY_OUTLINE_WIDTH := 1.5
const DAMAGE_TIME := 0.25
const DAMAGE_POP_OUT := 0.1
const DAMAGE_POP_BACK := 0.15
const DAMAGE_POP_SCALE := 1.25
const RING_TIME := 0.3
const RING_START := 9.0
const RING_END := 14.0
const RING_ALPHA := 0.5
const REFILL_POP_TIME := 0.2
const REFILL_STAGGER := 0.06
const REFILL_SCALE := 0.85
const WILT_TIME := 0.3
const FAST_FADE := 0.15

@export var pill_style: StyleBoxFlat

var reduced_motion := false

var _filled := 3
var _fill := [1.0, 1.0, 1.0]
var _pop_scale := [1.0, 1.0, 1.0]
var _ring := [0.0, 0.0, 0.0]
var _heart_tween: Array = [null, null, null]
var _ring_tween: Array = [null, null, null]
var _row_tween: Tween
var _outline := PackedVector2Array()


func _ready() -> void:
	_filled = clampi(GameState.hearts, 0, 3)
	for i in range(3):
		_fill[i] = 1.0 if i < _filled else 0.0
	_outline = _build_outline()


func _process(_delta: float) -> void:
	queue_redraw()


func on_hearts_changed(count: int) -> void:
	# The row follows the same hearts_changed beat the label mirror does.
	count = clampi(count, 0, 3)
	if count == _filled:
		return
	if count < _filled:
		_on_damage(count)
	else:
		_on_refill(count)
	_filled = count


func _on_damage(count: int) -> void:
	# The heart at the new count (0-based) just emptied: crossfade it to its
	# outline with a pop and a single ring pulse. At zero, one gentle wilt.
	var idx := count
	_kill(_heart_tween[idx])
	_kill(_ring_tween[idx])
	if reduced_motion:
		_heart_tween[idx] = create_tween()
		_heart_tween[idx].tween_method(_set_fill.bind(idx), 1.0, 0.0, FAST_FADE)
		if count == 0:
			_play_wilt()
		return
	_heart_tween[idx] = create_tween()
	_heart_tween[idx].tween_method(_set_fill.bind(idx), 1.0, 0.0, DAMAGE_TIME)
	(
		_heart_tween[idx]
		. parallel()
		. tween_method(_set_pop_scale.bind(idx), 1.0, DAMAGE_POP_SCALE, DAMAGE_POP_OUT)
		. set_trans(Tween.TRANS_BACK)
		. set_ease(Tween.EASE_OUT)
	)
	(
		_heart_tween[idx]
		. tween_method(_set_pop_scale.bind(idx), DAMAGE_POP_SCALE, 1.0, DAMAGE_POP_BACK)
		. set_trans(Tween.TRANS_BACK)
		. set_ease(Tween.EASE_OUT)
	)
	_ring_tween[idx] = create_tween()
	_ring_tween[idx].tween_method(_set_ring.bind(idx), 0.0, 1.0, RING_TIME)
	if count == 0:
		_play_wilt()


func _on_refill(count: int) -> void:
	# Hearts restored: staggered 0.85 -> 1.0 pops, 60 ms apart.
	_kill(_row_tween)
	scale = Vector2.ONE
	for idx in range(_filled, count):
		_kill(_heart_tween[idx])
		_kill(_ring_tween[idx])
		_ring[idx] = 0.0
		_fill[idx] = 0.0
		_pop_scale[idx] = REFILL_SCALE
		var stagger := REFILL_STAGGER * (idx - _filled)
		_heart_tween[idx] = create_tween()
		if reduced_motion:
			_heart_tween[idx].tween_method(_set_fill.bind(idx), 0.0, 1.0, FAST_FADE).set_delay(
				stagger
			)
		else:
			_heart_tween[idx].tween_method(_set_fill.bind(idx), 0.0, 1.0, FAST_FADE).set_delay(
				stagger
			)
			(
				_heart_tween[idx]
				. parallel()
				. tween_method(_set_pop_scale.bind(idx), REFILL_SCALE, 1.0, REFILL_POP_TIME)
				. set_trans(Tween.TRANS_BACK)
				. set_ease(Tween.EASE_OUT)
				. set_delay(stagger)
			)


func _play_wilt() -> void:
	# Dying is already cinematic — the row only sighs: a quick dip to 0.9
	# and back to 1.0 within 0.3 s.
	_kill(_row_tween)
	if reduced_motion:
		return
	_row_tween = create_tween()
	(
		_row_tween
		. tween_property(self, "scale:y", 0.9, WILT_TIME * 0.15)
		. set_trans(Tween.TRANS_BACK)
		. set_ease(Tween.EASE_OUT)
	)
	(
		_row_tween
		. tween_property(self, "scale:y", 1.0, WILT_TIME * 0.85)
		. set_trans(Tween.TRANS_BACK)
		. set_ease(Tween.EASE_OUT)
	)


func _draw() -> void:
	# The shared pill capsule, then three hearts, then any ring pulses.
	draw_style_box(pill_style, Rect2(Vector2.ZERO, size))
	for i in range(3):
		var center := Vector2(HEART_X[i], HEART_Y)
		draw_set_transform(center, 0.0, Vector2.ONE * _pop_scale[i])
		_draw_heart(i)
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		if _ring[i] > 0.0 and _ring[i] < 1.0:
			var radius: float = RING_START + (RING_END - RING_START) * _ring[i]
			draw_arc(
				center,
				radius,
				0.0,
				TAU,
				28,
				Color(Palette.EMBER_RED, RING_ALPHA * (1.0 - _ring[i])),
				1.0
			)


func _draw_heart(i: int) -> void:
	# Filled: two lobes plus the bottom triangle and a dew specular; the
	# crossfade blends body alpha down while the outline slot fades in.
	var fill: float = _fill[i]
	if fill > 0.0:
		var body := Color(Palette.EMBER_RED, fill)
		draw_circle(-LOBE_OFFSET, LOBE_RADIUS, body)
		draw_circle(LOBE_OFFSET, LOBE_RADIUS, body)
		draw_colored_polygon(_triangle, body)
		draw_circle(SPECULAR, SPECULAR_RADIUS, Color(Palette.BLUSH_PINK, fill))
	if fill < 1.0:
		draw_polyline(
			_outline,
			Color(Palette.INK_DARK, EMPTY_OUTLINE_ALPHA * (1.0 - fill)),
			EMPTY_OUTLINE_WIDTH
		)


func _build_outline() -> PackedVector2Array:
	# The empty slot: the union outline of the two lobes and the triangle,
	# traced once at ready (deterministic — pure geometry, no randomness).
	var pts := PackedVector2Array()
	pts.append(Vector2(0.0, 7.4))
	pts.append(Vector2(-3.77, 1.9))
	var lobe_a := Vector2(-LOBE_OFFSET.x, LOBE_OFFSET.y)
	for i in range(6):
		var angle := deg_to_rad(180.0 + 141.2 * i / 5.0)
		pts.append(lobe_a + Vector2(cos(angle), sin(angle)) * LOBE_RADIUS)
	for i in range(1, 7):
		var angle := deg_to_rad(218.8 + 227.7 * i / 6.0)
		pts.append(LOBE_OFFSET + Vector2(cos(angle), sin(angle)) * LOBE_RADIUS)
	pts.append(Vector2(0.0, 7.4))
	return pts


func _set_fill(idx: int, value: float) -> void:
	_fill[idx] = value


func _set_pop_scale(idx: int, value: float) -> void:
	_pop_scale[idx] = value


func _set_ring(idx: int, value: float) -> void:
	_ring[idx] = value


func _kill(tween: Tween) -> void:
	# Kill-and-restart hygiene (the _punch_squash pattern).
	if tween != null and tween.is_valid():
		tween.kill()
