extends Node2D
## Level behavior: respawn the player when falling out of the world.

const KILL_Y := 1200.0

@onready var _spawn: Marker2D = $Spawn
@onready var _player: CharacterBody2D = $Spawn/Player


func _physics_process(_delta: float) -> void:
	if _player.global_position.y > KILL_Y:
		_player.global_position = _spawn.global_position
		_player.velocity = Vector2.ZERO
		var camera := _player.get_node_or_null(^"Camera2D") as Camera2D
		if camera != null:
			camera.reset_smoothing()
