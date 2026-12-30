extends StaticBody2D
## The cracked wall — round 6's Strength punch (the README's unbuilt
## promise): a plain solid wall until Strength is the active wonder,
## then a touch — the player's or a pushed boulder's — shatters it. The
## break is the crumbling pattern gone terminal: shapes off (deferred —
## mid-physics toggles stick bodies), the deterministic shard burst
## (an explicit particle list armed once from position-locked hashes,
## painted as a pure function of the physics-tick clock), the rumble —
## and it STAYS gone: no reset(), death never restores it, the
## restart's scene reload does. The break costs no heart (the wall is a
## lock, not a hazard); without Strength it is an ordinary wall —
## blocks passage, no damage, no reaction. Fireballs are spent against
## the solid but never crack it: the wall is not critter-group
## (scripts/fireball.gd's routing) and an Area2D never trips its touch,
## so Strength is the only key.

const TOUCH_MARGIN := 7.0
const SHARD_COUNT := 9
const SHARD_DROP := 40.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/cracked_wall.png"
# The Strength puzzle's masonry (boulder.gd's reference tones,
# visuals/05-puzzle-strength.png): warm earth stone with its depth and
# light bands — the wall is the puzzle's own stone.
const STONE_WARM := Color(0.62, 0.486, 0.329, 1.0)  # 9E7C54
const STONE_DEEP := Color(0.42, 0.31, 0.20, 1.0)
const STONE_LIT := Color(0.80, 0.66, 0.43, 0.6)
# The terrain family's grounding shadow tone (terrain_visual's
# EARTH_SHADOW) — the platform family's base rule.
const BASE_SHADOW := Color(0.20, 0.15, 0.09, 0.35)

enum State { WHOLE, SHATTER, GONE }

@export var size := Vector2(20.0, 80.0)
@export var shatter_time := 0.4

var is_broken := false

var _state: State = State.WHOLE
var _state_time := 0.0
var _shard_dirs := PackedVector2Array()
var _shard_reach := PackedFloat32Array()
var _shard_size := PackedFloat32Array()
var _shard_tone := PackedFloat32Array()
var _painted: Texture2D
var _paint_checked := false

@onready var _collision: CollisionShape2D = $CollisionShape2D
@onready var _touch: Area2D = $Touch
@onready var _touch_shape: CollisionShape2D = $Touch/CollisionShape2D


func _ready() -> void:
	# The duplicated-shape-per-instance rule (bramble_patch): each wall
	# owns its rectangles so a runtime resize never leaks across copies.
	_collision.shape = _collision.shape.duplicate()
	_collision.shape.size = size
	_touch_shape.shape = _touch_shape.shape.duplicate()
	_touch_shape.shape.size = size + Vector2(TOUCH_MARGIN * 2.0, TOUCH_MARGIN * 2.0)
	_touch.body_entered.connect(_on_touch_body_entered)
	queue_redraw()


func _physics_process(delta: float) -> void:
	if _state == State.WHOLE:
		_poll_touch()
		return
	if _state != State.SHATTER:
		return
	_state_time += delta
	if _state_time >= shatter_time:
		_state = State.GONE
	queue_redraw()


func _on_touch_body_entered(body: Node2D) -> void:
	# The crumbling pattern's trigger — the fresh contact read. Only a
	# whole wall answers, only the player or a boulder counts, and only
	# while Strength is the active wonder; every other touch (the
	# ground under the wall included) is solid silence.
	if _state != State.WHOLE:
		return
	if not (body.is_in_group("player") or body.is_in_group("boulder")):
		return
	if GameState.active_wonder != &"strength":
		return
	_shatter()


func _poll_touch() -> void:
	# The Strength-gated re-read (the critters' Hurt-poll pattern): a
	# body already leaning on the wall when the wonder turns on is a
	# contact while Strength is active — a flower picked against the
	# wall's face still opens it. The overlapping list is the physics
	# step's own report, read one tick in arrears — deterministic.
	if GameState.active_wonder != &"strength":
		return
	for body in _touch.get_overlapping_bodies():
		if body.is_in_group("player") or body.is_in_group("boulder"):
			_shatter()
			return


