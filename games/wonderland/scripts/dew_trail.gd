extends Node2D
## A dew trail — the deterministic layout helper: one scene node lays out
## N dew drops along a straight run or a jump parabola arc, all closed
## form (no randomness, no clocks), instead of dozens of hand-pinned
## drops. Place the node at the trail's start; the exported `end` offset
## names the run's far end, and `arc` + `apex_lift` bend the run into the
## jump parabola whose apex sits `apex_lift` above the chord's midpoint
## (the hop-swept arcs above a jump, the walk-swept runs at ground − 22).
## Drops are dew_drop scenes parented here, so each trail is one node in
## the level and the drops bob and free themselves individually.

# The drop scene instanced at every laid-out spot. Compiled when this
# script first loads — in every flow that is after the autoloads
# register (the wonder-flower scene rule).
const DEW_DROP_SCENE := preload("res://scenes/collectibles/dew_drop.tscn")

@export var drop_count := 5
## The run's far end, offset from this node's own position.
@export var end := Vector2(220.0, 0.0)
## true: the drops ride the jump parabola; false: a straight run.
@export var arc := false
## The arc's apex height above the chord's midpoint (up is negative y,
## so a positive lift means a smaller y — the read is "how high").
@export var apex_lift := 60.0


func _ready() -> void:
	for spot in layout_positions(drop_count, end, arc, apex_lift):
		var drop: Area2D = DEW_DROP_SCENE.instantiate()
		add_child(drop)
		drop.position = spot


static func layout_positions(
	count: int, run_end: Vector2, is_arc: bool, lift: float
) -> Array[Vector2]:
	## The closed form, the tests' and audits' own arithmetic: N spots
	## from the node's origin to `run_end`. A run lerps the chord; an arc
	## lifts it by the parabola 4t(1-t) — zero at both ends, peaking at
	## exactly `lift` above the chord's midpoint at t = 0.5 (a jump
	## parabola, the hop arcs' own shape). One drop lands at the spot
	## itself, N at even closed-form steps.
	var spots: Array[Vector2] = []
	if count <= 0:
		return spots
	if count == 1:
		spots.append(run_end * 0.5)
		return spots
	for i in count:
		var t := float(i) / float(count - 1)
		var spot := Vector2(lerpf(0.0, run_end.x, t), lerpf(0.0, run_end.y, t))
		if is_arc:
			spot.y -= lift * 4.0 * t * (1.0 - t)
		spots.append(spot)
	return spots
