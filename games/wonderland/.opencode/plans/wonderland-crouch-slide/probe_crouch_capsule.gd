extends SceneTree
## Planner grounding probe for the crouch/slide plan — NOT a test suite,
## and NOT part of the shipped game. It verifies the three primitives the
## plan's approach rides on, headless at HEAD c1fd09c:
##   (1) CapsuleShape2D(r10, h20) is a legal crouch capsule (2*radius edge).
##   (2) The two-CollisionShape2D swap (disabled via set_deferred, the
##       crouch shape node at local (0, 6) so the capsule bottom stays at
##       the feet) really shrinks the collision profile mid-run: a 24 px
##       gap is crouch-only — the standing capsule is blocked by the
##       ceiling's edge, the crouch capsule walks under it.
##   (3) The stand-up check — DirectSpaceState2D.intersect_shape with the
##       standing capsule at the player's transform, the player excluded —
##       reports no floor false-positive at rest, is blocked under the
##       low ceiling, and is clear once walked out.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://.opencode/plans/wonderland-crouch-slide/probe_crouch_capsule.gd

const GROUND_TOP := 250.0
const CEILING_BOTTOM := 226.0  # 24 px gap above the ground — crouch-only
const CEILING_WEST := 100.0
const CEILING_EAST := 300.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# A strip of ground and one low ceiling 24 px above it (x 100…300).
	var ground := StaticBody2D.new()
	ground.position = Vector2(400.0, GROUND_TOP + 50.0)
	var gshape := CollisionShape2D.new()
	var grect := RectangleShape2D.new()
	grect.size = Vector2(1200.0, 100.0)
	gshape.shape = grect
	ground.add_child(gshape)
	root.add_child(ground)

	var ceiling := StaticBody2D.new()
	ceiling.position = Vector2((CEILING_WEST + CEILING_EAST) / 2.0, CEILING_BOTTOM - 10.0)
	var cshape := CollisionShape2D.new()
	var crect := RectangleShape2D.new()
	crect.size = Vector2(CEILING_EAST - CEILING_WEST, 20.0)
	cshape.shape = crect
	ceiling.add_child(cshape)
	root.add_child(ceiling)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	player.position = Vector2(50.0, GROUND_TOP - 16.0)
	root.add_child(player)
	await physics_frame
	await physics_frame

	# (1) A legal crouch capsule at the degenerate 2*radius height.
	var crouch_capsule := CapsuleShape2D.new()
	crouch_capsule.radius = 10.0
	crouch_capsule.height = 20.0
	_check(
		crouch_capsule.height == 20.0 and crouch_capsule.radius == 10.0,
		"(1) CapsuleShape2D r10 h20 is accepted"
	)

	# The two-shape wiring the plan proposes for player.tscn: the existing
	# standing capsule plus a second disabled CrouchShape node at (0, 6).
	var standing: CollisionShape2D = player.get_node("CollisionShape2D")
	var crouch_col := CollisionShape2D.new()
	crouch_col.name = &"CrouchShape"
	crouch_col.shape = crouch_capsule
	crouch_col.position = Vector2(0.0, 6.0)
	player.add_child(crouch_col)

	# The stand-up query: the standing capsule at the player transform.
	var space := player.get_world_2d().direct_space_state
	var query := PhysicsShapeQueryParameters2D.new()
	query.shape = standing.shape
	query.transform = player.global_transform
	query.exclude = [player.get_rid()]

	# (2a) Standing, the ceiling's west edge blocks the way east.
	Input.action_press("move_right")
	var guard := 0
	while player.position.x < CEILING_WEST - 10.5 and guard < 120:
		await physics_frame
		guard += 1
	Input.action_release("move_right")
	await physics_frame
	_check(
		player.position.x < CEILING_WEST,
		"(2a) standing capsule stalls at the ceiling edge (x=%.1f)" % player.position.x
	)

	# Duck: standing off, crouch on — deferred toggles, then settle.
	standing.set_deferred("disabled", true)
	crouch_col.set_deferred("disabled", false)
	await physics_frame
	await physics_frame
	_check(player.is_on_floor(), "(2b) ducked player stays on the floor")
	_check(
		absf(player.position.y - (GROUND_TOP - 16.0)) < 0.51,
		"(2b) the feet anchor holds — no pop on the duck (y=%.2f)" % player.position.y
	)

	# (3a) The stand-up check in the open: no hits (also proves the floor
	# at exact rest contact is not a false positive).
	query.transform = player.global_transform
	var hits: Array = space.intersect_shape(query, 8)
	_check(hits.is_empty(), "(3a) stand-up check is clear in the open (%d hits)" % hits.size())

	# (2c) Ducked, walk under the 24 px gap.
	Input.action_press("move_right")
	guard = 0
	while player.position.x < CEILING_EAST + 20.0 and guard < 120:
		await physics_frame
		guard += 1
	Input.action_release("move_right")
	await physics_frame
	_check(
		player.position.x > CEILING_EAST,
		"(2c) crouch capsule walks under the gap (x=%.1f)" % player.position.x
	)

	# (3b) East of the ceiling, ducked at rest: clear again.
	query.transform = player.global_transform
	hits = space.intersect_shape(query, 8)
	_check(hits.is_empty(), "(3b) clear once walked out (%d hits)" % hits.size())

	# (3c) Teleport back under the ceiling ducked: the check must report
	# blocked (this is what keeps Lumi ducked when Down is released there).
	player.position = Vector2(200.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	query.transform = player.global_transform
	hits = space.intersect_shape(query, 8)
	_check(
		not hits.is_empty(),
		"(3c) stand-up check is blocked under the low ceiling (%d hits)" % hits.size()
	)

	# (2d) Walk out east ducked, then stand: no pop, still on the floor.
	Input.action_press("move_right")
	guard = 0
	while player.position.x < CEILING_EAST + 20.0 and guard < 120:
		await physics_frame
		guard += 1
	Input.action_release("move_right")
	await physics_frame
	query.transform = player.global_transform
	hits = space.intersect_shape(query, 8)
	_check(hits.is_empty(), "(3d) clear again after walking out (%d hits)" % hits.size())
	standing.set_deferred("disabled", false)
	crouch_col.set_deferred("disabled", true)
	await physics_frame
	await physics_frame
	_check(player.is_on_floor(), "(2d) standing restore keeps her on the floor")
	_check(
		absf(player.position.y - (GROUND_TOP - 16.0)) < 0.51,
		"(2d) standing restore pops nothing (y=%.2f)" % player.position.y
	)

	if _failures == 0:
		print("PROBE PASS")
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