func _shatter() -> void:
	# The one-way break. Every caller guards it (the signal, the poll, a
	# second touch after the shapes are gone), so the burst arms exactly
	# once — the idempotent read. Nothing here touches hearts: the break
	# costs a moment's rubble, never a heart. Deferred toggles only —
	# mid-physics toggles stick bodies — and the touch goes dark with
	# the solid: a gone wall has no presence to answer, and death
	# never restores it (the restart's scene reload does).
	if _state != State.WHOLE:
		return
	_state = State.SHATTER
	_state_time = 0.0
	is_broken = true
	Audio.play_rumble()
	_collision.set_deferred("disabled", true)
	_touch_shape.set_deferred("disabled", true)
	_arm_shards()
	queue_redraw()


func _arm_shards() -> void:
	# The burst's explicit particle list, decided once by the wall's own
	# place (the _hash doctrine): a ring of hashed directions with reach,
	# size and tone per shard. The same wall at the same place shatters
	# identically every run, the list is never rebuilt, and the shards
	# are painted as a pure function of the physics-tick clock.
	var phase := global_position.x * 0.05
	for i in range(SHARD_COUNT):
		var angle := (
			TAU * float(i) / SHARD_COUNT + (_hash(phase + float(i) * 1.7) - 0.5) * TAU / SHARD_COUNT
		)
		_shard_dirs.append(Vector2(cos(angle), sin(angle)))
		_shard_reach.append(10.0 + _hash(phase * 1.3 + float(i) * 3.1) * 26.0)
		_shard_size.append(2.0 + _hash(phase + float(i) * 4.7) * 2.5)
		_shard_tone.append(_hash(phase * 2.9 + float(i) * 6.1))


func is_shattering() -> bool:
	# The burst read — the headless seam (the hopper's is_winding_up
	# idiom).
	return _state == State.SHATTER


func shatter_state_time() -> float:
	# The burst's physics-tick clock — zero while whole, frozen the tick
	# it goes gone (the crumble's state reads; the determinism pin
	# reads it frame-exact).
	return _state_time


func shard_positions() -> PackedVector2Array:
	# The burst's shard positions at the cycle's tick — the same pure
	# function _draw paints from (the headless seam, the hopper's
	# squash_scale idiom). Whole and gone answer empty: no shards until
	# the break, none after the wall.
	if _state != State.SHATTER:
		return PackedVector2Array()
	var t := clampf(_state_time / shatter_time, 0.0, 1.0)
	var out := PackedVector2Array()
	for i in range(_shard_dirs.size()):
		out.append(_shard_dirs[i] * (_shard_reach[i] * t) + Vector2(0.0, SHARD_DROP * t * t))
	return out


func _draw() -> void:
	match _state:
		State.WHOLE:
			_draw_wall()
		State.SHATTER:
			_draw_shatter()
		State.GONE:
			# Stays gone — no reset(), the restart's scene reload restores it.
			return


