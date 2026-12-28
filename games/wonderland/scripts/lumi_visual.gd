extends Node2D
## Lumi's animation state machine + code-drawn placeholder chibi
## (visuals/02-hero.png): mustard beret with a leaf sprout, cream face, olive
## cloak with a wooden button, brown boots. Real painterly sprites replace
## this in a later pass (E2). States: idle / run / jump / fall / land / push —
## the transient jump and land beats come from the player's jumped/landed
## signal seams; the rest is polled from the parent body. The player script
## still drives this node's scale for facing flip + squash & stretch.

const LAND_TIME := 0.18

var state: StringName = &"idle"

var _time := 0.0
var _land_timer := 0.0

@onready var _player: CharacterBody2D = get_parent()


func _ready() -> void:
	_player.jumped.connect(_on_jumped)
	_player.landed.connect(_on_landed)


func _process(delta: float) -> void:
	_time += delta
	if _land_timer > 0.0:
		_land_timer -= delta
		state = &"land"
	elif not _player.is_on_floor():
		state = &"jump" if _player.velocity.y < 0.0 else &"fall"
	elif _player.is_pushing:
		state = &"push"
	elif absf(_player.velocity.x) > 10.0:
		state = &"run"
	else:
		state = &"idle"
	queue_redraw()


func _on_jumped() -> void:
	state = &"jump"


func _on_landed() -> void:
	_land_timer = LAND_TIME
	state = &"land"


func _draw() -> void:
	# Pose parameters per state: vertical bob, leg swing phase, cloak hem
	# sway (x) and lift (negative y = flared up), leg tuck, forward lean.
	var bob := 0.0
	var leg_phase := 0.0
	var hem_sway := 0.0
	var hem_lift := 0.0
	var tuck := 0.0
	var lean := 0.0
	match state:
		&"idle":
			bob = sin(_time * 2.0) * 0.8
		&"run":
			leg_phase = sin(_time * 14.0)
			bob = absf(sin(_time * 14.0)) * 1.2
			hem_sway = sin(_time * 14.0 + 0.6) * 1.2
			lean = 2.0
		&"jump":
			tuck = -2.5
			hem_lift = -3.0
		&"fall":
			tuck = 1.5
			hem_lift = -2.0
			hem_sway = sin(_time * 10.0) * 1.0
		&"land":
			tuck = -0.5
			hem_sway = 1.5
		&"push":
			leg_phase = 0.6
			hem_lift = -1.0
			lean = 4.0
	var feet_y := 11.0 + tuck
	# Boots: planted in idle, alternating in run, tucked up in jump.
	draw_rect(Rect2(-7.0 + leg_phase * 1.5, feet_y - leg_phase * 2.5, 5.0, 5.0), Palette.BOOT_BROWN)
	draw_rect(Rect2(2.0 - leg_phase * 1.5, feet_y + leg_phase * 2.5, 5.0, 5.0), Palette.BOOT_BROWN)
	# Cloak: trapezoid from shoulders to a hem that sways and flares.
	var top := -4.0 + bob
	var hem_y := 12.0 + bob + hem_lift
	draw_colored_polygon(
		PackedVector2Array([-6.0, top, 6.0, top, 9.0 + hem_sway, hem_y, -9.0 + hem_sway, hem_y]),
		Palette.CLOAK_OLIVE
	)
	# Wooden clover button.
	draw_circle(Vector2(0.0, 1.5 + bob), 1.6, Palette.BOOT_BROWN)
	# Face (chibi head: about a third of the body height), leaning into moves.
	var head := Vector2(lean * 0.4, -8.5 + bob)
	draw_circle(head, 5.5, Palette.TUNIC_CREAM)
	draw_circle(head + Vector2(-2.0, 0.5), 0.8, Palette.INK_DARK)
	draw_circle(head + Vector2(2.0, 0.5), 0.8, Palette.INK_DARK)
	draw_circle(head + Vector2(-3.6, 2.1), 0.9, Palette.BLUSH_PINK)
	draw_circle(head + Vector2(3.6, 2.1), 0.9, Palette.BLUSH_PINK)
	# Beret with a little leaf sprout on top.
	draw_circle(head + Vector2(0.0, -3.5), 5.8, Palette.BERET_YELLOW)
	draw_circle(head + Vector2(3.8, -4.3), 3.0, Palette.BERET_YELLOW)
	draw_circle(head + Vector2(1.4, -8.3), 1.0, Palette.SAGE_GREEN)
	draw_circle(head + Vector2(2.6, -9.3), 0.8, Palette.SAGE_GREEN)
