extends Node
## TEMPORARY debug capture (registered as an autoload so it runs inside the
## real game boot, with the real window/content-scale setup). Measures the
## walk presentation: rendered on-screen position deltas, world scroll, and
## character-region sharpness per texture filter. Removes itself by quitting.

const OUT := "/private/var/folders/5l/vrst_69s4md0hlsztv0y11dr0000gp/T/opencode/caps"
const RUN_FRAMES := 40

var _player: CharacterBody2D
var _sprite: Sprite2D
var _factor := 1.0


func _ready() -> void:
	_run()


func _run() -> void:
	AudioServer.set_bus_volume_db(0, -80.0)  # silent capture
	DirAccess.make_dir_recursive_absolute(OUT)

	# Wait for the level (autoloads load before the main scene).
	while _player == null:
		await get_tree().process_frame
		_player = get_tree().root.get_node_or_null("Main/Level01/Spawn/Player")
	_sprite = _player.get_node("LumiVisual/LumiSprite")

	var img0 := get_viewport().get_texture().get_image()
	_factor = img0.get_width() / get_viewport().get_visible_rect().size.x
	prints(
		"ENV logical=", get_viewport().get_visible_rect().size,
		"backbuffer=", img0.get_size(),
		"content_scale=", get_window().content_scale_factor,
		"screen_scale=", DisplayServer.screen_get_scale(get_window().current_screen),
		"refresh=", DisplayServer.screen_get_refresh_rate(),
		"physics_tps=", Engine.physics_ticks_per_second,
		"sprite_interpolated=",
		_sprite.is_physics_interpolated() if _sprite.has_method("is_physics_interpolated") else "n/a"
	)

	for i in range(30):
		await get_tree().process_frame
	_capture("idle_full", false)

	# Sharpness per filter mode (compare within this run only — the metric
	# is per-pixel, so it does not compare across content scales).
	for mode: String in ["mips", "linear", "nearest"]:
		_sprite.texture_filter = _filter(mode)
		for i in range(3):
			await get_tree().process_frame
		var img := get_viewport().get_texture().get_image()
		print("SHARP idle_%s lap_var=%f" % [mode, _lap_var(img, _char_rect(img))])
		_capture("idle_%s" % mode, true)
	_sprite.texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS

	# Walk start: from standstill, through the look-ahead ease ramp — the
	# window where the flicker was reported. Re-press the action every frame
	# so a window focus loss cannot silently release it.
	Input.action_press("move_right")
	var start := _measure(RUN_FRAMES, true)
	print("walk_start ", _fmt(start))
	# Steady run: the ease has long converged by now.
	var steady := _measure(RUN_FRAMES, true)
	print("steady ", _fmt(steady))

	var img_run := get_viewport().get_texture().get_image()
	print("SHARP run_mips lap_var=%f" % _lap_var(img_run, _char_rect(img_run)))
	for i in range(4):
		_capture("run_%02d" % i, true)
		await get_tree().process_frame
	_capture("run_full", false)
	Input.action_release("move_right")
	print("CAPTURE DONE x=%f" % _player.global_position.x)
	get_tree().quit(0)


func _measure(frames: int, keep_pressing: bool) -> Array:
	var screen_xs: Array[float] = []
	var canvas_xs: Array[float] = []
	for i in range(frames):
		if keep_pressing:
			Input.action_press("move_right")
		screen_xs.append(_player.get_global_transform_with_canvas().get_origin().x)
		canvas_xs.append(get_viewport().get_canvas_transform().get_origin().x)
		await get_tree().process_frame
	# Position/velocity trace: proves the run was continuous (no wall, no
	# input loss) across the measured window.
	var trace := []
	for i in range(0, frames, 8):
		trace.append([i, snappedf(screen_xs[i], 0.1)])
	var out := [screen_xs, canvas_xs, trace, _player.velocity.x]
	return out


func _fmt(data: Array) -> String:
	var screen_xs: Array[float] = data[0]
	var canvas_xs: Array[float] = data[1]
	var d_screen := []
	var d_canvas := []
	for i in range(1, screen_xs.size()):
		d_screen.append(snappedf((screen_xs[i] - screen_xs[i - 1]) * 1000.0, 1.0) / 1000.0)
		d_canvas.append(snappedf((canvas_xs[i] - canvas_xs[i - 1]) * 1000.0, 1.0) / 1000.0)
	return "d_screen=%s\nd_canvas=%s\nsample_screen=%s vel_x=%f" % [
		str(d_screen), str(d_canvas), str(data[2]), data[3]
	]


func _filter(mode: String) -> int:
	match mode:
		"mips":
			return CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
		"linear":
			return CanvasItem.TEXTURE_FILTER_LINEAR
		"nearest":
			return CanvasItem.TEXTURE_FILTER_NEAREST
	return CanvasItem.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS


func _char_rect(_img: Image) -> Rect2i:
	var origin: Vector2 = _player.get_global_transform_with_canvas().get_origin()
	var s := _factor
	return Rect2i(
		int((origin.x - 16.0) * s), int((origin.y - 24.0) * s),
		int(32.0 * s), int(44.0 * s)
	)


func _lum(img: Image, x: int, y: int) -> float:
	var c := img.get_pixel(x, y)
	return (c.r + c.g + c.b) / 3.0


func _lap_var(img: Image, rect: Rect2i) -> float:
	rect = rect.intersection(Rect2i(Vector2i.ZERO, img.get_size()))
	var vals: Array[float] = []
	for y in range(rect.position.y + 1, rect.end.y - 1):
		for x in range(rect.position.x + 1, rect.end.x - 1):
			var l := _lum(img, x, y)
			var lap := (
				4.0 * l
				- _lum(img, x - 1, y)
				- _lum(img, x + 1, y)
				- _lum(img, x, y - 1)
				- _lum(img, x, y + 1)
			)
			vals.append(lap)
	var n := float(vals.size())
	if n == 0.0:
		return -1.0
	var mean := 0.0
	for v in vals:
		mean += v
	mean /= n
	var vr := 0.0
	for v in vals:
		var d := v - mean
		vr += d * d
	return vr / n


func _capture(tag: String, crop: bool) -> void:
	var img := get_viewport().get_texture().get_image()
	if not crop:
		img.save_png("%s/%s.png" % [OUT, tag])
		return
	var logical := get_viewport().get_visible_rect().size
	var factor := img.get_width() / logical.x
	var origin: Vector2 = _player.get_global_transform_with_canvas().get_origin()
	var half := int(round(90.0 * factor))
	var cx := int(origin.x * factor)
	var cy := int(origin.y * factor)
	var rect := Rect2i(cx - half, cy - half, half * 2, half * 2).intersection(
		Rect2i(Vector2i.ZERO, img.get_size())
	)
	var c := img.get_region(rect)
	c.resize(c.get_width() * 4, c.get_height() * 4, Image.INTERPOLATE_NEAREST)
	c.save_png("%s/%s.png" % [OUT, tag])
