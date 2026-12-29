extends SceneTree
## Headless test: map v0's design contract (design/map/design.md) — every
## palette constant equals its §3 hex/alpha, the TownGround placement
## exports land verbatim in the scene (§4.1), the §5 composition retune is
## pinned where prior tasks do not own it, and the ground painter is
## deterministic (§4.2/§6). The headless dummy driver reports no draw
## calls, so the drawn-twice check takes its computed-layout form: two
## fresh TownGround instances must produce identical layout data, plus
## source pins that the painter has no engine-RNG calls and redraws only
## in static setup.
## Run: godot --headless --path games/detective-shiro --fixed-fps 60
##      --quit-after 900 -s res://tests/test_map_design.gd

const PAL := preload("res://scripts/palette.gd")
const GROUND := preload("res://scripts/town/town_ground.gd")

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# (a) §3: every palette constant equals its design value exactly —
	# hex parsed independently here, so a retuned constant fails the pin.
	for row: Array in [
		["PAVING", "A89B8D", 1.0, PAL.PAVING],
		["PAVING_LIGHT", "C4B5A5", 1.0, PAL.PAVING_LIGHT],
		["PAVING_SHADE", "7A6E63", 1.0, PAL.PAVING_SHADE],
		["PLAZA_STONE", "BDB29E", 1.0, PAL.PLAZA_STONE],
		["GRASS", "6DA35B", 1.0, PAL.GRASS],
		["GRASS_DEEP", "4A7A3E", 1.0, PAL.GRASS_DEEP],
		["CLIFF", "6E6357", 1.0, PAL.CLIFF],
		["CLIFF_SHADE", "5A5147", 1.0, PAL.CLIFF_SHADE],
		["WOOD", "7A5233", 1.0, PAL.WOOD],
		["PLASTER", "D4C5B2", 1.0, PAL.PLASTER],
		["ROOF_INDIGO", "2B2F34", 1.0, PAL.ROOF_INDIGO],
		["WATER", "4CA8C2", 1.0, PAL.WATER],
		["CLOUD_CREAM_LIGHT", "F1E8DD", 1.0, PAL.CLOUD_CREAM_LIGHT],
		["CLOUD_CREAM_SHADE", "D6CFC3", 1.0, PAL.CLOUD_CREAM_SHADE],
		["CLOUD_BLUE", "AEC7D6", 1.0, PAL.CLOUD_BLUE],
		["HAZE_CREAM", "EAE0D2", 1.0, PAL.HAZE_CREAM],
		["LANTERN_GLOW", "E8C84A", 1.0, PAL.LANTERN_GLOW],
		["TINT_DAWN", "F6B08A", 0.25, PAL.TINT_DAWN],
		["TINT_MORNING", "FFF4DC", 0.06, PAL.TINT_MORNING],
		["TINT_NOON", "FFFFFF", 0.00, PAL.TINT_NOON],
		["TINT_AFTERNOON", "FFE2AE", 0.10, PAL.TINT_AFTERNOON],
		["TINT_EVENING", "ED9C4A", 0.26, PAL.TINT_EVENING],
		["TINT_NIGHT", "1E2440", 0.45, PAL.TINT_NIGHT],
	]:
		_check(row[3] == _col(row[1], row[2]), "%s == #%s @ α %.2f (§3)" % [row[0], row[1], row[2]])

	# (b) §4.1: the scene's TownGround carries the placement exports
	# verbatim, under every prop (z-index outranks Y-sort).
	var packed: PackedScene = load("res://scenes/town/soramachi_slice.tscn")
	_check(packed != null, "slice scene loads")
	var town_a: Node2D = packed.instantiate()
	root.add_child(town_a)
	await physics_frame
	var ground_a: Node2D = town_a.get_node("TownGround")
	_check(ground_a != null, "slice has a TownGround node")
	_check(ground_a.z_index == -10, "TownGround z_index == -10 (§4.1)")
	_check(ground_a.y_sort_enabled == false, "TownGround y_sort_enabled == false (§4.1)")
	_check(ground_a.world_rect == Rect2(-870, -830, 2320, 1560), "world_rect verbatim (§4.1)")
	_check(
		(
			ground_a.lane_points
			== PackedVector2Array(
				[
					Vector2(-870, -14),
					Vector2(-520, 4),
					Vector2(-180, 22),
					Vector2(160, -4),
					Vector2(500, 16),
					Vector2(810, 62),
				]
			)
		),
		"lane_points verbatim (§4.1)"
	)
	_check(ground_a.lane_half_width == 140.0, "lane_half_width == 140 (§4.1)")
	_check(ground_a.plaza_rect == Rect2(810, 30, 540, 520), "plaza_rect verbatim (§4.1)")
	_check(ground_a.rim_rect == Rect2(-870, 560, 2320, 170), "rim_rect verbatim (§4.1)")
	_check(ground_a.haze_rect == Rect2(-870, 650, 2320, 240), "haze_rect verbatim (§4.1)")
	_check(ground_a.cell == 128.0, "cell == 128 (§4.1)")

	# (c) §5 composition retune: the lane-occlusion fix (short foreground
	# machiya south of the cobble), the frozen bakery column, the rehung
	# noren, the rim rail trio, and the walkable rim edge. The street camera
	# offset (0, -240) is deliberately not pinned to the FollowCamera node —
	# task 5 replaces that camera and inherits the offset as its street
	# preset (§2/§12).
	var machiya: Node2D = town_a.get_node("Machiya")
	var machiya_fp: Vector2 = machiya.get("footprint")
	_check(
		(
			machiya.position == Vector2(-350, 380)
			and float(machiya.get("target_world_height")) == 240.0
			and machiya_fp == Vector2(200, 90)
		),
		"Machiya retuned: (-350, 380), h 240, fp (200, 90) (§5 row 5)"
	)
	var machiya_south: Node2D = town_a.get_node("MachiyaSouth")
	var machiya_south_fp: Vector2 = machiya_south.get("footprint")
	_check(
		(
			machiya_south.position == Vector2(290, 380)
			and float(machiya_south.get("target_world_height")) == 240.0
			and machiya_south_fp == Vector2(200, 90)
		),
		"MachiyaSouth retuned: (290, 380), h 240, fp (200, 90) (§5 row 6)"
	)
	var noren: Node2D = town_a.get_node("NorenBread")
	_check(
		(
			noren.position == Vector2(-520, -70)
			and bool(noren.get("solid")) == false
			and float(noren.get("target_world_height")) == 90.0
		),
		"NorenBread rehung at (-520, -70), still non-solid (§5 row 7)"
	)
	var bakery: Node2D = town_a.get_node("Bakery")
	var bakery_fp: Vector2 = bakery.get("footprint")
	_check(
		bakery.position == Vector2(-520, -90) and bakery_fp == Vector2(220, 90),
		"Bakery frozen at (-520, -90), fp (220, 90) (§5 row 1; town suite (f))"
	)
	_check(
		town_a.get_node("BorderSouth").position == Vector2(290, 600),
		"BorderSouth at y 600 — the walkable rim ends at the grass lip (§5 row 35)"
	)
	var rail_west: Node2D = town_a.get_node("RopeRailWest")
	var rail_west_fp: Vector2 = rail_west.get("footprint")
	_check(
		(
			rail_west.position == Vector2(-660, 560)
			and int(rail_west.get("fit")) == 1
			and float(rail_west.get("target_world_width")) == 420.0
			and rail_west_fp == Vector2(400, 20)
		),
		"RopeRailWest added: (-660, 560), width-fit 420, fp (400, 20) (§5 row 32)"
	)
	var rail_east: Node2D = town_a.get_node("RopeRailEast")
	var rail_east_fp: Vector2 = rail_east.get("footprint")
	_check(
		(
			rail_east.position == Vector2(1160, 560)
			and int(rail_east.get("fit")) == 1
			and float(rail_east.get("target_world_width")) == 560.0
			and rail_east_fp == Vector2(540, 20)
		),
		"RopeRailEast added: (1160, 560), width-fit 560, fp (540, 20) (§5 row 33)"
	)

	# (d) Determinism (§4.2): probe the driver's draw-call accounting first.
	# Under the headless dummy rasterizer it reads 0, so the drawn-twice
	# check falls to the computed-layout form — two fresh instances with
	# identical exports produce identical layout data.
	var draws := _draw_calls()
	print("probe - headless frame draw calls: %d" % draws)
	var town_b: Node2D = packed.instantiate()
	root.add_child(town_b)
	await physics_frame
	var ground_b: Node2D = town_b.get_node("TownGround")
	var data_a: Array = ground_a.call("layout_data")
	var data_b: Array = ground_b.call("layout_data")
	_check(
		data_a.size() > 0 and data_a == data_b,
		"two fresh TownGround instances paint identical layouts (%d prims)" % data_a.size()
	)
	if draws > 0:
		# Live driver: the same static scene reports identical frame
		# draw-command counts two frames apart (both grounds painted in
		# both frames).
		var c1 := _draw_calls()
		await process_frame
		var c2 := _draw_calls()
		_check(c1 == c2 and c1 > 0, "identical frame draw-command counts across frames (%d)" % c1)
		print("probe - determinism form: live frame draw-command counts")
	else:
		print("probe - determinism form: computed layout data + source pins")
	# The AO pass covers every solid prop of the slice (§6): two stacked
	# ellipses each, in tree order.
	var ao_records := 0
	for p: Dictionary in data_a:
		if p["k"] == GROUND.Kind.AO:
			ao_records += 1
	var solid := 0
	for prop: Node in get_nodes_in_group("prop"):
		if prop.owner == town_a and bool(prop.get("solid")):
			solid += 1
	_check(
		solid > 0 and ao_records == solid * 2,
		"contact AO under every solid prop (§6): %d ellipses for %d props" % [ao_records, solid]
	)

	# (e) Source pins (the determinism house rule): no engine RNG in the
	# painters, and the ground redraws only in static setup.
	var ground_code := _strip_comments(
		FileAccess.get_file_as_string("res://scripts/town/town_ground.gd")
	)
	_source_pins(ground_code, "town_ground.gd")
	_check(
		ground_code.split("queue_redraw").size() == 2,
		"town_ground.gd calls queue_redraw once, in static setup (§4.2)"
	)
	var cloud_code := _strip_comments(
		FileAccess.get_file_as_string("res://scripts/town/cloud_sea.gd")
	)
	_source_pins(cloud_code, "cloud_sea.gd")
	_check(
		cloud_code.contains("Palette.CLOUD_CREAM_LIGHT"),
		"cloud_sea.gd takes its colors from the Palette constants (§7)"
	)

	# (f) §7 cloud-sea architecture: two depth banks on the §7 motion
	# scales, drifting at the §7 rate.
	var sea: ParallaxBackground = town_a.get_node("CloudSea")
	var layers: Array = sea.get_children().filter(
		func(child: Node) -> bool: return child is ParallaxLayer
	)
	_check(layers.size() == 2, "cloud sea has two parallax depth banks (§7)")
	_check(
		(layers[0] as ParallaxLayer).motion_scale == Vector2(0.08, 0.04),
		"near bank motion_scale (0.08, 0.04) (§7)"
	)
	_check(
		(layers[1] as ParallaxLayer).motion_scale == Vector2(0.05, 0.02),
		"far bank motion_scale (0.05, 0.02) (§7)"
	)
	_check(absf(float(sea.get("drift_speed")) - 6.0) < 0.001, "cloud drift 6 px/s (§7)")

	if _failures == 0:
		print("MAP DESIGN PASS")
		quit(0)
	else:
		quit(1)


