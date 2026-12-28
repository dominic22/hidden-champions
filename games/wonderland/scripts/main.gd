extends Node
## Main scene root: restarts level 01 once the run is complete — R resets
## the run state in GameState and reloads the scene. Input is polled like
## the player controller so headless tests can drive it.


func _process(_delta: float) -> void:
	if GameState.is_completed and Input.is_action_just_pressed(&"restart"):
		GameState.reset_run()
		get_tree().reload_current_scene()
