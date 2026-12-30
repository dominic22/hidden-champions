class_name GrabVine
extends Node2D
## A swaying grab-vine — round 5's handhold (the README's "swaying
## vines"): a bowed strand swinging on an absolute-phase sine — the
## moving-platform idiom, no clocks, no randomness, every ride
## frame-exact — with the GrabHandle AnimatableBody2D riding the
## analytic tip. The r-16 grab circle at the tip polls for the player:
## ONE offer per visit, so a jump-off released inside the circle (the
## flight starts inside it) can never re-grab; the offer re-arms only
## once the circle has emptied. The hang itself lives in the player —
## grab()/is_grabbing — this vine is only the honest moving geometry:
## fireballs pass it (no solid body, not a torch/thorns/critter), and
## a walker underneath can never reach the circle (levels hang the
## handle far above the walk lane — geometric, no guard needed).

# The grab circle's reach around the handle tip (the r-16 pad).
const GRAB_RADIUS := 16.0
# The bowed strand's sweep lag: the mid-strand bulge trails the tip's
# velocity by this fraction of a second — the whip read, analytic.
const BOW_LAG := 0.16
const STRAND_SEGMENTS := 9

@export var sway := 36.0
@export var period := 4.5
@export var strand_length := 60.0

var _time := 0.0
# The one-offer-per-visit latch: set at the first offer, cleared only
# when the circle has emptied — the re-grab guard with no timer and no
# state beyond the visit itself.
var _offered := false

@onready var _handle: AnimatableBody2D = $GrabHandle
@onready var _grab_area: Area2D = $GrabHandle/Grab
@onready var _grab_shape: CollisionShape2D = $GrabHandle/Grab/CollisionShape2D


func _ready() -> void:
	add_to_group(&"prop")
	# Scene shapes are shared resources between instances — duplicate
	# so every vine owns its own circle (the bramble_patch rule), and
	# the const pins the reach: the poll and the placement spec read
	# one number.
	var circle := (_grab_shape.shape as CircleShape2D).duplicate()
	circle.radius = GRAB_RADIUS
	_grab_shape.shape = circle
	# The handle sits at its analytic spot from the very first frame —
	# placed at _ready, never spawned mid-swing (the ghost-contact
	# guard from round 5's audit).
	_handle.position = _tip_offset()


func _physics_process(delta: float) -> void:
	_time += delta
	_handle.position = _tip_offset()
	queue_redraw()
	# The grab poll — the bounce flower's read: the circle's overlap
	# from the last step, one player at most. One offer per visit:
	# while the circle holds the rider the latch stays set, so the
	# jump-off inside the circle never re-grabs; it clears only when
	# the circle has emptied. The dead/completed refusal lives in the
	# player's grab() — the vine keeps offering, locked hands refuse.
	var visitor := false
	for body in _grab_area.get_overlapping_bodies():
		if not body.is_in_group(&"player"):
			continue
		visitor = true
		if not _offered:
			_offered = true
			body.grab(self)
		break
	if not visitor:
		_offered = false


func handle_position() -> Vector2:
	# The analytic tip in global space — the hang's anchor, read by the
	# player's follow. A pure function of the vine's own state, so the
	# follow, the poll's moving circle and the drawn strand can never
	# drift apart.
	return global_position + _tip_offset()


func handle_velocity() -> Vector2:
	# The tip's analytic derivative — the sway momentum handed back on
	# release. Pure math, no state: deterministic by construction.
	return Vector2(sway * TAU * cos(TAU * _time / period) / period, 0.0)


func _tip_offset() -> Vector2:
	# The tip in vine-local space: the absolute-phase sine sway under a
	# strand of fixed length.
	return Vector2(sway * sin(TAU * _time / period), strand_length)


func _draw() -> void:
	# The bowed strand runs from the canopy anchor to the handle node's
	# own spot — the draw ends exactly where the GrabHandle sits, so
	# paint ≡ handle.
	var tip: Vector2 = _handle.position
	var points := PackedVector2Array()
	var bow := -handle_velocity().x * BOW_LAG
	for i in range(STRAND_SEGMENTS):
		var s := float(i) / float(STRAND_SEGMENTS - 1)
		points.append(Vector2(tip.x * s + bow * sin(PI * s), tip.y * s))
	# Two-tone strand: sage over a deep-fern core (the vine gate's
	# woven-lattice read).
	draw_polyline(points, Palette.SAGE_GREEN, 3.0)
	draw_polyline(points, Palette.FERN_DEEP, 1.2)
	# Painterly leaf clusters along the strand, phase-locked to the
	# node's x — deterministic per placement, never animating (the
	# bounce flower's jitter idiom).
	var jitter := sin(global_position.x * 12.9898) * 0.09
	for k in range(3):
		var s := 0.28 + float(k) * 0.22 + jitter
		var leaf := Palette.SAGE_GREEN if k % 2 == 0 else Palette.SAGE_DEEP
		var p := Vector2(tip.x * s + bow * sin(PI * s), tip.y * s)
		draw_circle(p + Vector2(2.6, 0.0), 2.3, leaf)
		draw_circle(p + Vector2(4.3, -1.7), 1.5, leaf)
	# The handle's tuft: the grabbable knot at the tip — sage leaves
	# ringed around a lit heart (the lit band's accent).
	for j in range(3):
		var angle := TAU * j / 3.0 + jitter
		draw_circle(
			tip + Vector2(cos(angle), sin(angle) * 0.6) * 3.4,
			2.0,
			Palette.SAGE_GREEN if j % 2 == 0 else Palette.SAGE_DEEP
		)
	draw_circle(tip, 1.8, Palette.EMERALD_BRIGHT)
	# A golden blossom near the anchor — the living touch (the vine
	# gate's blossoms).
	draw_circle(Vector2(-3.0, 5.0), 1.7, Palette.BERET_YELLOW)
	# The canopy mount: a deep-fern twig cluster the strand hangs from.
	draw_circle(Vector2.ZERO, 4.0, Palette.FERN_DEEP)
	draw_circle(Vector2(-3.2, 1.2), 2.2, Palette.SAGE_DEEP)
	draw_circle(Vector2(3.4, 1.8), 2.0, Palette.SAGE_DEEP)
	draw_circle(Vector2(0.0, -2.2), 1.5, Palette.SAGE_GREEN)
