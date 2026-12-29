extends Node2D
## The bakery's wooden roll-up shutter, code-drawn over the storefront in
## the Bakery prop's local space (child of the Bakery node, so it renders
## with the building under Y-sort). Shop schedule: open across Morning
## through Evening (the 7:00 slot boundary opens it — no day check, so it
## re-opens every morning), closed at Dawn and Night. `gate_opened` fires
## at the boundary instant, not after the tween, so clue timestamps read
## "Mon 07:00". The tween rides the node's process mode — a tree pause
## (notebook) freezes it mid-roll and it resumes cleanly.
##
## The hanging bread noren appears with the open shop.

signal gate_opened
signal gate_closed

@export var noren_path: NodePath
@export var open_time := 0.6
@export var close_time := 0.4
## Storefront span as fractions of the bakery content: bakery.png's
## opening spans roughly the lower-middle facade — 35% to 10% of the
## height above the ground line, ~90% of the content width. Tunable.
@export var top_frac := 0.35
@export var bottom_frac := 0.10
@export var side_frac := 0.45
## Slat groove pitch in world px.
@export var slat_pitch := 12.0

var is_open := false
var _open_amount := 0.0

var _tween: Tween

@onready var _prop: Node2D = get_parent()
@onready var _noren: CanvasItem = get_node_or_null(noren_path) as CanvasItem


func _ready() -> void:
	GameClock.slot_changed.connect(_on_slot_changed)
	# Boot sync (no signals — Monday 6:30 Dawn reads closed).
	var want := _open_for_slot(GameClock.slot)
	is_open = want
	if _noren != null:
		_noren.visible = want
	_open_amount = 1.0 if want else 0.0
	queue_redraw()


func _open_for_slot(s: int) -> bool:
	# Morning through Evening (7:00–20:00) is the shop's day.
	return s >= GameClock.SLOT_MORNING and s < GameClock.SLOT_NIGHT


func _on_slot_changed(s: int, _day: int) -> void:
	var want := _open_for_slot(s)
	if want == is_open:
		return
	is_open = want
	if _noren != null:
		_noren.visible = want
	if want:
		gate_opened.emit()
	else:
		gate_closed.emit()
	_tween_to(1.0 if want else 0.0)


func _tween_to(target: float) -> void:
	if _tween != null and _tween.is_valid():
		_tween.kill()
	var duration := open_time if target > _open_amount else close_time
	_tween = create_tween()
	(
		_tween
		. tween_method(_set_amount, _open_amount, target, duration)
		. set_trans(Tween.TRANS_SINE)
		. set_ease(Tween.EASE_IN_OUT)
	)


func _set_amount(amount: float) -> void:
	_open_amount = amount
	queue_redraw()


func _draw() -> void:
	if _open_amount >= 0.999:
		return
	var size: Vector2 = _prop.call("content_world_size")
	var top := -size.y * top_frac
	var bottom := -size.y * bottom_frac
	var left := -size.x * side_frac
	var right := size.x * side_frac
	# A roll-up shutter: the visible panel shrinks from the bottom edge.
	var roll_edge := lerpf(bottom, top, _open_amount)
	draw_rect(Rect2(Vector2(left, top), Vector2(right - left, roll_edge - top)), Palette.WOOD, true)
	# Slat grooves — the wooden roll's ribs.
	var y := top + slat_pitch
	while y < roll_edge - 2.0:
		draw_line(Vector2(left + 2.0, y), Vector2(right - 2.0, y), Palette.PAVING_SHADE, 2.5)
		y += slat_pitch
	# Side stiles and the rolling bottom rail.
	draw_rect(Rect2(Vector2(left, top), Vector2(5.0, roll_edge - top)), Palette.CLIFF_SHADE, true)
	draw_rect(
		Rect2(Vector2(right - 5.0, top), Vector2(5.0, roll_edge - top)), Palette.CLIFF_SHADE, true
	)
	draw_rect(
		Rect2(Vector2(left, roll_edge - 8.0), Vector2(right - left, 8.0)), Palette.CLIFF_SHADE, true
	)
	draw_line(Vector2(left, top + 1.0), Vector2(right, top + 1.0), Palette.PLASTER, 2.0)
