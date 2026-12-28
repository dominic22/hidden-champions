extends SceneTree
## The painterly-push palette probe — a committed grounding tool, never a test
## (the plan-dir probe convention: it lives with its plan, never in tests/).
## The palette retune cites this probe's output: every changed or new
## palette.gd constant documents its "PROBE <name> <hex>" row as its source.
##
## It reads the reference PNGs by raw file access — visuals/ is .gdignore'd
## (hidden from the resource scan, not from FileAccess) — and clusters the
## pixels of visuals/01-gameplay.png (the sky band, the green family with its
## value-band spread, the warm accents, the neutral stone family, the deep
## shadows) plus the hero cloak tone of visuals/02-hero.png. A pure function
## of the PNG bytes — deterministic, headless-safe.
##
## Verified live: 01-gameplay's green mass is DARK (the population top-4 sits
## near SAGE_DEEP), so the value-band rows are what expose the lit end; the
## cream stone is too neutral for the warm window and gets its own family; and
## 02-hero reads warm cream/tan with an olive-BROWN cloak — zero green-family
## pixels — so the hero row samples the olive family and documents the sheet's
## true cloak tone (CLOAK_OLIVE stays regardless, per the contract).
##
## Run: godot --headless --path games/wonderland
##   -s res://.opencode/plans/wonderland-painterly-push/probe_palette.gd

const GAMEPLAY_PATH := "res://visuals/01-gameplay.png"
const HERO_PATH := "res://visuals/02-hero.png"

# Hue windows (Godot hue is 0…1) per the plan's sampling spec.
const HUE_GREEN_LO := 70.0 / 360.0
const HUE_GREEN_HI := 170.0 / 360.0
const HUE_WARM_LO := 20.0 / 360.0
const HUE_WARM_HI := 55.0 / 360.0
const HUE_CLOAK_HI := 70.0 / 360.0
const HUE_DEEP_HI := 200.0 / 360.0


func _initialize() -> void:
	var gameplay := _load_image(GAMEPLAY_PATH)
	var hero := _load_image(HERO_PATH)
	if gameplay.is_empty() or hero.is_empty():
		quit(1)
		return
	print("PROBE gameplay_size %dx%d 1" % [gameplay.get_width(), gameplay.get_height()])
	print("PROBE hero_size %dx%d 1" % [hero.get_width(), hero.get_height()])
	_report("sky", gameplay, "sky", 3)
	_report("green", gameplay, "green", 4)
	_report("green_deep", gameplay, "green_deep", 1)
	_report("green_mid", gameplay, "green_mid", 1)
	_report("green_lit", gameplay, "green_lit", 1)
	_report("green_bright", gameplay, "green_bright", 1)
	_report("warm", gameplay, "warm", 2)
	_report("stone", gameplay, "stone", 2)
	_report("deep", gameplay, "deep", 2)
	_report("hero_cloak", hero, "cloak", 1)
	quit(0)


func _load_image(path: String) -> Image:
	var bytes := FileAccess.get_file_as_bytes(path)
	var img := Image.new()
	if bytes.is_empty():
		print("probe: cannot read %s" % path)
		return img
	var err := img.load_png_from_buffer(bytes)
	if err != OK:
		print("probe: cannot decode %s (error %d)" % [path, err])
		return img
	img.convert(Image.FORMAT_RGBA8)
	return img


func _report(name: String, img: Image, mode: String, count: int) -> void:
	var w := img.get_width()
	var h := img.get_height()
	var data := img.get_data()
	var y_hi := h
	if mode == "sky":
		y_hi = int(h * 0.35)
	# Quantized 4-bits-per-channel buckets: key -> [population, r, g, b sums].
	var buckets := {}
	for y in range(y_hi):
		var row := y * w * 4
		for x in range(w):
			var i := row + x * 4
			if data[i + 3] < 128:
				continue
			var color := Color(data[i] / 255.0, data[i + 1] / 255.0, data[i + 2] / 255.0)
			if not _keep(color, mode):
				continue
			var key: int = (
				int(data[i] >> 4) * 4096 + int(data[i + 1] >> 4) * 256 + int(data[i + 2] >> 4)
			)
			var bucket: Array = buckets.get(key, [0, 0.0, 0.0, 0.0])
			bucket[0] = int(bucket[0]) + 1
			bucket[1] = float(bucket[1]) + color.r
			bucket[2] = float(bucket[2]) + color.g
			bucket[3] = float(bucket[3]) + color.b
			buckets[key] = bucket
	# Rank by population, ties by key ascending — a total order, deterministic.
	var ranked: Array = []
	for key in buckets.keys():
		ranked.append([key, buckets[key]])
	ranked.sort_custom(_by_population)
	for i in range(mini(count, ranked.size())):
		var bucket: Array = ranked[i][1]
		var population: int = bucket[0]
		var mean := Color(bucket[1] / population, bucket[2] / population, bucket[3] / population)
		print(
			(
				"PROBE %s_%d #%02X%02X%02X %d"
				% [
					name,
					i,
					int(round(mean.r * 255.0)),
					int(round(mean.g * 255.0)),
					int(round(mean.b * 255.0)),
					population,
				]
			)
		)


func _by_population(a: Array, b: Array) -> bool:
	if a[1][0] != b[1][0]:
		return a[1][0] > b[1][0]
	return a[0] < b[0]


func _keep(color: Color, mode: String) -> bool:
	var keep := false
	match mode:
		"sky":
			keep = true
		"green":
			keep = _green(color, 0.15, 1.01)
		"green_deep":
			keep = _green(color, 0.15, 0.35)
		"green_mid":
			keep = _green(color, 0.35, 0.55)
		"green_lit":
			keep = _green(color, 0.55, 0.75)
		"green_bright":
			keep = _green(color, 0.75, 1.01)
		"warm":
			keep = (
				color.h >= HUE_WARM_LO
				and color.h <= HUE_WARM_HI
				and color.s >= 0.35
				and color.v >= 0.55
			)
		"stone":
			keep = color.s <= 0.15 and color.v >= 0.75
		"deep":
			keep = color.h >= HUE_GREEN_LO and color.h <= HUE_DEEP_HI and color.v <= 0.30
		"cloak":
			keep = (
				color.h >= HUE_WARM_LO
				and color.h <= HUE_CLOAK_HI
				and color.s >= 0.15
				and color.v <= 0.60
			)
	return keep


func _green(color: Color, v_lo: float, v_hi: float) -> bool:
	return (
		color.h >= HUE_GREEN_LO
		and color.h <= HUE_GREEN_HI
		and color.s >= 0.25
		and color.v >= v_lo
		and color.v < v_hi
	)
