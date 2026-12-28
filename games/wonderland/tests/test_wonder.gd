extends SceneTree
## Headless test: the wonder timer starts, emits wonder_started, counts down
## in _process, and emits wonder_ended exactly once when it expires.
## Run: godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_wonder.gd
## NOTE: resolve autoloads via root.get_node("GameState") — see test_collectibles.gd.

var _started := 0
var _ended := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var gs: Node = root.get_node("GameState")
	gs.wonder_started.connect(_on_wonder_started)
	gs.wonder_ended.connect(_on_wonder_ended)

	gs.start_wonder(&"strength", 0.5)
	await physics_frame
	var active: bool = gs.active_wonder == &"strength" and _started == 1

	for i in range(40):  # 0.66 s at fixed 60 fps
		await physics_frame
	var expired: bool = gs.active_wonder == &"" and _ended == 1

	if active and expired:
		print("WONDER PASS")
		quit(0)
	else:
		print(
			(
				"FAILED - active=%s started=%d expired=%s ended=%d"
				% [active, _started, expired, _ended]
			)
		)
		quit(1)


func _on_wonder_started(_wonder: StringName) -> void:
	_started += 1


func _on_wonder_ended() -> void:
	_ended += 1
