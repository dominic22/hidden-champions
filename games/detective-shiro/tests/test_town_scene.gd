extends SceneTree
## Headless test: the assembled town slice — instantiation, Y-sort setup,
## prop footprints, content scaling, the unreadable-texture fallback, and
## Shiro stopping at the bakery's footprint.
## Run: godot --headless --path games/detective-shiro --fixed-fps 60
##      -s res://tests/test_town_scene.gd

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# (a) The slice instantiates headless.
	var packed: PackedScene = load("res://scenes/town/soramachi_slice.tscn")
	_check(packed != null, "slice scene loads")
	var town: Node2D = packed.instantiate()
	root.add_child(town)
	await physics_frame
	_check(town.is_inside_tree(), "slice scene instantiates into the tree")

	# (b) Y-sorting is the Godot 4 property on the assembling root.
	_check(
		town.y_sort_enabled == true,
		"slice root has y_sort_enabled == true (Godot 4 property; YSort node does not exist)"
	)

	# (c) Every prop carries a StaticBody2D footprint with a per-instance
	# collision shape sized to its exported footprint.
	var props := get_nodes_in_group("prop")
	_check(props.size() >= 28, "the graybox places at least 28 props (got %d)" % props.size())
	var footprints_ok := true
	var shapes_ok := true
	for prop: Node in props:
		var body := prop.get_node_or_null("Footprint") as StaticBody2D
		if body == null:
			footprints_ok = false
			continue
		var cols := body.get_children().filter(func(c: Node) -> bool: return c is CollisionShape2D)
		var is_solid: bool = prop.get("solid")
		if not is_solid:
			# Decorations (the hanging noren) build no collision at all —
			# Shiro walks under them.
			if cols.size() != 0:
				shapes_ok = false
			continue
		if cols.size() != 1:
			shapes_ok = false
		else:
			var rect: RectangleShape2D = cols[0].shape
			var want: Vector2 = prop.get("footprint")
			if rect == null or rect.size.distance_to(want) > 0.5:
				shapes_ok = false
	_check(footprints_ok, "every prop has a StaticBody2D footprint child")
	_check(shapes_ok, "every footprint has one collision shape matching its export")

	# (d) Content scaling: every prop's painted content lands within ±10%
	# of its target size (height-fit or width-fit).
	var scale_ok := true
	for prop: Node in props:
		var size: Vector2 = prop.call("content_world_size")
		var fit: int = prop.get("fit")
		var want: float = (
			prop.get("target_world_height") if fit == 0 else prop.get("target_world_width")
		)
		var got: float = size.y if fit == 0 else size.x
		if absf(got - want) > want * 0.10:
			scale_ok = false
			push_error("prop %s scales to %.1f, wants %.1f" % [prop.name, got, want])
	_check(scale_ok, "every prop's world content size is within ±10% of its target")

	# (e) The unreadable-texture fallback: cell size × exported fraction,
	# no crash. PlaceholderTexture2D is the engine's own image-less
	# texture (get_image() → null, get_size() → its set size).
	var bakery: Node = town.get_node("Bakery")
	var unreadable := PlaceholderTexture2D.new()
	unreadable.set_size(Vector2(600.0, 433.0))
	var fallback: Rect2 = bakery.call("_used_rect", unreadable)
	_check(
		fallback.size.distance_to(Vector2(600.0, 433.0) * 0.8) < 0.5,
		"unreadable texture falls back to cell size × content fraction"
	)

	# (f) Shiro stops at the bakery footprint: driving north from the
	# lane, the body rests on the footprint's south face without
	# penetrating more than 1 px.
	var shiro: CharacterBody2D = town.get_node("Shiro")
	shiro.position = Vector2(-520.0, 60.0)
	shiro.velocity = Vector2.ZERO
	await physics_frame
	Input.action_press("move_up")
	for i in range(150):
		await physics_frame
		if shiro.position.y <= -77.5:
			break
	Input.action_release("move_up")
	# Bakery ground line at y = -90, footprint south face at y = -90;
	# Shiro's 12 px-tall footprint rests at y = -78.
	_check(
		shiro.position.y >= -79.0 and shiro.position.y <= -72.0,
		"(f) Shiro stops at the bakery footprint (resting y %.2f, want ≈ -78)" % shiro.position.y
	)

	# (g) The Y-sort proxy for "Shiro behind the bakery": standing north
	# of it, his foot origin sorts before the bakery's.
	shiro.position = Vector2(-520.0, -300.0)
	await physics_frame
	_check(
		shiro.position.y < (bakery as Node2D).position.y,
		"(g) north of the bakery, Shiro's foot Y < the bakery's (Y-sort renders him behind)"
	)

	if _failures == 0:
		print("TOWN PASS")
		quit(0)
	else:
		quit(1)


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
