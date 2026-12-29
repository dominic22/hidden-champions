extends SceneTree
## Headless test: Shiro's four-direction walking — steady-state speed,
## pose swap per facing, diagonal clamp, wall stop without tunneling, and
## the deterministic idle/walk bob.
## Run: godot --headless --path games/detective-shiro --fixed-fps 60
##      -s res://tests/test_player_walk.gd

const WALK_SPEED := 200.0
const ACCELERATION := 1400.0

var _failures := 0


func _initialize() -> void:
	await _run()


func _run() -> void:
	var player: CharacterBody2D = load("res://scenes/player/shiro.tscn").instantiate()
	root.add_child(player)
	await physics_frame
	var visual: Node2D = player.get_node("ShiroVisual")
	var pose: Sprite2D = visual.get_node("Pose")
	var side_tex: Texture2D = load("res://sprites/characters/shiro-side.png")
	var front_tex: Texture2D = load("res://sprites/characters/shiro-front.png")
	var back_tex: Texture2D = load("res://sprites/characters/shiro-back.png")

	# (a) Steady-state speed: let the acceleration ramp settle, then a
	# clean 60-frame window must advance ≈ walk_speed × frames/60 (±10%).
	Input.action_press("move_right")
	var ramp_frames := int(ceil(WALK_SPEED / ACCELERATION * 60.0)) + 10
	for i in range(ramp_frames + 20):
		await physics_frame
	var start_x := player.position.x
	for i in range(60):
		await physics_frame
	var dx := player.position.x - start_x
	Input.action_release("move_right")
	_check(
		absf(dx - WALK_SPEED) <= WALK_SPEED * 0.10,
		"(a) steady-state walking covers %.1f px/s (want %.0f ±10%%)" % [dx, WALK_SPEED]
	)

	# (b) Facing swaps the pose: right shows the side pose unflipped, left
	# flips it, up shows the back, down shows the front.
	Input.action_press("move_right")
	await physics_frame
	Input.action_release("move_right")
	await physics_frame
	_check(
		player.facing == player.Facing.RIGHT and pose.texture == side_tex and pose.flip_h == false,
		"(b) facing right shows the side pose unflipped"
	)
	Input.action_press("move_left")
	await physics_frame
	Input.action_release("move_left")
	await physics_frame
	_check(
		player.facing == player.Facing.LEFT and pose.texture == side_tex and pose.flip_h == true,
		"(b) facing left flips the side pose"
	)
	Input.action_press("move_up")
	await physics_frame
	Input.action_release("move_up")
	await physics_frame
	_check(
		player.facing == player.Facing.UP and pose.texture == back_tex,
		"(b) facing up shows the back pose"
	)
	Input.action_press("move_down")
	await physics_frame
	Input.action_release("move_down")
	await physics_frame
	_check(
		player.facing == player.Facing.DOWN and pose.texture == front_tex,
		"(b) facing down shows the front pose"
	)

	# (c) Diagonal input stays clamped to walk speed (get_vector is
	# normalized; the controller must not stack axes).
	Input.action_press("move_right")
	Input.action_press("move_down")
	for i in range(ramp_frames + 20):
		await physics_frame
	var diag_speed := player.velocity.length()
	Input.action_release("move_right")
	Input.action_release("move_down")
	_check(
		diag_speed <= WALK_SPEED + 1.0,
		"(c) diagonal speed clamps to walk speed (got %.1f)" % diag_speed
	)

	# (d) A wall stops the body without tunneling: max step per frame is
	# walk_speed/60 ≈ 3.3 px, far under the wall; the resting position may
	# not penetrate past 1 px.
	player.velocity = Vector2.ZERO
	player.position = Vector2(60.0, 0.0)
	var wall := StaticBody2D.new()
	wall.position = Vector2(300.0, 0.0)
	var shape := CollisionShape2D.new()
	var rect := RectangleShape2D.new()
	rect.size = Vector2(40.0, 400.0)
	shape.shape = rect
	wall.add_child(shape)
	root.add_child(wall)
	await physics_frame
	Input.action_press("move_right")
	for i in range(120):
		await physics_frame
		if player.position.x >= 292.0:
			break
	Input.action_release("move_right")
	# Wall face at x = 280; the 16 px-wide footprint rests at ≈ 272.
	# With input-driven velocity the walk intent stays at walk_speed into
	# the wall — the honest stop signal is the position: no penetration
	# past 1 px, and no creep while the key stays held.
	var rest_x := player.position.x
	var creeped := false
	Input.action_press("move_right")
	for i in range(60):
		await physics_frame
		if absf(player.position.x - rest_x) > 0.5:
			creeped = true
	Input.action_release("move_right")
	_check(
		rest_x <= 273.0 and not creeped,
		"(d) wall stops Shiro ≤1 px past contact (resting at %.2f, no creep)" % rest_x
	)
	wall.queue_free()

	# (e) The bob is zero while idle and moves while walking.
	player.position = Vector2.ZERO
	player.velocity = Vector2.ZERO
	for i in range(30):
		await physics_frame
	var idle_bob := true
	for i in range(30):
		await physics_frame
		if visual.position.y != 0.0:
			idle_bob = false
	_check(idle_bob, "(e) bob offset is exactly 0 while idle")
	Input.action_press("move_right")
	var walked := false
	for i in range(90):
		await physics_frame
		if absf(visual.position.y) > 0.1:
			walked = true
	Input.action_release("move_right")
	_check(walked, "(e) bob offset is non-zero while walking")

	if _failures == 0:
		print("PLAYER WALK PASS")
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
