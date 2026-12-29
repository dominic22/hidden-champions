extends Area2D
## A springy bounce flower — round 5's sanctioned launcher (the README's
## "springy flowers that bounce you across gaps"): the way past rises the
## jump band forbids. An r-12 pad circle sits at the bloom with NO solid
## collision — the player sweeps through, nothing else's trajectory changes
## (fireballs pass, critters leave it be). The geometric landing guard (the
## Brambling stomp precedent): falling AND the capsule bottom still above
## the bloom center. A flat walk-past reads floor jitter (velocity.y ≈ 5)
## but its capsule bottom sits below the bloom center, so it never fires; a
## landing from above is classified the frame it dips into the pad,
## mid-fall. The launch rides the player's bounce() seam; the cap squashes
## on the beat and regrows (the squash-mushroom tween pattern). Distinct
## from the cosmetic squash mushrooms: a big golden pad-bloom with a
## flame-gold heart, the wonder_flower petal-crown language. The node origin
## sits on the ground line — levels place it at the ground top; the pad
## circle rides BLOOM_LIFT above it.

const SQUASH_TIME := 0.12
# The player's capsule half-height (player.tscn) — the guard reads the
# capsule bottom against the bloom centerline, exactly like the stomp.
const PLAYER_HALF_HEIGHT := 16.0
const PAINTED := preload("res://scripts/painted_prop.gd")
const PAINT_PATH := "res://assets/props/bounce_flower.png"
# The painted pad (a 96×96 art-contract canvas) is drawn with its bloom
# center on the node-local pad, so paint ≡ collision.
const BLOOM_ANCHOR := Vector2(48.0, 48.0)

@export var launch_impulse := -650.0
@export var pad_radius := 12.0
@export var regrow_time := 0.5

var _squash := 0.0
var _tween: Tween
var _painted: Texture2D
var _paint_checked := false

@onready var _shape: CollisionShape2D = $CollisionShape2D


func _ready() -> void:
	add_to_group(&"prop")
	# Round 6's reactive world tweens group-`flower` nodes on the landing
	# nod — the pad joins the bloom family (decision 8).
	add_to_group(&"flower")
	# Scene shapes are shared resources between instances — duplicate so
	# every pad owns its own circle (the bramble_patch rule).
	var circle := (_shape.shape as CircleShape2D).duplicate()
	circle.radius = pad_radius
	_shape.shape = circle


func _physics_process(_delta: float) -> void:
	for body in get_overlapping_bodies():
		if not body.is_in_group("player"):
			continue
		# Geometric landing guard — the Brambling stomp read: falling AND
		# the capsule bottom still above the bloom center. The pad reaches a
		# full radius above that centerline, so every fall arriving slower
		# than a 12-px step (a ~170-px drop — every placement's fall sits
		# far under) is classified while still falling; a flat walk-past
		# holds its capsule bottom below the centerline the whole way
		# through, floor jitter and all.
		var capsule_bottom: float = body.global_position.y + PLAYER_HALF_HEIGHT
		if body.velocity.y > 0.0 and capsule_bottom < global_position.y + _shape.position.y:
			body.bounce(launch_impulse)
			_pop()
			return


func _pop() -> void:
	# The beat: the boing cue, then the cap squashes flat and regrows —
	# purely visual, the launch itself already rode the seam.
	Audio.play_boing()
	if _tween != null and _tween.is_valid():
		_tween.kill()
	_tween = create_tween()
	_tween.tween_method(_set_squash, _squash, 1.0, SQUASH_TIME)
	_tween.tween_method(_set_squash, 1.0, 0.0, regrow_time)


func _set_squash(value: float) -> void:
	_squash = value
	queue_redraw()


func _draw() -> void:
	# The bloom center is the pad circle's own spot — guard, collision and
	# paint can never drift apart.
	var bloom: Vector2 = _shape.position
	# A faint warm halo behind the pad — the springy energy read.
	draw_circle(bloom, 17.0 + _squash * 2.0, Color(Palette.FLAME_GOLD, 0.15))
	if _paint() != null:
		draw_set_transform(bloom, 0.0, Vector2(1.0 + _squash * 0.4, 1.0 - _squash * 0.6))
		PAINTED.draw_centered(self, _painted, BLOOM_ANCHOR)
		draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		return
	# Painterly detail phase-locked to the node's x — the pad's face is
	# deterministic per placement and never animates.
	var jitter := sin(global_position.x * 12.9898) * 0.09
	# A short sage stalk with two leaves at the ground line, shortening as
	# the bloom flattens onto it.
	var stem_top := bloom.y + 10.0 - _squash * 6.0
	draw_line(Vector2(0.0, 2.0), Vector2(0.0, stem_top), Palette.SAGE_GREEN, 3.5)
	draw_circle(Vector2(-4.0, 1.5), 2.6, Palette.SAGE_GREEN)
	draw_circle(Vector2(-5.5, 0.0), 1.6, Palette.SAGE_DEEP)
	draw_circle(Vector2(4.0, 2.5), 2.3, Palette.SAGE_GREEN)
	# The pad-bloom squashes through a transform — it flattens and spreads
	# wide, staying one painterly piece.
	draw_set_transform(bloom, 0.0, Vector2(1.0 + _squash * 0.4, 1.0 - _squash * 0.6))
	# Petal crown (the wonder_flower language), pad-scaled: an outer ring
	# of six plus an inner ring of five, half a step out of phase — the
	# outer ring's reach spans the r-12 pad.
	var petals := Palette.BERET_YELLOW
	for i in range(6):
		var angle := TAU * i / 6.0 + jitter
		draw_circle(Vector2(cos(angle), sin(angle)) * 7.2, 5.2, petals)
		draw_circle(Vector2(cos(angle), sin(angle)) * 9.4, 1.9, petals.lerp(Color.WHITE, 0.15))
	var inner := petals.lerp(Color(1.0, 1.0, 1.0, 1.0), 0.18)
	for i in range(5):
		var angle := TAU * (i + 0.5) / 5.0 + jitter
		draw_circle(Vector2(cos(angle), sin(angle)) * 4.6, 4.2, inner)
	# The flame-gold heart: two tones with a dew sparkle.
	var heart := Palette.FLAME_GOLD
	draw_circle(Vector2.ZERO, 4.8, heart)
	draw_circle(Vector2(0.6, 0.6), 3.2, heart.lerp(Color(1.0, 1.0, 0.9), 0.25))
	var twinkle := 0.55 + sin(global_position.x * 7.7) * 0.35
	draw_circle(Vector2(-1.4, -1.6), 0.8, Color(1.0, 1.0, 0.95, twinkle))
	draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _paint() -> Texture2D:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(PAINT_PATH)
	return _painted
