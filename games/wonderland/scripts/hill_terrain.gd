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
## Round 6 carves pits: `gaps` (local x pairs, node-anchored like
## chute_spans) splits the one body into one closed polygon per
## sub-span — the gap between sub-spans is open all the way down (a
## concave polygon collides on its segments only, and no segment crosses
## the mouth), so a fall is the existing KILL_Y flow.

const PROFILE := preload("res://scripts/terrain_profile.gd")
const VISUAL := preload("res://scripts/terrain_visual.gd")
const SAMPLE_STEP := 8.0  # collision sampling density along the profile

@export var profile: PackedVector2Array
@export var chute_spans: Array[Vector2] = []
@export var gaps: Array[Vector2] = []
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


func is_gap(world_x: float) -> bool:
	# True when world x sits inside one of the node-anchored gap pairs —
	# the same seam shape as is_chute, asked by the paint (which ends a
	# sub-span's ribbon at the lip) and by the tests.
	var local_x := world_x - global_position.x
	for span in gaps:
		if local_x >= span.x and local_x <= span.y:
			return true
	return false


func _sub_spans() -> Array[Vector2]:
	# The profile span cut at the gaps: west/east pairs of the sub-spans,
	# west→east. Gaps are clipped to the profile span, overlapping gaps
	# merge, and a gap clear of the span is ignored — a degenerate gap
	# (zero width after clipping) cannot exist because it would leave a
	# zero-width sub-span that samples into a line.
	var west := _sorted[0].x
	var east := _sorted[_sorted.size() - 1].x
	var cuts: Array[Vector2] = []
	for gap in gaps:
		var a := maxf(gap.x, west)
		var b := minf(gap.y, east)
		if b - a <= 0.001:
			continue
		# Merge into any overlapping/abutting cut — touching gaps are one
		# hole, never a sliver sub-span between them.
		var merged := false
		for i in range(cuts.size()):
			if a <= cuts[i].y + 0.001 and b >= cuts[i].x - 0.001:
				cuts[i] = Vector2(minf(cuts[i].x, a), maxf(cuts[i].y, b))
				merged = true
				break
		if not merged:
			cuts.append(Vector2(a, b))
	cuts.sort()
	var spans: Array[Vector2] = []
	var cursor := west
	for cut in cuts:
		if cut.x - cursor > 0.001:
			spans.append(Vector2(cursor, cut.x))
		cursor = cut.y
	if east - cursor > 0.001:
		spans.append(Vector2(cursor, east))
	return spans


func ground_top_at(world_x: float) -> float:
	# The hill's own top y at world x — its local profile sampled and
	# mapped back to world space. A hill never consults a
	# TerrainProfile node: the exported profile is its whole truth, so
	# hills work standalone in synthetic scenes.
	if _sorted.is_empty():
		return global_position.y  # no rows — answer the anchor's own level
	return global_position.y + PROFILE.sample(_sorted, world_x - global_position.x)


func top_spans(step := 6.0) -> Array:
	# The paint seam (round-6 decision 1): the profile resampled west→east
	# into local (x, top_y) pairs every `step` px — one run per sub-span,
	# the same smoothstep sampler the collision body uses, so paint ≡
	# collision by construction. The slope mode loops one ribbon per run:
	# nothing is ever painted across a gap mouth. With no gaps the answer
	# is the single continuous run top_samples answered.
	var runs: Array = []
	if _sorted.size() < 2:
		return runs
	for span in _sub_spans():
		var run := PackedVector2Array()
		var steps := maxi(2, ceili((span.y - span.x) / step))
		for i in range(steps + 1):
			var x := span.x + (span.y - span.x) * float(i) / float(steps)
			run.append(Vector2(x, PROFILE.sample(_sorted, x)))
		runs.append(run)
	return runs


func _build_body() -> void:
	# One closed concave polygon per sub-span (round-6 decision 1): the
	# sampled top from the sub-span's west end to its east end, then
	# straight down to `base_depth` under that sub-span's lowest top and
	# back — each side wall at a gap is the pit's 90° face, and the only
	# horizontal segment anywhere is the buried base under its own
	# sub-span, never across a mouth. The gap between sub-spans is open
	# to KILL_Y: a concave polygon collides on its segments only, and no
	# segment enters the mouth. With no gaps this is exactly the former
	# one continuous body.
	if _sorted.size() < 2:
		return
	for span in _sub_spans():
		var steps := maxi(1, ceili((span.y - span.x) / SAMPLE_STEP))
		var outline := PackedVector2Array()
		var lowest := -INF
		for i in range(steps + 1):
			var x := span.x + (span.y - span.x) * float(i) / float(steps)
			var y := PROFILE.sample(_sorted, x)
			lowest = maxf(lowest, y)
			outline.append(Vector2(x, y))
		var bottom := lowest + base_depth
		outline.append(Vector2(span.y, bottom))
		outline.append(Vector2(span.x, bottom))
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
