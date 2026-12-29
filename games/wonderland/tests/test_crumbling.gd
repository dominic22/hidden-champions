extends SceneTree
## Headless test: crumbling platforms (round 3) — standing starts the
## shake that ends in the ledge giving way and dropping the player, the
## ledge re-forms after its regen window, and a second stand on the
## re-formed ledge starts a fresh crumble cycle.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_crumbling.gd

const GROUND_TOP := 250.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# Ground below — a dropped rider lands on it, never out of the world.
	var ground := StaticBody2D.new()
	ground.position = Vector2(300.0, GROUND_TOP + 50.0)
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(600.0, 100.0)
	shape.shape = rect
	ground.add_child(shape)
	root.add_child(ground)

	var platform: StaticBody2D = (
		load("res://scenes/platforms/crumbling_platform.tscn").instantiate()
	)
	root.add_child(platform)
	platform.position = Vector2(300.0, 200.0)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	player.position = Vector2(60.0, GROUND_TOP - 16.0)

	# _ready — and with it the touch wiring — runs at the first physics
	# frame in the tree, not during add_child: settle before driving the
	# cycle (the moving-platform lesson).
	await physics_frame
	await physics_frame

	# (a) Standing on the ledge starts the shake; after shake_time the
	# collision gives way and the player falls to the ground below — and
	# mid-shake the ledge is still whole. The platform top sits at y 185.
	player.global_position = Vector2(300.0, 169.0)
	player.velocity = Vector2.ZERO
	var intact_mid_shake := false
	var gone := false
	var landed := false
	for i in range(90):
		await physics_frame
		if i == 30 and not platform.is_gone:
			intact_mid_shake = true
		if platform.is_gone:
			gone = true
		if gone and player.is_on_floor() and player.global_position.y > 185.0:
			landed = true
			break
	_check(
		intact_mid_shake and gone and landed,
		"(a) standing shakes the ledge, then it gives way and drops the player"
	)

	# (b) After regen_time the ledge re-forms — the collision comes back
	# and is_gone clears.
	var reformed := false
	for i in range(220):
		await physics_frame
		if not platform.is_gone:
			reformed = true
			break
	_check(reformed, "(b) after the regen window the collision comes back")

	# The re-form finishes its fade-in before a fresh cycle can start —
	# settle past it, then stand on the ledge again.
	for i in range(20):
		await physics_frame

	# (c) A second stand on the re-formed ledge starts a fresh cycle —
	# the player is held by the returned collision, and it crumbles again.
	player.global_position = Vector2(300.0, 169.0)
	player.velocity = Vector2.ZERO
	var stood := false
	var gone_again := false
	for i in range(90):
		await physics_frame
		if not platform.is_gone and player.is_on_floor() and player.global_position.y < 175.0:
			stood = true
		if platform.is_gone:
			gone_again = true
			break
	_check(stood and gone_again, "(c) a second stand starts a fresh crumble cycle")

	if _failures == 0:
		print("CRUMBLING PASS")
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
