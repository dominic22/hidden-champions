extends SceneTree
## Headless test for level_01: respawn below KILL_Y returns the player to spawn.
## Run: godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_level.gd

const LEVEL_SCENE := "res://scenes/levels/level_01.tscn"


func _initialize() -> void:
	await _run()


func _run() -> void:
	var level: Node2D = load(LEVEL_SCENE).instantiate()
	root.add_child(level)
	var player: CharacterBody2D = level.get_node("Spawn/Player")
	var spawn := player.global_position

	# Let the player settle onto the ground first.
	var settled := false
	for i in range(30):
		await physics_frame
		if player.is_on_floor():
			settled = true
			break
	if not settled:
		print("FAILED - player never reached the ground")
		quit(1)
		return

	# Drop below KILL_Y: the level must teleport the player back to spawn.
	player.global_position = Vector2(spawn.x, 1300.0)
	for i in range(5):
		await physics_frame

	var back_at_spawn := player.global_position.distance_to(spawn) < 5.0
	var velocity_zeroed := player.velocity == Vector2.ZERO
	if back_at_spawn and velocity_zeroed:
		print("LEVEL PASS")
		quit(0)
	else:
		print(
			"FAILED - respawn position=%s velocity=%s" % [player.global_position, player.velocity]
		)
		quit(1)
