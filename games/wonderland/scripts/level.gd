extends Node2D
## Level behavior: respawn the player when falling out of the world.

const KILL_Y := 1200.0

var _boulder_spawns: Dictionary = {}

@onready var _spawn: Marker2D = $Spawn
@onready var _player: CharacterBody2D = $Spawn/Player


func _ready() -> void:
	# Boulders can be pushed off cliffs — remember where they started.
	for body in get_tree().get_nodes_in_group("boulder"):
		_boulder_spawns[body] = body.global_position
	# The scene is the single source of the records total — count the
	# placed records so the overlay reports "x/total" without a hardcoded 5.
	GameState.records_total = 0
	for child in get_children():
		if child is Area2D and child.name.begins_with("Record"):
			GameState.records_total += 1


func _physics_process(_delta: float) -> void:
	if _player.global_position.y > KILL_Y:
		_player.global_position = _spawn.global_position
		_player.velocity = Vector2.ZERO
		var camera := _player.get_node_or_null(^"Camera2D") as Camera2D
		if camera != null:
			camera.reset_smoothing()
	for body in _boulder_spawns:
		if is_instance_valid(body) and body.global_position.y > KILL_Y:
			body.global_position = _boulder_spawns[body]
			body.linear_velocity = Vector2.ZERO
			body.angular_velocity = 0.0
