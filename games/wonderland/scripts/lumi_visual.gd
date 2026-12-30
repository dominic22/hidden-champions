extends Node2D
## Lumi's animation state machine + visual. States: idle / run / jump / fall /
## land / push / crouch / slide / grab — the transient jump and land beats
## come from the player's jumped/landed signal seams; the rest is polled from
## the parent body, with round 4's crouch/slide polling its
## is_crouched/is_sliding and round 5's grab polling is_grabbing at the head
## of the priority chain (a grabbed Lumi hangs off the floor, so the airborne
## branch would swallow the pose).
##
## Visual modes: painted PNG frames from assets/lumi/ when they exist.
## Each state loads its own file; fall and push fall back to jump and run,
## round 4's crouch and slide to land and run, round 5's grab to jump, until
## those frames land.
## Walking cycles run.png plus any run_1..run_3 frames that are present.
## The code-drawn chibi stays only when no frame is present. The player
## script still drives this node's scale for facing flip + squash &
## stretch.

const LAND_TIME := 0.18
const FEET_Y := 16.0
const SPRITE_SCALE := 0.105
const RUN_FPS := 10.0

const FRAME_PATHS := {
	&"idle": "res://assets/lumi/idle.png",
	&"run": "res://assets/lumi/run.png",
	&"jump": "res://assets/lumi/jump.png",
	&"fall": "res://assets/lumi/fall.png",
	&"land": "res://assets/lumi/land.png",
	&"push": "res://assets/lumi/push.png",
	&"crouch": "res://assets/lumi/crouch.png",
	&"slide": "res://assets/lumi/slide.png",
	&"grab": "res://assets/lumi/grab.png",
}
const RUN_CYCLE_PATHS := [
	"res://assets/lumi/run.png",
	"res://assets/lumi/run_1.png",
	"res://assets/lumi/run_2.png",
	"res://assets/lumi/run_3.png",
]
# Fallbacks for not-yet-painted states — the loader fills a state from
# its remap only while the state's own file is missing: fall→jump and
# push→run (round 3's deliveries made those real), round 4's crouch→land
# and slide→run, and round 5's grab→jump until those frames land.
const FRAME_REMAP := {
	&"fall": &"jump",
	&"push": &"run",
	&"crouch": &"land",
	&"slide": &"run",
	&"grab": &"jump",
}

var state: StringName = &"idle"

var _time := 0.0
var _land_timer := 0.0
var _sprite: Sprite2D
var _textures := {}
var _run_frames: Array[Texture2D] = []
var _applied_canvas := Vector2.ZERO

@onready var _player: CharacterBody2D = get_parent()


func _ready() -> void:
	_player.jumped.connect(_on_jumped)
	_player.landed.connect(_on_landed)
	for key: StringName in FRAME_PATHS:
		var path: String = FRAME_PATHS[key]
		if ResourceLoader.exists(path):
			_textures[key] = load(path)
	for path: String in RUN_CYCLE_PATHS:
		if ResourceLoader.exists(path):
			_run_frames.append(load(path))
	if not _run_frames.is_empty() and not _textures.has(&"run"):
		_textures[&"run"] = _run_frames[0]
	for key: StringName in FRAME_REMAP:
		if _textures.has(key):
			continue
		var remap: StringName = FRAME_REMAP[key]
		if _textures.has(remap):
			_textures[key] = _textures[remap]
	if _textures.is_empty():
		return
	_sprite = Sprite2D.new()
	_sprite.name = &"LumiSprite"
	_sprite.centered = false
	# The painted frames are ~10x their on-screen size (SPRITE_SCALE), so
	# plain linear filtering undersamples the detail — frozen it reads
	# sharp, but in motion each frame samples a different slice of texels
	# and the sprite shimmers into a blur. Mipmapped trilinear picks the
	# pre-averaged level for the scale and stays stable while walking.
	_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	add_child(_sprite)
	_apply_frame()


