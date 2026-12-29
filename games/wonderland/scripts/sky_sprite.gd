extends Sprite2D
## Level sky, painted-first per the art contract: assets/backdrop/sky.png
## renders exactly as painted (native 1:1 on its 1280x900 canvas); the
## painterly code wash below is the automatic fallback when the PNG is
## missing. The scene's old two-stop gradient is gone — its warm stop sat
## at offset 1.0, below the rows the 720px viewport ever shows of the
## 900px canvas at y -90 (offsets 0.10-0.90), so the fallback sky used to
## read flat grey-blue. Static by design: one redraw at ready, no
## per-frame work, no timers. The drifting clouds stay code-drawn on the
## layer above.

const PAINTED := preload("res://scripts/painted_prop.gd")
const SKY_PATH := "res://assets/backdrop/sky.png"
const CANVAS := Vector2(1280.0, 900.0)

# The fallback wash, measured from the painted PNG's own row means
# (2026-12-28 probe run: warm crossing at 0.577 of the canvas; row means
# #53A4E7 -> #77BCEE -> #C2E0E5 -> #FAF2C9 -> #FDF3BC at 0/20/50/80/90%),
# family-anchored by the reference probe rows sky_0 #88B9F5 and
# stone_0 #E8E7ED of visuals/01-gameplay.png. Ten stops, lerped bands.
const WASH_STOPS := [
	Color(0.325, 0.643, 0.906),  #  0% #53A4E7 deep azure
	Color(0.369, 0.678, 0.933),  # 10% #5EADEE
	Color(0.467, 0.737, 0.933),  # 20% #77BCEE
	Color(0.565, 0.792, 0.933),  # 30% #90CAEE
	Color(0.627, 0.831, 0.925),  # 40% #A0D4EC
	Color(0.761, 0.878, 0.898),  # 50% #C2E0E5 pale, the crossing nears
	Color(0.863, 0.910, 0.863),  # 60% #DCE8DC
	Color(0.937, 0.933, 0.820),  # 70% #EFEED1 warm
	Color(0.980, 0.949, 0.788),  # 80% #FAF2C9 cream glow
	Color(0.992, 0.953, 0.737),  # 90% #FDF3BC horizon cream
]
const BAND_COUNT := 18
# Wide translucent warm strips in the glow zone (fixed ys, fully static)
# — the painterly wash feel; tones are the measured cream rows, dimmed.
const STRIP_HIGH := Color(0.992, 0.953, 0.737, 0.08)  # #FDF3BC at 8%
const STRIP_LOW := Color(0.980, 0.949, 0.788, 0.06)  # #FAF2C9 at 6%

var _painted: Texture2D
var _paint_checked := false


func _ready() -> void:
	queue_redraw()


func _draw() -> void:
	if _painted_sky():
		return
	# The code wash: lerped horizontal bands down the measured ramp, each
	# extended 1px down so adjacent bands never leave a hairline seam.
	var band_h := CANVAS.y / float(BAND_COUNT)
	for i in range(BAND_COUNT):
		var t := (float(i) + 0.5) / float(BAND_COUNT)
		var y := float(i) * band_h
		draw_rect(Rect2(Vector2(0.0, y), Vector2(CANVAS.x, band_h + 1.0)), _wash_color(t))
	# Two warm light strips below the horizon — the soft directional glow.
	draw_rect(Rect2(0.0, CANVAS.y * 0.62, CANVAS.x, 90.0), STRIP_HIGH)
	draw_rect(Rect2(0.0, CANVAS.y * 0.78, CANVAS.x, 120.0), STRIP_LOW)


func _painted_sky() -> bool:
	if not _paint_checked:
		_paint_checked = true
		_painted = PAINTED.load_texture(SKY_PATH)
	if _painted == null:
		return false
	draw_texture_rect(_painted, Rect2(Vector2.ZERO, CANVAS), false)
	return true


func _wash_color(t: float) -> Color:
	var seg := t * float(WASH_STOPS.size() - 1)
	var lo := int(seg)
	var hi := mini(lo + 1, WASH_STOPS.size() - 1)
	return WASH_STOPS[lo].lerp(WASH_STOPS[hi], seg - float(lo))
