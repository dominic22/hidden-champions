class_name LeafLedge
extends StaticBody2D
## A one-way leaf ledge — jump through it from below, land on it from
## above, drop through it with the Down+Jump chord. The drop is a
## physics-tick state cycle (the crumbling-platform pattern): no Timer
## nodes, no clocks — the shape disarms deferred (mid-physics toggles
## stick bodies) and re-arms once drop_time has elapsed on physics
## ticks AND no body overlaps the ledge, so the shape never
## re-solidifies inside a capsule that is still passing through.

enum State { ARMED, DROPPED }

@export var size := Vector2(140.0, 12.0)
@export var drop_time := 0.25

var _state: State = State.ARMED
var _state_time := 0.0

@onready var _collision: CollisionShape2D = $CollisionShape2D
@onready var _clear: Area2D = $Clear
@onready var _clear_shape: CollisionShape2D = $Clear/CollisionShape2D


func _ready() -> void:
	# The duplicated-shape-per-instance rule (bramble_patch): each ledge
	# owns its rectangle so a runtime resize never leaks across copies.
	_collision.shape = _collision.shape.duplicate()
	_collision.shape.size = size
	_clear_shape.shape = _clear_shape.shape.duplicate()
	_clear_shape.shape.size = size
	queue_redraw()


func drop_through() -> void:
	# Only a fresh, armed ledge starts a cycle — the crumbling read, so a
	# chord held or re-pressed mid-cycle never re-fires the drop.
	if _state != State.ARMED:
		return
	_state = State.DROPPED
	_state_time = 0.0
	_collision.set_deferred("disabled", true)


func is_dropped() -> bool:
	return _state == State.DROPPED


func _physics_process(delta: float) -> void:
	if _state != State.DROPPED:
		return
	_state_time += delta
	if _state_time >= drop_time and _clear.get_overlapping_bodies().is_empty():
		# The re-arm: the cycle has elapsed and the mouth is clear — the
		# one-way face catches the next descent from above, exactly like
		# a re-formed crumbling ledge.
		_state = State.ARMED
		_collision.set_deferred("disabled", false)


func _draw() -> void:
	var half := Vector2(size.x / 2.0, size.y / 2.0)
	# Position-locked phases only — never time, never randf; every ledge
	# paints identically every frame and every run.
	var phase := global_position.x * 0.05

	# Leaf slab: sage body darkening toward the hanging base.
	draw_rect(Rect2(-half, size), Palette.SAGE_GREEN)
	draw_rect(
		Rect2(Vector2(-half.x, half.y - size.y * 0.45), Vector2(size.x, size.y * 0.45)),
		Palette.SAGE_DEEP
	)

	# The midrib: one long vein sagging gently across the slab — the
	# single-leaf read.
	var rib := PackedVector2Array()
	var steps := 12
	for i in range(steps + 1):
		var t := float(i) / float(steps)
		rib.append(Vector2(-half.x + size.x * t, -half.y + 3.0 + sin(t * PI) * (size.y - 7.0)))
	draw_polyline(rib, Color(Palette.FERN_DEEP, 0.8), 1.4)

	# Side veins branching off the rib, hashed per position.
	for i in range(2, 11, 2):
		var t := float(i) / float(steps)
		var vx := -half.x + size.x * t
		var vy := -half.y + 3.0 + sin(t * PI) * (size.y - 7.0)
		var up := 1.0 if _hash(phase + i * 2.7) > 0.5 else -1.0
		draw_line(
			Vector2(vx, vy),
			Vector2(vx + 4.0 + _hash(phase + i * 1.3) * 3.0, vy - up * 3.5),
			Color(Palette.FERN_DEEP, 0.6),
			1.0
		)

	# The leaf-lip row: scalloped lobes capping the top edge, each lobe
	# sized and lifted by its position-locked hash — the grove
	# platforms' grass-lip language in leaf form.
	var lobe_w := 14.0
	var lobes := int(ceilf(size.x / lobe_w))
	for i in range(lobes):
		var lx := -half.x + (float(i) + 0.5) * lobe_w
		var h1 := _hash(phase + i * 1.618)
		var h2 := _hash(phase * 1.7 + i * 2.7)
		var lr := lobe_w * (0.52 + h1 * 0.28)
		var lift := 1.5 + h2 * 2.5
		var col: Color = (
			Palette.EMERALD_BRIGHT if _hash(phase * 3.1 + i * 0.7) > 0.55 else Palette.SAGE_GREEN
		)
		draw_circle(Vector2(lx, -half.y - lift + lr * 0.5), lr, col)

	# Tone layering: a translucent deep band melting under the lobes —
	# value contrast, no rim stroke (the platform family's rule).
	var band := Rect2(Vector2(-half.x, -half.y + 2.0), Vector2(size.x, 4.0))
	draw_rect(band, Color(Palette.FERN_DEEP, 0.35))

	# A soft shadow along the hanging base grounds the leaf in the air.
	draw_line(
		Vector2(-half.x + 1.0, half.y - 1.0),
		Vector2(half.x - 1.0, half.y - 1.0),
		Color(0.20, 0.15, 0.09, 0.35),
		2.0
	)


func _hash(value: float) -> float:
	# Deterministic 0..1 from a position-locked phase — the platform
	# family's idiom (terrain_visual), no randomness.
	return absf(fmod(sin(value * 12.9898) * 43758.5453, 1.0))
