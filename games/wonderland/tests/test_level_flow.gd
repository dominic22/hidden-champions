extends SceneTree
## Headless test: level 01's placements match docs/level-01-design.md — thirteen
## records, the wonder flowers, and the puzzle assemblies in their zones.
## Run: godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_level_flow.gd

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var level: Node2D = load("res://scenes/levels/level_01.tscn").instantiate()
	root.add_child(level)
	await physics_frame

	# The design doc's placements table — exact positions.
	var placements := {
		"Record1": Vector2(400, 415),
		"Record2": Vector2(620, 360),
		"Record3": Vector2(850, 305),
		"Checkpoint1": Vector2(1050, 470),
		"MeadowHop1": Vector2(1225, 450),
		"MeadowHop2": Vector2(1700, 450),
		"Brambles1": Vector2(1400, 490),
		"Brambles2": Vector2(2990, 490),
		"BloomstoneHop": Vector2(2700, 450),
		"Checkpoint2": Vector2(2850, 470),
		"Record4": Vector2(3310, 460),
		"Record5": Vector2(1560, 460),
		"Checkpoint3": Vector2(3650, 470),
		"Record6": Vector2(4199, 291),
		"Crumble1": Vector2(4199, 336),
		"Checkpoint4": Vector2(4445, 470),
		"StrengthFlower": Vector2(1900, 464),
		"EmbersFlower": Vector2(2900, 464),
		"Gatekeeper": Vector2(2150, 0),
		"BloomstonePath": Vector2(2750, 0),
		"EmbersFlower7": Vector2(4380, 464),
		"StrengthFlower7": Vector2(4600, 464),
		"TwinGates": Vector2(4450, 0),
		"Record7": Vector2(5005, 460),
		"Checkpoint5": Vector2(5020, 470),
		"LanternHollow": Vector2(5000, 0),
		"EmbersFlower8a": Vector2(5060, 464),
		"EmbersFlower8b": Vector2(5250, 464),
		"Record8": Vector2(5340, 412),
		"Checkpoint6": Vector2(5600, 470),
		"BrambleField": Vector2(5705, 490),
		"Crumble9": Vector2(5830, 388),
		"Record9": Vector2(5820, 343),
		"WonderGate": Vector2(8340, 400),
		"MeadowMound": Vector2(1445, 500),
		"EastGround2": Vector2(5900, 500),
		"MeadowPlateau": Vector2(6450, 500),
		"BounceFlower1": Vector2(6395, 492),
		"Record10": Vector2(6520, 385),
		"Checkpoint7": Vector2(6000, 470),
		"Checkpoint8": Vector2(6650, 470),
		"BounceFlower2": Vector2(6720, 492),
		"CanopyPlateau1": Vector2(6760, 500),
		"Vine1": Vector2(6935, 280),
		"CanopyPlateau2": Vector2(6970, 500),
		"Record11": Vector2(7020, 392),
		"ChuteRidge": Vector2(7180, 500),
		"Checkpoint9": Vector2(7110, 470),
		"Record12": Vector2(7445, 460),
		"EastGround3": Vector2(7620, 500),
		"Checkpoint10": Vector2(7645, 470),
		"Spitter1": Vector2(7890, 488),
		"LeafLedge1": Vector2(8025, 461),
		"Record13": Vector2(8035, 415),
		"Checkpoint11": Vector2(8125, 470),
		"StoneShelf": Vector2(8190, 450),
		"CrackedWall1": Vector2(8190, 400),
		"StrengthFlower13": Vector2(8255, 464),
	}
	for node_name in placements:
		var node := level.get_node_or_null(NodePath(node_name))
		_check(
			node != null and node.position == placements[node_name],
			"%s sits at the design doc position" % node_name
		)

	# The ferry cannot take an exact placement pin — it is underway from
	# its first physics frame. Its captured origin can: pin the anchor
	# exactly, and the moving position within a frame of sine drift.
	var ferry: AnimatableBody2D = level.get_node("Ferry1")
	_check(
		(
			ferry.origin.distance_to(Vector2(3983, 393)) < 0.5
			and ferry.global_position.distance_to(ferry.origin) < 3.0
		),
		"Ferry1 oscillates from its design doc anchor"
	)

	# The gauntlet elevator cannot take an exact placement pin either —
	# it is underway from its first physics frame. Pin its captured
	# origin exactly, and the moving position within a frame of drift.
	var elevator: AnimatableBody2D = level.get_node("GauntletElevator")
	_check(
		(
			elevator.origin.distance_to(Vector2(5700, 428)) < 0.5
			and elevator.global_position.distance_to(elevator.origin) < 3.0
		),
		"GauntletElevator oscillates from its design doc anchor"
	)

	# The hollow's flyer is underway from its first physics frame too —
	# the lane's absolute phase starts at the load. Pin its captured
	# origin exactly, and the moving position within a frame of drift.
	var flyer: AnimatableBody2D = level.get_node("Flyer1")
	_check(
		(
			flyer.origin.distance_to(Vector2(8015, 405)) < 0.5
			and flyer.global_position.distance_to(flyer.origin) < 3.0
		),
		"Flyer1 rides its lane from its design doc origin"
	)

	# The patrolling critters cannot take exact placement pins — they walk
	# a pixel a frame off their spawns. Pin their first-tick positions:
	# within a whisker of the spawn x, exactly on the resting line.
	var critter_spawns := {
		"Brambling1": 1225.0,
		"Brambling2": 2660.0,
		"Brambling3": 3450.0,
		"Brambling4": 4350.0,
		"Brambling5": 5705.0,
	}
	for critter_name in critter_spawns:
		var critter: CharacterBody2D = level.get_node(critter_name)
		_check(
			(
				absf(critter.position.x - critter_spawns[critter_name]) <= 3.0
				and absf(critter.position.y - 488.0) <= 1.0
			),
			"%s patrols from its design doc spawn" % critter_name
		)

	# The hopper cannot take an exact placement pin either — its cycle
	# starts from the spawn frame. Pin its first-tick position: within
	# a whisker of the spawn x, exactly on the resting line (the pause
	# phase holds the body at its spawn).
	var hopper: CharacterBody2D = level.get_node("Hopper1")
	_check(
		absf(hopper.position.x - 7712.0) <= 3.0 and absf(hopper.position.y - 488.0) <= 1.0,
		"Hopper1 starts its cycle from its design doc spawn"
	)

	# Thirteen records in the level.
	var records := 0
	for child in level.get_children():
		if child is Area2D and child.name.begins_with("Record"):
			records += 1
	_check(records == 13, "thirteen sketchbook pages are placed")

	# Painted hill bands, once delivered, must match the parallax mirror widths.
	if ResourceLoader.exists("res://assets/backdrop/hills_far.png"):
		var far: Texture2D = load("res://assets/backdrop/hills_far.png")
		_check(far.get_width() == 2000, "far hills are exactly 2000 px wide")
	if ResourceLoader.exists("res://assets/backdrop/hills_near.png"):
		var near: Texture2D = load("res://assets/backdrop/hills_near.png")
		_check(near.get_width() == 2200, "near hills are exactly 2200 px wide")

	if _failures == 0:
		print("LEVEL FLOW PASS")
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
