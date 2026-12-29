extends Node2D
## Level behavior: respawn the player when falling out of the world.

const KILL_Y := 1200.0
const WONDER_FLOWER_SCENE := preload("res://scenes/wonders/wonder_flower.tscn")
const WONDER_FLOWER_SCRIPT := preload("res://scripts/wonder_flower.gd")

var _boulder_spawns: Dictionary = {}
# Round 3: the fall-out/death respawn point — starts at the spawn; the
# checkpoint lanterns move it eastward as they are touched.
var _respawn_point := Vector2.ZERO
# Round 3: every wonder flower at _ready, so death can regrow the picked
# ones — re-acquisition is always possible.
var _flower_snapshots: Dictionary = {}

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
	# Round 3: snapshot every wonder flower (name → position + wonder) so
	# the death flow can regrow the picked ones under the same names.
	for child in get_children():
		if child.get_script() == WONDER_FLOWER_SCRIPT:
			_flower_snapshots[child.name] = {
				"position": child.position,
				"wonder_name": child.wonder_name,
			}
	_respawn_point = _spawn.global_position
	# Round 3: the checkpoint lanterns move the respawn point eastward.
	for lantern in get_tree().get_nodes_in_group("checkpoint"):
		lantern.touched.connect(_on_checkpoint_touched)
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


func _on_checkpoint_touched(respawn: Vector2) -> void:
	# Checkpoints only move the respawn point eastward — re-touching an
	# earlier lantern never moves it back.
	if respawn.x > _respawn_point.x:
		_respawn_point = respawn


func _regrow_flowers() -> void:
	# Death regrows every picked flower — same name, same place, same
	# wonder. Dying costs a moment, never a placement.
	for flower_name in _flower_snapshots:
		if get_node_or_null(NodePath(flower_name)) != null:
			continue
		var snap: Dictionary = _flower_snapshots[flower_name]
		var flower: Area2D = WONDER_FLOWER_SCENE.instantiate()
		flower.name = flower_name
		flower.position = snap["position"]
		flower.wonder_name = snap["wonder_name"]
		add_child(flower)


func _reset_critters() -> void:
	# Death revives every critter at its spawn — fall-outs never do.
	for critter in get_tree().get_nodes_in_group("critter"):
		critter.reset()


func _on_player_died() -> void:
	# The death cinematic: the wonder ends, Lumi fades out, respawns at the
	# checkpoint with full hearts, and fades back in — and the world
	# restores with the input's return. Records, gate progress, and torch
	# progress all survive — dying costs a moment, never the run.
	GameState.end_wonder()
	var visual: Node2D = _player.get_node("LumiVisual")
	var fade_out := create_tween()
	fade_out.tween_property(visual, "modulate:a", 0.0, 0.35)
	await fade_out.finished
	_move_to_respawn()
	GameState.restore_hearts()
	var fade_in := create_tween()
	fade_in.tween_property(visual, "modulate:a", 1.0, 0.35)
	# Input returns when Lumi is fully visible again — reviving mid-fade
	# let the player walk while still fading back in.
	await fade_in.finished
	# The world restores with the return, never in the teleport frame:
	# a bloom reborn there read the player's stale pre-teleport transform
	# at the death spot in its overlap scan, picked itself, and
	# restarted the ended wonder a frame later. By now the respawn has
	# long flushed, and every critter stands at its spawn as the player
	# meets it again.
	_regrow_flowers()
	_reset_critters()
	_player.revive()
