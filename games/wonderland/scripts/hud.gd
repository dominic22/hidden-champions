extends CanvasLayer
## The HUD frame (design: .opencode/design/hud): a status cluster top-left
## — the records pill with its spinning vinyl icon and sage progress line,
## and the drawn hearts row — a living wonder badge top-right with kind
## motifs and the one-shot Embers shoot hint, and the spawn controls card
## bottom-left. Round 3's text-only pills graduate to the capsule family;
## every GameState binding and the hidden HeartsLabel state mirror stay
## intact. All motion is presentation — sine loops and kill-and-restart
## tweens only, no timers, no randomness.

const REDUCED_MOTION := false
const RECORDS_FORMAT := "%d / %d"
const RECORDS_FORMAT_BARE := "%d"
const HEARTS_FORMAT := "Hearts: %d"

const BADGE_FONT_SIZE := 16
const BADGE_LEFT_MARGIN := 44.0
const BADGE_RIGHT_MARGIN := 16.0
const BADGE_HEIGHT := 38.0
const BADGE_ICON_CENTER := Vector2(11.0, 11.0)
const POP_APEX_TIME := 0.05
const BADGE_ENTRANCE_TIME := 0.30
const BADGE_END_TIME := 0.25
const BADGE_END_SCALE := 0.85
const SWITCH_OUT_TIME := 0.15
const SWITCH_IN_TIME := 0.25
const BREATHE_HZ := 1.6
const BREATHE_AMP := 0.04
const FAST_FADE := 0.15
const HINT_FADE_IN := 0.3
const HINT_FADE_OUT := 0.4
const HINT_LAND_DELAY := 0.4
const HUD_FADE_TIME := 0.3
const FALLBACK_KIND := &"strength"

const KIND_COLORS := {
	&"strength":
	{
		"petals": Palette.BERET_YELLOW,
		"glow": Color(0.95, 0.85, 0.35, 0.25),
	},
	&"embers":
	{
		"petals": Palette.EMBER_RED,
		"glow": Color(1.0, 0.45, 0.1, 0.3),
	},
	&"frost": {"petals": Palette.STONE_GREY, "glow": Color(Palette.STONE_GREY, 0.25)},
	&"breeze": {"petals": Palette.SAGE_GREEN, "glow": Color(Palette.SAGE_GREEN, 0.25)},
}
const WONDER_BURST := preload("res://scripts/wonder_burst.gd")

@onready var _label: Label = $RecordLabel
@onready var _record_icon: Control = $RecordLabel/RecordIcon
@onready var _hearts_label: Label = $HeartsLabel
@onready var _hearts_row: Control = $HeartsRow
@onready var _wonder_badge: Control = $WonderBadge
@onready var _wonder_label: Label = $WonderBadge/WonderLabel
@onready var _wonder_icon: Control = $WonderBadge/WonderLabel/WonderIcon
@onready var _wonder_hint: Label = $WonderHint

var _time := 0.0
var _badge_scale := 1.0
var _badge_land_time := BADGE_ENTRANCE_TIME
var _end_pending := false
var _hint_active := false
var _count_tween: Tween
var _badge_tween: Tween
var _hint_tween: Tween
var _fade_tween: Tween


func _ready() -> void:
	# Fan the motion switch out to the draw scripts before their first
	# process tick (they are children — they ready first).
	_record_icon.reduced_motion = REDUCED_MOTION
	_hearts_row.reduced_motion = REDUCED_MOTION
	_wonder_icon.reduced_motion = REDUCED_MOTION
	_resize_wonder_hint()
	_wonder_hint.modulate.a = 0.0
	_wonder_hint.visible = false
	GameState.record_collected.connect(_on_record_collected)
	_sync_records()
	GameState.hearts_changed.connect(_update_hearts)
	_update_hearts()
	GameState.wonder_started.connect(_on_wonder_started)
	GameState.wonder_ended.connect(_on_wonder_ended)
	GameState.level_completed.connect(_on_level_completed)
	_wonder_badge.visible = false


