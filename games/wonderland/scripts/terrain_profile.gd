class_name TerrainProfile
extends Node2D
## The level's whole ground-top control table (round 5): world-space
## x:top_y rows the dressing scripts query so grass, trees and flora sit
## on the rolling terrain instead of the flat base. `ground_top_at`
## smoothsteps between the bracketing rows — C1 continuity, no kink
## snags for feet or dressings — and extrapolates flat past both ends.
## The static `ground_top` is the dressing seam: the level profile's
## answer when a TerrainProfile is in the tree, the flat base (500)
## otherwise, so synthetic scenes without a profile node keep working.
## Round 6's pits: `gaps` (world-x pairs) marks the mouths — inside one,
## `ground_top_at` clamps to the gap's west edge (nothing grows or sits
## over a hole), and the static `is_gap_at` seam answers the dressing
## scripts' one-line skip guard, false everywhere when no profile is in
## the tree.

const FLAT_TOP := 500.0  # the flat base every level ground shares

@export var points: PackedVector2Array
@export var gaps: Array[Vector2] = []

# The dressing seam's lookup — the first profile node to enter the tree.
static var _active: TerrainProfile

var _sorted := PackedVector2Array()


func _ready() -> void:
	_sorted = points.duplicate()
	_sorted.sort()
	if _active == null:
		_active = self


func _exit_tree() -> void:
	# Leaving the tree hands the seam back to the flat fallback.
	if _active == self:
		_active = null


func is_gap(x: float) -> bool:
	# True when world x sits inside one of this profile's gap pairs.
	for gap in gaps:
		if x >= gap.x and x <= gap.y:
			return true
	return false


func ground_top_at(x: float) -> float:
	# The profile's top y at world x — smoothstep between the bracketing
	# rows, flat past either end. Inside a gap the answer clamps to the
	# west edge's top: a mouth has no surface of its own, and the west
	# edge is the approach a walker or dressing last stood on.
	if is_gap(x):
		for gap in gaps:
			if x >= gap.x and x <= gap.y:
				return sample(_sorted, gap.x)
	return sample(_sorted, x)


static func is_gap_at(x: float) -> bool:
	# The dressing scripts' gap seam (round-6 decision 1): the active
	# profile's answer when a TerrainProfile is in the tree, false
	# otherwise — synthetic scenes carry no gaps, so their grass, trees
	# and flora plant everything.
	if _active == null:
		return false
	return _active.is_gap(x)


static func ground_top(x: float) -> float:
	# The dressing scripts' seam: the level profile's answer when a
	# TerrainProfile is in the tree, the flat base otherwise.
	if _active == null:
		return FLAT_TOP
	return _active.ground_top_at(x)


static func sample(table: PackedVector2Array, x: float) -> float:
	# Smoothstep interpolation over a sorted x:top_y table — the one
	# curve the level profile and every hill body sample from.
	if table.is_empty():
		return FLAT_TOP
	if x <= table[0].x:
		return table[0].y
	var last := table[table.size() - 1]
	if x >= last.x:
		return last.y
	for i in range(table.size() - 1):
		var a := table[i]
		var b := table[i + 1]
		if x >= a.x and x <= b.x:
			if b.x <= a.x:
				return a.y  # a degenerate duplicate row — no division by zero
			var t := (x - a.x) / (b.x - a.x)
			t = t * t * (3.0 - 2.0 * t)
			return a.y + (b.y - a.y) * t
	return last.y