func _source_pins(code: String, file_name: String) -> void:
	for token: String in [
		"randf(", "randi(", "randfn(", "rand_range(", "randf_range(", "randi_range(", "randomize("
	]:
		_check(
			not code.contains(token),
			"%s has no %s call (determinism house rule)" % [file_name, token]
		)


func _strip_comments(source: String) -> String:
	var lines := PackedStringArray()
	for line: String in source.split("\n"):
		var cut := line.find("#")
		lines.append(line.substr(0, cut) if cut >= 0 else line)
	return "\n".join(lines)


func _col(hex: String, alpha: float) -> Color:
	return Color(
		float(int(hex.substr(0, 2).hex_to_int())) / 255.0,
		float(int(hex.substr(2, 2).hex_to_int())) / 255.0,
		float(int(hex.substr(4, 2).hex_to_int())) / 255.0,
		alpha
	)


func _draw_calls() -> int:
	# Headless probe of the frame's draw-command count. The rendering-info
	# API has moved shape across 4.x (int vs Dictionary) — handle both.
	var info: Variant = RenderingServer.get_rendering_info(
		RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME
	)
	if typeof(info) == TYPE_DICTIONARY:
		for key: String in info as Dictionary:
			if key.contains("draw_call"):
				return int((info as Dictionary)[key])
		return 0
	return int(info)


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
