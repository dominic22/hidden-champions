class_name HillTerrain
extends StaticBody2D
## One hill, ridge or chute of round 5's rolling terrain: a const
## profile — node-anchored x:top_y rows — sampled every ~8 px into ONE
## continuous ConcavePolygonShape2D whose body closes `base_depth` under
## the lowest top, additive terrain that overlaps the flat base the way
## the level's ground pairs already do (no abutment seam, no pit).
## Walkable faces stay under floor_max_angle by authoring; steeper flanks
## are honestly walls — the capsule slides off them, which is what makes
## the bounce flowers required. `chute_spans` (local x pairs) marks the
## stretches that behave as chute roads. The painterly slope paint is
## terrain_visual's: `_ready` appends the visual child (the design's
## task-4 wiring — no scene-file edits; synthetic scenes get it for free).

const PROFILE := preload("res://scripts/terrain_profile.gd")
const VISUAL := preload("res://scripts/terrain_visual.gd")
const SAMPLE_STEP := 8.0  # collision sampling density along the profile

@export var profile: PackedVector2Array
@export var chute_spans: Array[Vector2] = []
@export var base_depth := 60.0

var _sorted := PackedVector2Array()


func _ready() -> void:
	add_to_group(&"terrain")
	_sorted = profile.duplicate()
	_sorted.sort()
	_build_body()
	_host_visual()


func is_chute(world_x: float) -> bool:
	# True when world x sits inside one of the node-anchored chute spans —
	# the player's chute seam asks its floor collider exactly this.
	var local_x := world_x - global_position.x
	for span in chute_spans:
		if local_x >= span.x and local_x <= span.y:
			return true
	return false


func ground_top_at(world_x: float) -> float:
	# The hill's own top y at world x — its local profile sampled and
	# mapped back to world space. A hill never consults a
	# TerrainProfile node: the exported profile is its whole truth, so
	# hills work standalone in synthetic scenes.
	if _sorted.is_empty():
		return global_position.y  # no rows — answer the anchor's own level
	return global_position.y + PROFILE.sample(_sorted, world_x - global_position.x)


func top_samples(step := 6.0) -> PackedVector2Array:
	# The paint seam (round-5 design §3.1): the profile resampled
	# west→east into local (x, top_y) pairs every `step` px — the same
	# smoothstep sampler the collision body uses, so paint ≡ collision
	# by construction. The slope mode's only input from this node.
	var out := PackedVector2Array()
	if _sorted.size() < 2:
		return out
	var west := _sorted[0].x
	var east := _sorted[_sorted.size() - 1].x
	if east <= west:
		return out
	var steps := maxi(2, ceili((east - west) / step))
	for i in range(steps + 1):
		var x := west + (east - west) * float(i) / float(steps)
		out.append(Vector2(x, PROFILE.sample(_sorted, x)))
	return out


func _build_body() -> void:
	# One continuous concave polygon: the sampled top from the west foot
	# to the east foot, then straight down to `base_depth` under the
	# lowest top and back — a closed outline whose side walls bury
	# themselves in whatever ground lies below.
	if _sorted.size() < 2:
		return
	var west := _sorted[0].x
	var east := _sorted[_sorted.size() - 1].x
	if east <= west:
		return
	var steps := maxi(1, ceili((east - west) / SAMPLE_STEP))
	var outline := PackedVector2Array()
	var lowest := -INF
	for i in range(steps + 1):
		var x := west + (east - west) * float(i) / float(steps)
		var y := PROFILE.sample(_sorted, x)
		lowest = maxf(lowest, y)
		outline.append(Vector2(x, y))
	var bottom := lowest + base_depth
	outline.append(Vector2(east, bottom))
	outline.append(Vector2(west, bottom))
	# ConcavePolygonShape2D.segments is explicit point PAIRS — every two
	# entries are one segment — so emit the closed outline as chained
	# pairs (the last pair closes back onto the first top sample).
	var segments := PackedVector2Array()
	for i in range(outline.size()):
		segments.append(outline[i])
		segments.append(outline[(i + 1) % outline.size()])
	var shape := ConcavePolygonShape2D.new()
	shape.segments = segments
	var collider := CollisionShape2D.new()
	collider.shape = shape
	add_child(collider)


func _host_visual() -> void:
	# The painterly slope paint rides as an appended child, after the
	# collider (round-5 design §3.1) — hills render nothing without it.
	var visual: Node2D = VISUAL.new()
	visual.name = "TerrainVisual"
	add_child(visual)
