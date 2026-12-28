extends SceneTree
## Headless test: vinyl pickup increments GameState, frees the record, updates the HUD.
## Run: godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_collectibles.gd
## NOTE: `-s` scripts compile before autoload globals register — resolve
## autoloads at runtime via root.get_node("GameState"), never a bare identifier.


func _initialize() -> void:
	await _run()


func _run() -> void:
	var main: Node2D = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")
	var player: CharacterBody2D = main.get_node("Level01/Spawn/Player")

	var record: Area2D = load("res://scenes/collectibles/vinyl_record.tscn").instantiate()
	main.get_node("Level01").add_child(record)
	record.global_position = player.global_position + Vector2(0.0, -5.0)
	for i in range(5):
		await physics_frame

	var collected: bool = gs.records == 1
	var freed: bool = not is_instance_valid(record)
	var label: Label = main.get_node("HUD/RecordLabel")
	var label_ok: bool = "1" in label.text

	if collected and freed and label_ok:
		print("COLLECTIBLES PASS")
		quit(0)
	else:
		print("FAILED - collected=%s freed=%s label=%s" % [collected, freed, label.text])
		quit(1)
