extends SceneTree
## Headless test: the wonder timer starts, emits wonder_started, counts down
## in _process, and emits wonder_ended exactly once when it expires.
## Also: an embers-kind wonder flower grants the embers wonder on overlap.
## Run: godot --headless --path games/wonderland --fixed-fps 60 -s res://tests/test_wonder.gd
## NOTE: resolve autoloads via root.get_node("GameState") — see test_collectibles.gd.

var _started := 0
var _ended := 0
var _failures := 0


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

	_check(active, "wonder starts and emits wonder_started")
	_check(expired, "wonder expires and emits wonder_ended exactly once")

	# An embers flower overlapping the player grants the embers wonder
	# and frees itself (the strength look stays the default in code).
	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	player.position = Vector2(0.0, -300.0)
	var flower: Area2D = load("res://scenes/wonders/wonder_flower.tscn").instantiate()
	flower.wonder_name = &"embers"
	root.add_child(flower)
	flower.position = player.position
	for i in range(5):
		await physics_frame
	var granted: bool = gs.active_wonder == &"embers" and not is_instance_valid(flower)
	_check(granted, "embers flower grants the embers wonder")

	if _failures == 0:
		print("WONDER PASS")
		quit(0)
	else:
		quit(1)


func _on_wonder_started(_wonder: StringName) -> void:
	_started += 1


func _on_wonder_ended() -> void:
	_ended += 1


func _check(ok: bool, msg: String) -> void:
	if ok:
		print("ok - " + msg)
	else:
		_failures += 1
		push_error("FAILED - " + msg)
		print("FAILED - " + msg)
