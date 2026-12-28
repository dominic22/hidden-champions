extends SceneTree
## Headless test: Lumi's animation state machine tracks the run — idle at
## rest, run while moving, jump while rising, fall while descending, the
## transient land beat on touchdown, push against a heavy body, and round
## 4's crouch and slide states (the crouch check also pins the painted
## path active — the sprite node only exists when the all-or-nothing
## loader found every frame).
## Run: godot --headless --path games/wonderland --fixed-fps 60
##      -s res://tests/test_lumi_anim.gd

const GROUND_TOP := 250.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	# A strip of ground: top edge at y=250, spanning x=-100..300.
	var ground := StaticBody2D.new()
	ground.position = Vector2(100.0, GROUND_TOP + 50.0)
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(400.0, 100.0)
	shape.shape = rect
	ground.add_child(shape)
	root.add_child(ground)

	var player: CharacterBody2D = load("res://scenes/player/player.tscn").instantiate()
	root.add_child(player)
	player.position = Vector2(100.0, GROUND_TOP - 16.0)
	var visual: Node2D = player.get_node("LumiVisual")
	await physics_frame
	await physics_frame

	# (a) Idle at rest.
	_check(visual.state == &"idle", "(a) idle while standing")

	# (b) Run while moving.
	Input.action_press("move_right")
	for i in range(20):
		await physics_frame
	_check(visual.state == &"run", "(b) run while moving")
	Input.action_release("move_right")
	for i in range(30):
		await physics_frame

	# (c) A full jump arc: jump while rising, fall past the apex, the
	# transient land beat on touchdown, then settle back to idle. Hold the
	# jump through the arc — releasing early would cut the jump short.
	Input.action_press("jump")
	for i in range(10):
		await physics_frame
	_check(visual.state == &"jump", "(c) jump while rising")
	for i in range(15):
		await physics_frame
	Input.action_release("jump")
	_check(visual.state == &"fall", "(c) fall while descending")
	var landed_beat := false
	for i in range(60):
		await physics_frame
		if visual.state == &"land":
			landed_beat = true
			break
	_check(landed_beat, "(c) the transient land beat fires on touchdown")
	for i in range(20):
		await physics_frame
	_check(visual.state == &"idle", "(c) settles back to idle after landing")

	# (d) Push against a heavy body placed just east of wherever the jump
	# arc left her.
	var boulder := RigidBody2D.new()
	boulder.position = Vector2(player.position.x + 50.0, GROUND_TOP - 16.0)
	var b_shape := CollisionShape2D.new()
	var b_circle := CircleShape2D.new()
	b_circle.radius = 16.0
	b_shape.shape = b_circle
	boulder.add_child(b_shape)
	root.add_child(boulder)
	Input.action_press("move_right")
	for i in range(40):
		await physics_frame
	Input.action_release("move_right")
	_check(visual.state == &"push", "(d) push while shoving the boulder")

	# (e) The crouch state while ducked at rest — and the painted path
	# active: the sprite node only exists when the all-or-nothing loader
	# found every frame file, so the node assertion is what actually pins
	# the remap against a revert (the state checks pass in either mode).
	Input.action_press("crouch")
	for i in range(3):
		await physics_frame
	_check(
		visual.state == &"crouch" and visual.get_node_or_null("LumiSprite") != null,
		"(e) the crouch state while ducked, painted path active"
	)
	Input.action_release("crouch")
	for i in range(3):
		await physics_frame

	# (f) The slide state mid-slide (west — the boulder blocks east).
	Input.action_press("move_left")
	for i in range(12):
		await physics_frame
	Input.action_press("crouch")
	await physics_frame
	await physics_frame
	_check(visual.state == &"slide", "(f) the slide state mid-slide")
	Input.action_release("move_left")
	Input.action_release("crouch")

	if _failures == 0:
		print("LUMI ANIM PASS")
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