func _process(delta: float) -> void:
	_time += delta
	if _wonder_badge.visible:
		# The badge breathes on the flower's exact cadence; the entrance
		# scale is composed in, so the two motions never fight.
		var breathe := 1.0
		if not REDUCED_MOTION:
			breathe = 1.0 + sin(_time * BREATHE_HZ) * BREATHE_AMP
		_wonder_badge.scale = Vector2.ONE * (_badge_scale * breathe)
	if _hint_active and GameState.active_wonder == &"embers":
		# The shoot hint dies on the first true shot.
		if Input.is_action_just_pressed(&"shoot"):
			_dismiss_shoot_hint()


func _sync_records() -> void:
	_update_records_text()
	_update_progress_line()


func _update_records_text() -> void:
	if GameState.records_total > 0:
		_label.text = RECORDS_FORMAT % [GameState.records, GameState.records_total]
	else:
		# Synthetic scenes with no counted records show the bare count.
		_label.text = RECORDS_FORMAT_BARE % GameState.records


func _update_progress_line() -> void:
	if GameState.records_total > 0:
		_record_icon.set_progress(float(GameState.records) / float(GameState.records_total))
	else:
		_record_icon.hide_progress()


func _on_record_collected() -> void:
	# The collect beat: disc pop + gold burst now, the progress line
	# easing over 0.25 s, and the count text swapping at the pop apex.
	_record_icon.pop_collect()
	_update_progress_line()
	if _count_tween != null and _count_tween.is_valid():
		_count_tween.kill()
	_count_tween = create_tween()
	var apex := POP_APEX_TIME
	if REDUCED_MOTION:
		apex = 0.0
	_count_tween.tween_callback(_update_records_text).set_delay(apex)


func _update_hearts() -> void:
	_hearts_label.text = HEARTS_FORMAT % GameState.hearts
	_hearts_row.on_hearts_changed(GameState.hearts)


func _on_wonder_started(wonder: StringName) -> void:
	# game_state.gd emits wonder_ended then wonder_started in the same frame
	# when swapping — that is a crossfade in place, not a collapse.
	var switching := _end_pending
	_end_pending = false
	if _badge_tween != null and _badge_tween.is_valid():
		_badge_tween.kill()
	_badge_tween = create_tween()
	_badge_land_time = SWITCH_IN_TIME if switching else BADGE_ENTRANCE_TIME
	if switching:
		_badge_tween.tween_property(_wonder_badge, "modulate:a", 0.0, SWITCH_OUT_TIME)
		_badge_tween.tween_callback(_apply_wonder.bind(wonder))
	else:
		_apply_wonder(wonder)
	_play_badge_in(_badge_land_time)


func _on_wonder_ended() -> void:
	# Only an end with no follow-up start in the same frame hides the badge.
	_end_pending = true
	_dismiss_shoot_hint()
	_settle_badge_end.call_deferred()


func _apply_wonder(wonder: StringName) -> void:
	_wonder_label.text = String(wonder).capitalize()
	_wonder_icon.wonder = wonder
	_resize_badge()
	_badge_flourish(_kind_colors(wonder))
	if wonder == &"embers":
		_schedule_shoot_hint()


func _play_badge_in(time: float) -> void:
	# Entrance: scale 0.6 -> 1.0 (TRANS_BACK/EASE_OUT) while fading in —
	# under reduced motion, a plain crossfade. The scale is primed by a
	# callback so a switch's in-phase starts exactly at the swap, not
	# during the old badge's fade-out.
	_wonder_badge.visible = true
	if REDUCED_MOTION:
		_badge_scale = 1.0
		_wonder_badge.scale = Vector2.ONE
		_badge_tween.tween_property(_wonder_badge, "modulate:a", 1.0, FAST_FADE)
		return
	_badge_tween.tween_callback(_prime_badge_scale)
	_badge_tween.tween_property(_wonder_badge, "modulate:a", 1.0, time)
	(
		_badge_tween
		. parallel()
		. tween_property(self, "_badge_scale", 1.0, time)
		. set_trans(Tween.TRANS_BACK)
		. set_ease(Tween.EASE_OUT)
	)


func _prime_badge_scale() -> void:
	_badge_scale = 0.6


