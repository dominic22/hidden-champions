extends Node2D
## Level behavior: respawn the player when falling out of the world.

const KILL_Y := 1200.0

var _boulder_spawns: Dictionary = {}
# Round 3: the fall-out/death respawn point — starts at the spawn; the
# checkpoint lanterns move it eastward as they are touched.
var _respawn_point := Vector2.ZERO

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
	_respawn_point = _spawn.global_position
	GameState.player_died.connect(_on_player_died)


func _physics_process(_delta: float) -> void:
	if _player.global_position.y > KILL_Y and not _player.is_dead and not GameState.is_completed:
		# A fall out of the world costs one heart. Alive, the player returns
		# to the respawn point; dead, the death cinematic takes over.
		_player.fall_out()
		if not _player.is_dead:
			_move_to_respawn()
	for body in _boulder_spawns:
		if is_instance_valid(body) and body.global_position.y > KILL_Y:
			body.global_position = _boulder_spawns[body]
			body.linear_velocity = Vector2.ZERO
			body.angular_velocity = 0.0


func _move_to_respawn() -> void:
	_player.global_position = _respawn_point
	_player.velocity = Vector2.ZERO
	var camera := _player.get_node_or_null(^"Camera2D") as Camera2D
	if camera != null:
		camera.reset_smoothing()


func _on_player_died() -> void:
	# The death cinematic: the wonder ends, Lumi fades out, respawns at the
	# checkpoint with full hearts, and fades back in. Records, gate
	# progress, and torch progress all survive — dying costs a moment,
	# never the run.
	GameState.end_wonder()
	var visual: Node2D = _player.get_node("LumiVisual")
	var fade_out := create_tween()
	fade_out.tween_property(visual, "modulate:a", 0.0, 0.35)
	await fade_out.finished
	_move_to_respawn()
	GameState.restore_hearts()
	var fade_in := create_tween()
	fade_in.tween_property(visual, "modulate:a", 1.0, 0.35)
	_player.revive()
