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

const FLAT_TOP := 500.0  # the flat base every level ground shares

@export var points: PackedVector2Array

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


func ground_top_at(x: float) -> float:
	# The profile's top y at world x — smoothstep between the bracketing
	# rows, flat past either end.
	return sample(_sorted, x)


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