func _badge_flourish(kind: Dictionary) -> void:
	# The one-shot entrance joy: a petal-spark ring at the icon in the kind
	# color (wonder_burst.gd's recipe) plus the kind halo fading out.
	_wonder_icon.play_halo(kind["glow"])
	if REDUCED_MOTION:
		return
	var burst: Node2D = WONDER_BURST.new()
	burst.burst_color = kind["petals"]
	_wonder_icon.add_child(burst)
	burst.position = BADGE_ICON_CENTER


func _settle_badge_end() -> void:
	if not _end_pending:
		return
	_end_pending = false
	if _badge_tween != null and _badge_tween.is_valid():
		_badge_tween.kill()
	_badge_tween = create_tween()
	if REDUCED_MOTION:
		_badge_tween.tween_property(_wonder_badge, "modulate:a", 0.0, FAST_FADE)
		_badge_tween.tween_callback(_hide_badge)
		return
	_badge_tween.tween_property(_wonder_badge, "modulate:a", 0.0, BADGE_END_TIME)
	_badge_tween.parallel().tween_property(self, "_badge_scale", BADGE_END_SCALE, BADGE_END_TIME)
	_badge_tween.tween_callback(_hide_badge)


func _hide_badge() -> void:
	_wonder_badge.visible = false
	_wonder_badge.modulate.a = 1.0
	_badge_scale = 1.0
	_wonder_badge.scale = Vector2.ONE


func _resize_badge() -> void:
	# The badge hugs its label's pill: icon margins (44/16) plus the
	# capitalized name, right edge pinned at the 24 px safe margin.
	var text_width := (
		ThemeDB
		. fallback_font
		. get_string_size(_wonder_label.text, HORIZONTAL_ALIGNMENT_LEFT, -1.0, BADGE_FONT_SIZE)
		. x
	)
	var width := text_width + BADGE_LEFT_MARGIN + BADGE_RIGHT_MARGIN
	_wonder_badge.offset_left = _wonder_badge.offset_right - width
	_wonder_badge.pivot_offset = Vector2(width * 0.5, BADGE_HEIGHT * 0.5)


func _resize_wonder_hint() -> void:
	var text_width := (
		ThemeDB.fallback_font.get_string_size("F to shoot", HORIZONTAL_ALIGNMENT_LEFT, -1.0, 14).x
	)
	_wonder_hint.offset_left = _wonder_hint.offset_right - (text_width + 20.0)


func _schedule_shoot_hint() -> void:
	# The Embers whisper: "F to shoot", taught 0.4 s after the badge lands —
	# the input hint exists exactly when the input becomes true.
	_hint_active = true
	if _hint_tween != null and _hint_tween.is_valid():
		_hint_tween.kill()
	_wonder_hint.visible = true
	_wonder_hint.modulate.a = 0.0
	_hint_tween = create_tween()
	_hint_tween.tween_property(_wonder_hint, "modulate:a", 1.0, HINT_FADE_IN).set_delay(
		_badge_land_time + HINT_LAND_DELAY
	)


func _dismiss_shoot_hint() -> void:
	if not _hint_active:
		return
	_hint_active = false
	if _hint_tween != null and _hint_tween.is_valid():
		_hint_tween.kill()
	_hint_tween = create_tween()
	_hint_tween.tween_property(_wonder_hint, "modulate:a", 0.0, HINT_FADE_OUT)
	_hint_tween.tween_callback(_hide_wonder_hint)


func _hide_wonder_hint() -> void:
	_wonder_hint.visible = false


func _on_level_completed() -> void:
	# The HUD melts away (0.3 s) in the same beat the completion card
	# arrives — CanvasLayer has no modulate, so each child fades itself.
	if _fade_tween != null and _fade_tween.is_valid():
		_fade_tween.kill()
	_fade_tween = create_tween()
	var first := true
	for child in get_children():
		if first:
			_fade_tween.tween_property(child, "modulate:a", 0.0, HUD_FADE_TIME)
			first = false
		else:
			_fade_tween.parallel().tween_property(child, "modulate:a", 0.0, HUD_FADE_TIME)


func _kind_colors(wonder: StringName) -> Dictionary:
	return KIND_COLORS.get(wonder, KIND_COLORS[FALLBACK_KIND])
