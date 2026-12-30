extends SceneTree
## Headless test: the completion overlay — hidden during the run, shown with
## the run time and record count (out of the scene-counted total) when the
## Wonder Gate completes the level, the clock frozen at completion, and the
## fresh scene re-counting the records total on restart.
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_completion.gd

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var main: Node2D = load("res://scenes/main.tscn").instantiate()
	root.add_child(main)
	current_scene = main
	await physics_frame
	await physics_frame

	var gs: Node = root.get_node("GameState")
	var overlay: CanvasLayer = main.get_node("CompletionOverlay")
	var player: CharacterBody2D = main.get_node("Level01/Spawn/Player")

	# Round 3: cost a heart up front so the restart's hearts reset is a
	# real assertion, not a tautology (the knockback never touches the
	# teleports below).
	player.take_damage(player.global_position.x + 50.0)

	# (a) The overlay stays hidden during the run.
	_check(not overlay.visible, "(a) the overlay is hidden during the run")

	# Collect two records and let the run clock tick.
	gs.collect_record()
	gs.collect_record()
	for i in range(30):
		await physics_frame

	# Run east through the Wonder Gate — the round-6 corridor teleport:
	# the gate stands at the Sunken Hollow's mouth (8340, band 8320–8360),
	# and the corridor flat carries the sprint into its band.
	player.global_position = Vector2(8280.0, 484.0)
	player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("move_right")
	for i in range(90):
		if gs.is_completed:
			break
		await physics_frame
	Input.action_release("move_right")
	_check(gs.is_completed, "(b) the Wonder Gate completes the level")

	# (b) The overlay shows with the frozen run time and the record count.
	var time_label: Label = overlay.get_node("Center/VBox/TimeLabel")
	var records_label: Label = overlay.get_node("Center/VBox/RecordsLabel")
	var frozen: float = gs.run_time
	_check(overlay.visible, "(b) the overlay shows on completion")
	_check(
		time_label.text == "Time: %.1fs" % frozen and frozen > 0.0,
		"(b) the run time is shown: " + time_label.text
	)
	_check(records_label.text == "Pages: 2/13", "(b) the pages show: " + records_label.text)

	# (c) The clock stays frozen after completion.
	for i in range(60):
		await physics_frame
	_check(
		gs.run_time == frozen and time_label.text == "Time: %.1fs" % frozen,
		"(c) the run time freezes at completion"
	)

	# (d) R restarts the level: the scene reloads, the run state resets,
	# the overlay hides, and Lumi is back at the spawn.
	Input.action_press("restart")
	await physics_frame
	Input.action_release("restart")
	for i in range(10):
		await physics_frame
	var fresh: Node2D = current_scene
	_check(fresh != null and fresh != main, "(d) the scene reloads on R")
	_check(
		gs.records == 0 and not gs.is_completed and gs.run_time < 0.5,
		"(d) the run state resets (clock restarted from zero)"
	)
	_check(gs.records_total == 13, "(d) the fresh scene re-counts the records total")
	_check(gs.hearts == 3, "(d) the restart restores the hearts")
	var fresh_overlay: CanvasLayer = fresh.get_node("CompletionOverlay")
	_check(not fresh_overlay.visible, "(d) the overlay hides again")
	var fresh_player: CharacterBody2D = fresh.get_node("Level01/Spawn/Player")
	_check(
		fresh_player.global_position.distance_to(Vector2(150.0, 484.0)) < 1.0,
		"(d) Lumi respawns at the spawn"
	)

	# (e) A fresh run completes again.
	fresh_player.global_position = Vector2(8280.0, 484.0)
	fresh_player.velocity = Vector2.ZERO
	await physics_frame
	await physics_frame
	Input.action_press("move_right")
	for i in range(90):
		if gs.is_completed:
			break
		await physics_frame
	Input.action_release("move_right")
	_check(gs.is_completed and fresh_overlay.visible, "(e) a fresh run completes again")

	if _failures == 0:
		print("COMPLETION PASS")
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