func _draw_wall() -> void:
	# The painterly masonry (the terrain flat recipe: body, tone layers,
	# hashed organic detail, grounding shadow) with the crack pattern as
	# the identity read — every phase reads the wall's own x, never a
	# clock, never randf, so a placed wall paints identically every
	# frame and every run.
	if _paint() != null:
		PAINTED.draw_centered(self, _painted)
		return
	var half := Vector2(size.x / 2.0, size.y / 2.0)
	var phase := global_position.x * 0.05
	# The slab: warm puzzle stone with hashed edge wobble — a placed
	# wall, never a bare rect (the terrain lip's undulation at wall
	# scale).
	var outline := PackedVector2Array()
	var edge_steps := 10
	for i in range(edge_steps + 1):
		var t := float(i) / float(edge_steps)
		outline.append(
			Vector2(-half.x + (_hash(phase + float(i) * 2.3) - 0.5) * 2.6, -half.y + size.y * t)
		)
	for i in range(edge_steps, -1, -1):
		var t := float(i) / float(edge_steps)
		outline.append(
			Vector2(
				half.x + (_hash(phase * 1.7 + float(i) * 4.1) - 0.5) * 2.6, -half.y + size.y * t
			)
		)
	draw_colored_polygon(outline, STONE_WARM)
	# Depth: the lower body settles darker — tone layering, no rim.
	draw_rect(
		Rect2(Vector2(-half.x + 1.5, half.y - size.y * 0.45), Vector2(size.x - 3.0, size.y * 0.45)),
		Color(STONE_DEEP, 0.5)
	)
	# Light: the lit band down the west face (the boulder's lit side).
	draw_line(
		Vector2(-half.x + 3.5, -half.y + 6.0), Vector2(-half.x + 3.5, half.y - 12.0), STONE_LIT, 2.5
	)
	# The cracks — the identity read: two long seams walking the height
	# with hashed kinks, the first wearing a hairline lit lip and a
	# branch to the face — the wall reads as one good hit from coming
	# down.
	var branch := Vector2.ZERO
	for s in range(2):
		var seam := PackedVector2Array()
		var x0 := -half.x + 4.0 + _hash(phase * 2.1 + float(s) * 7.3) * (size.x - 8.0)
		var steps := 8
		for i in range(steps + 1):
			var t := float(i) / float(steps)
			var pt := Vector2(
				x0 + (_hash(phase + float(s) * 3.1 + float(i) * 5.7) - 0.5) * 5.0,
				-half.y + size.y * t
			)
			seam.append(pt)
			if s == 0 and i == 4:
				branch = pt
		draw_polyline(seam, STONE_DEEP, 1.6)
		if s == 0:
			var lip := PackedVector2Array()
			for i in range(seam.size()):
				lip.append(seam[i] + Vector2(1.4, 0.0))
			draw_polyline(lip, Color(STONE_LIT, 0.5), 0.8)
			draw_line(
				branch,
				Vector2(-half.x + 1.0, branch.y + (_hash(phase * 5.9) - 0.5) * 8.0),
				Color(STONE_DEEP, 0.85),
				1.2
			)
	# Mossy patches hugging the face (the boulder's moss cascade).
	for i in range(3):
		var h := _hash(phase * 1.3 + float(i) * 6.7)
		var col: Color = Palette.SAGE_GREEN if i % 2 == 0 else Palette.SAGE_DEEP
		draw_circle(
			Vector2(
				-half.x + 4.0 + h * (size.x - 8.0),
				-half.y + 8.0 + _hash(phase + float(i) * 2.1) * (size.y - 22.0)
			),
			2.0 + h * 2.2,
			Color(col, 0.9)
		)
	# Stone specks set into the face (the terrain's speck rule).
	for i in range(3):
		var h := _hash(phase * 3.7 + float(i) * 8.9)
		draw_circle(
			Vector2(-half.x + 3.0 + h * (size.x - 6.0), -half.y + 12.0 + h * (size.y - 24.0)),
			0.9 + h * 0.6,
			Palette.STONE_GREY
		)
	# The grounding shadow along the base (the platform family's rule).
	draw_line(
		Vector2(-half.x + 2.0, half.y - 1.0), Vector2(half.x - 2.0, half.y - 1.0), BASE_SHADOW, 2.0
	)


func _draw_shatter() -> void:
	# The burst: the armed shards flying their hashed arcs, shrinking
	# and fading on the same pure clock the seam reads.
	var t := clampf(_state_time / shatter_time, 0.0, 1.0)
	var fade := 1.0 - t
	var positions := shard_positions()
	for i in range(positions.size()):
		draw_circle(positions[i], _shard_size[i] * (1.0 - t * 0.5), _shard_color(i, fade))


func _shard_color(i: int, fade: float) -> Color:
	# The shard's material — mostly the wall's stone, some depth chunks,
	# a mossy fleck or two (the boulder's moss cascade).
	var tone := _shard_tone[i]
	if tone < 0.55:
		return Color(STONE_WARM, 0.95 * fade)
	if tone < 0.85:
		return Color(STONE_DEEP, 0.95 * fade)
	return Color(Palette.SAGE_GREEN, 0.9 * fade)


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — the painterly
	# idiom (hopper/leaf_ledge/terrain_visual), no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
