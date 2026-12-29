extends SceneTree
## Headless test: Lumi's animation state machine tracks the run — idle at
## rest, run while moving, jump while rising, fall while descending, the
## transient land beat on touchdown, push against a heavy body, round
## 4's crouch and slide states, and round 5's grab state while hanging
## off a vine (the crouch check also pins the painted
## path active — the sprite node only exists once the loader finds painted
## frames; (g)'s conditionals pin every delivered frame against its
## fallback remap).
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
	if ResourceLoader.exists("res://assets/lumi/run_1.png"):
		var seen := {}
		var sprite: Sprite2D = visual.get_node("LumiSprite")
		for i in range(36):
			await physics_frame
			seen[sprite.texture] = true
		_check(seen.size() >= 2, "(b) walking cycles through more than one painted frame")
	Input.action_release("move_right")
	# The cycle sample walks her onward; put her back on the strip so the
	# later jump, push, and crouch checks still have floor under them.
	player.position = Vector2(100.0, GROUND_TOP - 16.0)
	player.velocity = Vector2.ZERO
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
	# active: the sprite node only exists once the loader finds painted
	# frames, so the node assertion pins the sprite mode (the state checks
	# alone pass in either mode).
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

	# (g) Painted frames, once delivered, must differ from their fallback
	# remaps — fall and push (delivered), and round 4's crouch and slide
	# once those are painted.
	if ResourceLoader.exists("res://assets/lumi/fall.png"):
		_check(
			visual._textures[&"fall"] != visual._textures[&"jump"],
			"(g) fall uses its own painted frame"
		)
	if ResourceLoader.exists("res://assets/lumi/push.png"):
		_check(
			visual._textures[&"push"] != visual._textures[&"run"],
			"(g) push uses its own painted frame"
		)
	if ResourceLoader.exists("res://assets/lumi/crouch.png"):
		_check(
			visual._textures[&"crouch"] != visual._textures[&"land"],
			"(g) crouch uses its own painted frame"
		)
	if ResourceLoader.exists("res://assets/lumi/slide.png"):
		_check(
			visual._textures[&"slide"] != visual._textures[&"run"],
			"(g) slide uses its own painted frame"
		)

	# (h) The grab state while hanging (round 5): a vine overhead, the
	# grab seam taken directly — the anim suite drives states directly,
	# and the chain must read grab at its head, over the airborne branch
	# a hanging Lumi would otherwise fall into.
	var vine: GrabVine = load("res://scenes/props/grab_vine.tscn").instantiate()
	vine.position = Vector2(player.position.x, GROUND_TOP - 130.0)
	root.add_child(vine)
	await physics_frame
	await physics_frame
	player.grab(vine)
	for i in range(3):
		await physics_frame
	_check(visual.state == &"grab", "(h) the grab state while hanging")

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