func _process(delta: float) -> void:
	_time += delta
	if _player.is_grabbing:
		# Round 5's grab pose at the head of the priority chain — a
		# grabbed Lumi hangs off the floor, so the airborne branch
		# below would swallow the pose. A stale land beat is consumed
		# here too: its timer would otherwise freeze through the hang
		# and fire mid-air after the release.
		_land_timer = 0.0
		state = &"grab"
	elif _land_timer > 0.0:
		_land_timer -= delta
		state = &"land"
	elif not _player.is_on_floor():
		state = &"jump" if _player.velocity.y < 0.0 else &"fall"
	elif _player.is_crouched:
		# Round 4: the low profile sits above push in the priority — a
		# braced lean at half height would read wrong.
		state = &"slide" if _player.is_sliding else &"crouch"
	elif _player.is_pushing:
		state = &"push"
	elif absf(_player.velocity.x) > 10.0:
		state = &"run"
	else:
		state = &"idle"
	if _sprite != null:
		_apply_frame()
	else:
		queue_redraw()


func _frame_texture() -> Texture2D:
	if state == &"run" and not _run_frames.is_empty():
		var index := int(_time * RUN_FPS) % _run_frames.size()
		return _run_frames[index]
	return _textures.get(state, _textures.get(&"idle"))


func _apply_frame() -> void:
	# Swap the frame and anchor its feet at the capsule bottom, centered.
	# Sprite2D.offset lands in pre-scale local space, so the anchor is
	# expressed in texture pixels: parent-space placement = offset * scale.
	# The scale/offset writes ride a canvas-size change and nothing else:
	# writing them every render frame flags the sprite as moved outside
	# physics, which switches off 2D physics interpolation for it — it then
	# steps at the 60 Hz physics tick against the smoothly interpolated
	# camera and judders on screen while running.
	var tex: Texture2D = _frame_texture()
	if tex == null:
		return
	if _sprite.texture != tex:
		_sprite.texture = tex
	var canvas := Vector2(tex.get_width(), tex.get_height())
	if canvas == _applied_canvas:
		return
	_applied_canvas = canvas
	_sprite.scale = Vector2.ONE * SPRITE_SCALE
	_sprite.offset = Vector2(-tex.get_width() / 2.0, FEET_Y / SPRITE_SCALE - tex.get_height())


func _on_jumped() -> void:
	state = &"jump"


func _on_landed() -> void:
	_land_timer = LAND_TIME
	state = &"land"


func _draw() -> void:
	if _sprite != null:
		return
	# Code-drawn fallback chibi (visuals/02-hero.png): mustard beret with a
	# leaf sprout, cream face, olive cloak with a wooden button, brown boots.
	# Pose parameters per state: vertical bob, leg swing phase, cloak hem
	# sway (x) and lift (negative y = flared up), leg tuck, forward lean,
	# head drop (crouch's compression).
	var bob := 0.0
	var leg_phase := 0.0
	var hem_sway := 0.0
	var hem_lift := 0.0
	var tuck := 0.0
	var lean := 0.0
	var head_drop := 0.0
	var hands_up := false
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
		&"crouch":
			# Compressed: the head rides low near -4, the cloak bunches
			# up short, the boots stay planted.
			bob = sin(_time * 3.0) * 0.5
			hem_lift = -1.5
			head_drop = 4.0
		&"slide":
			# Stretched: leaning hard into the momentum, legs kicked
			# back, the cloak trailing behind.
			leg_phase = -1.2
			hem_sway = -3.0
			hem_lift = -2.5
			tuck = -1.5
			lean = 6.0
			head_drop = 1.5
		&"grab":
			# The hands-up hang: the body dangles off the handle — a
			# pendulum swaying phase-locked to this node's own clock
			# (the swing itself rides the vine's sway; the pose reads
			# alive in either read), the cloak trailing the swing and
			# the boots swaying under it.
			leg_phase = sin(_time * 6.0) * 0.35
			hem_sway = -leg_phase * 3.5
			hem_lift = -1.5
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
	var head := Vector2(lean * 0.4, -8.5 + bob + head_drop)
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
	if hands_up:
		# The raised arms reach past the beret toward the handle —
		# drawn last so they read over the head's silhouette, little
		# cream hands at the top.
		draw_line(head + Vector2(-4.5, -3.0), head + Vector2(-3.8, -9.5), Palette.TUNIC_CREAM, 2.0)
		draw_line(head + Vector2(4.5, -3.0), head + Vector2(3.8, -9.5), Palette.TUNIC_CREAM, 2.0)
		draw_circle(head + Vector2(-3.8, -9.5), 1.1, Palette.TUNIC_CREAM)
		draw_circle(head + Vector2(3.8, -9.5), 1.1, Palette.TUNIC_CREAM)
