extends SceneTree
## Headless test: wonders are permanent (round 3) — start_wonder activates
## and emits wonder_started; nothing expires on its own (the 2 s wait
## proves the countdown is gone); and picking an embers flower switches the
## active wonder, ending the old one exactly once and freeing the flower.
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

	# (a) The wonder starts.
	gs.start_wonder(&"strength")
	await physics_frame
	_check(
		gs.active_wonder == &"strength" and _started == 1, "wonder starts and emits wonder_started"
	)

	# (b) 120 frames (2 s — far past the old 0.5 s test window): a wonder
	# never expires on its own.
	for i in range(120):
		await physics_frame
	_check(gs.active_wonder == &"strength" and _ended == 0, "wonders never expire on their own")

	# (c) An embers flower overlapping the player switches the active
	# wonder — the old one ends exactly once — and frees the flower.
	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	player.position = Vector2(0.0, -300.0)
	var flower: Area2D = load("res://scenes/wonders/wonder_flower.tscn").instantiate()
	flower.wonder_name = &"embers"
	root.add_child(flower)
	flower.position = player.position
	for i in range(5):
		await physics_frame
	_check(
		gs.active_wonder == &"embers" and not is_instance_valid(flower) and _ended == 1,
		"embers flower switches the active wonder — ends strength exactly once"
	)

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
