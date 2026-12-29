extends SceneTree
## Headless test: project scaffold — the main scene instantiates, all
## eight input actions exist, and the town's painted prop + island scaffold
## assets load from res://. No autoloads yet (they land with the clock and
## case tasks); this suite pins the floor they will stand on.
## Run: godot --headless --path games/detective-shiro --fixed-fps 60
##      -s res://tests/test_scaffold.gd

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# (a) The main scene loads and instantiates cleanly.
	var main: PackedScene = load("res://scenes/main.tscn")
	_check(main != null, "main scene packed resource loads")
	var scene: Node = main.instantiate()
	root.add_child(scene)
	await process_frame
	_check(
		is_instance_valid(scene) and scene.is_inside_tree(), "main scene instantiates into the tree"
	)

	# (b) Every action the slice polls exists — polled input is the
	# determinism contract; a missing action silently reads zero forever.
	for action: String in [
		"move_left",
		"move_right",
		"move_up",
		"move_down",
		"interact",
		"notebook",
		"zoom_out",
		"zoom_in",
	]:
		_check(InputMap.has_action(action), "input action exists: %s" % action)

	# (c) The game's real assets load — the painted prop the town assembles
	# from and the fused island painting for the island zoom layer.
	_check(
		ResourceLoader.exists("res://sprites/town/bakery.png"),
		"painted prop texture is importable (sprites/town/bakery.png)"
	)
	_check(
		ResourceLoader.exists("res://maps/soramachi-map-scaffold.png"),
		"island scaffold painting is importable"
	)
	var scaffold_tex: Texture2D = load("res://maps/soramachi-map-scaffold.png")
	_check(
		scaffold_tex != null and scaffold_tex.get_size().x > 1000.0,
		"scaffold painting reads its pixel size at runtime (never hardcoded)"
	)

	if _failures == 0:
		print("SCAFFOLD PASS")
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
