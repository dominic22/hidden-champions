extends Node
## Procedural audio — no binary assets (user-approved at plan gate).
## Small 16-bit PCM AudioStreamWAV sounds are built in _ready: pickup and
## wonder chimes, a fireball whoosh, a flame crackle, and the procedural lofi
## loop that plays from boot until the produced loop swaps in (E4).
## Headless runs use the Dummy audio driver and play silently.

const MUSIC_RATE := 11025
const MUSIC_BPM := 72.0
const MUSIC_BARS := 4

var _pickup_player: AudioStreamPlayer
var _wonder_player: AudioStreamPlayer
var _fireball_player: AudioStreamPlayer
var _flame_player: AudioStreamPlayer
var _music_player: AudioStreamPlayer
var _ambience_player: AudioStreamPlayer
var _footstep_player: AudioStreamPlayer
var _jump_player: AudioStreamPlayer
var _land_player: AudioStreamPlayer
var _rumble_player: AudioStreamPlayer
var _rune_player: AudioStreamPlayer
var _creak_player: AudioStreamPlayer
var _flourish_player: AudioStreamPlayer
var _hurt_player: AudioStreamPlayer
var _death_player: AudioStreamPlayer
var _checkpoint_player: AudioStreamPlayer
var _critter_player: AudioStreamPlayer
var _boing_player: AudioStreamPlayer
var _slide_player: AudioStreamPlayer
var _fall_wind_player: AudioStreamPlayer
var _dew_player: AudioStreamPlayer


func _ready() -> void:
	_pickup_player = AudioStreamPlayer.new()
	_pickup_player.stream = _build_chime(660.0, 0.12, 0.5)
	add_child(_pickup_player)
	_wonder_player = AudioStreamPlayer.new()
	_wonder_player.stream = _build_chime(440.0, 0.35, 0.6)
	add_child(_wonder_player)
	_fireball_player = AudioStreamPlayer.new()
	_fireball_player.stream = _build_whoosh(0.18, 0.5)
	add_child(_fireball_player)
	_flame_player = AudioStreamPlayer.new()
	_flame_player.stream = _build_crackle(0.3, 0.55)
	add_child(_flame_player)
	_music_player = AudioStreamPlayer.new()
	_music_player.stream = _build_lofi_loop()
	_music_player.volume_db = -3.0
	add_child(_music_player)
	_music_player.play()
	_ambience_player = AudioStreamPlayer.new()
	_ambience_player.stream = _build_ambience()
	_ambience_player.volume_db = -8.0
	add_child(_ambience_player)
	_ambience_player.play()
	_footstep_player = AudioStreamPlayer.new()
	_footstep_player.stream = _build_thud(0.05, 0.18, 0.12)
	add_child(_footstep_player)
	_jump_player = AudioStreamPlayer.new()
	_jump_player.stream = _build_sweep(280.0, 480.0, 0.12, 0.2)
	add_child(_jump_player)
	_land_player = AudioStreamPlayer.new()
	_land_player.stream = _build_thud(0.09, 0.3, 0.08)
	add_child(_land_player)
	_rumble_player = AudioStreamPlayer.new()
	_rumble_player.stream = _build_thud(0.22, 0.28, 0.03)
	add_child(_rumble_player)
	_rune_player = AudioStreamPlayer.new()
	_rune_player.stream = _build_note_seq([659.25, 783.99], 0.25, 0.12, 0.4)
	add_child(_rune_player)
	_creak_player = AudioStreamPlayer.new()
	_creak_player.stream = _build_creak()
	add_child(_creak_player)
	_flourish_player = AudioStreamPlayer.new()
	_flourish_player.stream = _build_note_seq([523.25, 659.25, 783.99, 1046.5], 0.3, 0.11, 0.35)
	add_child(_flourish_player)
	_hurt_player = AudioStreamPlayer.new()
	_hurt_player.stream = _build_sweep(320.0, 160.0, 0.18, 0.3)
	add_child(_hurt_player)
	_death_player = AudioStreamPlayer.new()
	_death_player.stream = _build_sweep(220.0, 70.0, 0.5, 0.35)
	add_child(_death_player)
	_checkpoint_player = AudioStreamPlayer.new()
	_checkpoint_player.stream = _build_note_seq([392.0, 587.33], 0.3, 0.14, 0.35)
	add_child(_checkpoint_player)
	_critter_player = AudioStreamPlayer.new()
	_critter_player.stream = _build_thud(0.06, 0.22, 0.3)
	add_child(_critter_player)
	_boing_player = AudioStreamPlayer.new()
	_boing_player.stream = _build_sweep(180.0, 420.0, 0.12, 0.25)
	add_child(_boing_player)
	_slide_player = AudioStreamPlayer.new()
	_slide_player.stream = _build_whoosh(0.4, 0.35)
	add_child(_slide_player)
	_fall_wind_player = AudioStreamPlayer.new()
	_fall_wind_player.stream = _build_whoosh(0.35, 0.3)
	add_child(_fall_wind_player)
	_dew_player = AudioStreamPlayer.new()
	_dew_player.stream = _build_chime(880.0, 0.1, 0.35)
	add_child(_dew_player)


func play_pickup() -> void:
	_pickup_player.play()


func play_wonder() -> void:
	_wonder_player.play()


func play_fireball() -> void:
	_fireball_player.play()


func play_flame() -> void:
	_flame_player.play()


func play_footstep() -> void:
	_footstep_player.play()


func play_jump() -> void:
	_jump_player.play()


func play_land() -> void:
	_land_player.play()


func play_rumble() -> void:
	_rumble_player.play()


func play_rune() -> void:
	_rune_player.play()


func play_creak() -> void:
	_creak_player.play()


func play_flourish() -> void:
	_flourish_player.play()


func play_hurt() -> void:
	_hurt_player.play()


func play_death() -> void:
	_death_player.play()


func play_checkpoint() -> void:
	_checkpoint_player.play()


func play_critter_pop() -> void:
	_critter_player.play()


func play_boing() -> void:
	_boing_player.play()


func play_slide() -> void:
	_slide_player.play()


func play_fall_wind() -> void:
	_fall_wind_player.play()


func play_dew() -> void:
	# The dew-drop chime — the world-sings flourish family, a soft high
	# A5 ring (its own player, the pickup wiring).
	_dew_player.play()


func _build_whoosh(duration: float, volume: float) -> AudioStreamWAV:
	# A noise burst with a rise-fall envelope — the fireball launch.
	var sample_rate := 22050
	var num_samples := int(duration * sample_rate)
	var data := PackedByteArray()
	data.resize(num_samples * 2)
	for i in range(num_samples):
		var t := float(i) / float(num_samples)
		var env := sin(PI * t)
		var noise := randf() * 2.0 - 1.0
		var sample := noise * env * volume
		var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav


func _build_crackle(duration: float, volume: float) -> AudioStreamWAV:
	# Sparse random impulses under a decay envelope — burning brambles.
	var sample_rate := 22050
	var num_samples := int(duration * sample_rate)
	var data := PackedByteArray()
	data.resize(num_samples * 2)
	for i in range(num_samples):
		var t := float(i) / float(num_samples)
		var env := 1.0 - t
		var sample := 0.0
		if fmod(float(i), 37.0) < 1.5 and randf() < 0.8:
			sample = (randf() * 2.0 - 1.0) * env * volume
		var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav


func _build_chime(base_freq: float, duration: float, volume: float) -> AudioStreamWAV:
	var sample_rate := 22050
	var num_samples := int(duration * sample_rate)
	var data := PackedByteArray()
	data.resize(num_samples * 2)
	for i in range(num_samples):
		var t := float(i) / float(sample_rate)
		var env := 1.0 - float(i) / float(num_samples)
		var sample := sin(TAU * base_freq * t) * env * volume
		sample += sin(TAU * base_freq * 2.0 * t) * env * volume * 0.35
		var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav


func _build_lofi_loop() -> AudioStreamWAV:
	# Four bars of dusty lofi at ~72 BPM (visuals/09-night-lofi.png): soft
	# jazz pads (Fmaj7 → Em7 → Dm7 → Cmaj7), a mellow kick and brushed
	# snare, whisper hats, and the vinyl crackle of the medium itself.
	# Every voice fades to exactly zero at its bar line, so the loop wraps
	# without a seam. Rendered at a muffled 11025 Hz on purpose — the dust
	# is the vibe.
	var beat := 60.0 / MUSIC_BPM
	var bar_len := beat * 4.0
	var bar_samples := int(bar_len * MUSIC_RATE)
	var total := bar_samples * MUSIC_BARS
	var data := PackedByteArray()
	data.resize(total * 2)

	# Chord pads: each note is a sine plus a slightly detuned shadow.
	var chords: Array[Array] = [
		[174.61, 220.00, 261.63, 329.63],  # Fmaj7
		[164.81, 196.00, 246.94, 293.66],  # Em7
		[146.83, 174.61, 220.00, 261.63],  # Dm7
		[130.81, 164.81, 196.00, 246.94],  # Cmaj7
	]
	var rad_per_sample := TAU / MUSIC_RATE
	for bar_index in range(MUSIC_BARS):
		var base := bar_index * bar_samples
		var chord: Array = chords[bar_index]
		var f0: float = chord[0]
		var f1: float = chord[1]
		var f2: float = chord[2]
		var f3: float = chord[3]
		var d0 := f0 * 1.003
		var d1 := f1 * 1.003
		var d2 := f2 * 1.003
		var d3 := f3 * 1.003
		for i in range(bar_samples):
			var t_sec := float(i) / MUSIC_RATE
			var t_rad := float(i) * rad_per_sample
			var env := minf(t_sec / 0.03, 1.0) * pow(1.0 - t_sec / bar_len, 1.6)
			var sample := (
				(sin(f0 * t_rad) + sin(f1 * t_rad) + sin(f2 * t_rad) + sin(f3 * t_rad)) * 0.22
			)
			sample += (sin(d0 * t_rad) + sin(d1 * t_rad) + sin(d2 * t_rad) + sin(d3 * t_rad)) * 0.13
			sample *= env
			var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
			data.encode_s16((base + i) * 2, int16)

	# Drums: kick on 1 & 3, brushed snare on 2 & 4, hats on the 8ths.
	for bar_index in range(MUSIC_BARS):
		var bar_time := float(bar_index) * bar_len
		for beat_index in range(4):
			var beat_time := bar_time + beat_index * beat
			if beat_index == 0 or beat_index == 2:
				_mix_kick(data, beat_time)
			else:
				_mix_snare(data, beat_time)
			_mix_hat(data, beat_time, true)
			_mix_hat(data, beat_time + beat * 0.5, false)

	# Vinyl crackle scattered through the loop, clear of the wrap point.
	for pop_index in range(160):
		var pos := int(randf() * float(total - 1000)) + 500
		var amp := (randf() * 2.0 - 1.0) * 0.09
		for k in range(3):
			_add_to_sample(data, pos + k, amp * (1.0 - float(k) / 3.0))

	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = MUSIC_RATE
	wav.stereo = false
	wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
	wav.loop_begin = 0
	wav.loop_end = total
	wav.data = data
	return wav


func _mix_kick(data: PackedByteArray, start_time: float) -> void:
	# A mellow low thump sweeping down into the body of the kick.
	var num := int(0.15 * MUSIC_RATE)
	var start := int(start_time * MUSIC_RATE)
	for i in range(num):
		var t := float(i) / MUSIC_RATE
		var env := pow(1.0 - t / 0.15, 2.0)
		var freq := 100.0 - 55.0 * (t / 0.15)
		var sample := sin(TAU * freq * t) * env * 0.5
		_add_to_sample(data, start + i, sample)


func _mix_snare(data: PackedByteArray, start_time: float) -> void:
	# A soft brush tick — noise under a fast decay, never a snap.
	var num := int(0.09 * MUSIC_RATE)
	var start := int(start_time * MUSIC_RATE)
	for i in range(num):
		var t := float(i) / float(num)
		var sample := (randf() * 2.0 - 1.0) * (1.0 - t) * 0.12
		_add_to_sample(data, start + i, sample)


func _mix_hat(data: PackedByteArray, start_time: float, accented: bool) -> void:
	# A whisper hat tick, quieter on the off-8ths.
	var num := int(0.03 * MUSIC_RATE)
	var start := int(start_time * MUSIC_RATE)
	var gain := 0.05 if accented else 0.03
	for i in range(num):
		var t := float(i) / float(num)
		var sample := (randf() * 2.0 - 1.0) * (1.0 - t) * gain
		_add_to_sample(data, start + i, sample)


func _add_to_sample(data: PackedByteArray, index: int, value: float) -> void:
	# Mix one float sample into the 16-bit buffer, clamped.
	if index < 0 or index * 2 + 1 >= data.size():
		return
	var cur := data.decode_s16(index * 2)
	var mixed := int(clampf(float(cur) + value * 32767.0, -32767.0, 32767.0))
	data.encode_s16(index * 2, mixed)


func _build_ambience() -> AudioStreamWAV:
	# The meadow's breath (visuals/01-gameplay.png zone beats): soft wind
	# under slow gusts, a bright brook flutter, and sparse birdsong trills —
	# layered under the beat. A one-second crossfade of the tail into the
	# head lets the noise-based layers loop seamlessly.
	var duration := 12.0
	var total := int(duration * MUSIC_RATE)
	var fade := MUSIC_RATE  # the 1 s crossfade tail
	var render := total + fade
	var data := PackedByteArray()
	data.resize(render * 2)
	var low := 0.0  # wind lowpass state
	var prev := 0.0  # brook highpass state
	for i in range(render):
		var t := float(i) / MUSIC_RATE
		# Wind: lowpassed noise under a gust swell whose phase is locked to
		# the loop length, so it wraps cleanly.
		var gust := 0.6 + 0.4 * sin(TAU * t / duration)
		var noise := randf() * 2.0 - 1.0
		low += (noise - low) * 0.02
		var wind := low * 0.35 * gust
		# Brook: bright fluttering noise, quiet and quick.
		var flutter := 0.5 + 0.5 * sin(TAU * 13.0 * t / duration)
		var high := noise - prev
		prev = noise
		var brook := high * 0.05 * flutter
		var int16 := int(clampf(wind + brook, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	# Birdsong: sparse two-note trills through the middle of the loop.
	for chirp_index in range(5):
		var start := int((2.0 + randf() * 8.0) * MUSIC_RATE)
		_mix_chirp(data, start)
	# Crossfade the tail into the head so the loop wraps without a click.
	for i in range(fade):
		var tail := data.decode_s16((total + i) * 2)
		var head := data.decode_s16(i * 2)
		var weight := float(fade - i) / float(fade)
		var mixed := int(clampf(float(head) + float(tail) * weight, -32767.0, 32767.0))
		data.encode_s16(i * 2, mixed)
	data.resize(total * 2)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = MUSIC_RATE
	wav.stereo = false
	wav.loop_mode = AudioStreamWAV.LOOP_FORWARD
	wav.loop_begin = 0
	wav.loop_end = total
	wav.data = data
	return wav


func _mix_chirp(data: PackedByteArray, start: int) -> void:
	# A little two-note birdsong trill — quick upward sine sweeps.
	for note in range(2):
		var base := start + note * int(0.12 * MUSIC_RATE)
		var num := int(0.1 * MUSIC_RATE)
		var f0 := 2200.0 + randf() * 600.0
		for i in range(num):
			var t := float(i) / float(num)
			var freq := f0 + 900.0 * t
			var env := sin(PI * t)
			var sample := sin(TAU * freq * float(i) / MUSIC_RATE) * env * 0.08
			_add_to_sample(data, base + i, sample)


func _build_thud(duration: float, volume: float, damp: float) -> AudioStreamWAV:
	# A soft thump — lowpassed noise under a fast decay. A smaller damp
	# means a deeper thud: landings rumble lower than footsteps.
	var sample_rate := 22050
	var num := int(duration * sample_rate)
	var data := PackedByteArray()
	data.resize(num * 2)
	var low := 0.0
	for i in range(num):
		var t := float(i) / float(num)
		var noise := randf() * 2.0 - 1.0
		low += (noise - low) * damp
		var sample := low * (1.0 - t) * volume
		var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav


func _build_sweep(
	start_freq: float, end_freq: float, duration: float, volume: float
) -> AudioStreamWAV:
	# A gentle upward sine sweep — the little "hup" of a jump, never shrill.
	var sample_rate := 22050
	var num := int(duration * sample_rate)
	var data := PackedByteArray()
	data.resize(num * 2)
	var phase := 0.0
	for i in range(num):
		var t := float(i) / float(num)
		var freq := lerpf(start_freq, end_freq, t)
		phase += TAU * freq / float(sample_rate)
		var env := sin(PI * t)
		var sample := sin(phase) * env * volume
		var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav


func _build_creak() -> AudioStreamWAV:
	# A slow, wobbly low sweep — the vine gate creaking open.
	var sample_rate := 22050
	var duration := 0.45
	var num := int(duration * sample_rate)
	var data := PackedByteArray()
	data.resize(num * 2)
	var phase := 0.0
	for i in range(num):
		var t := float(i) / float(num)
		var freq := 160.0 + 60.0 * t + sin(TAU * 8.0 * t) * 15.0
		phase += TAU * freq / float(sample_rate)
		var env := sin(PI * t) * 0.22
		var sample := sin(phase) * env
		var int16 := int(clampf(sample, -1.0, 1.0) * 32767.0)
		data.encode_s16(i * 2, int16)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav


func _build_note_seq(
	freqs: Array[float], note_dur: float, gap: float, volume: float
) -> AudioStreamWAV:
	# A gentle sequence of soft sine notes — the plinth's rune chime and the
	# Wonder Gate completion flourish. Notes ring out and overlap slightly.
	var sample_rate := 22050
	var total_dur := note_dur + gap * float(freqs.size() - 1)
	var num := int(total_dur * sample_rate)
	var data := PackedByteArray()
	data.resize(num * 2)
	var note_num := int(note_dur * sample_rate)
	for k in range(freqs.size()):
		var base := int(gap * float(k) * sample_rate)
		var freq: float = freqs[k]
		for i in range(note_num):
			var t := float(i) / float(sample_rate)
			var env := (1.0 - float(i) / float(note_num)) * volume
			var sample := sin(TAU * freq * t) * env
			_add_to_sample(data, base + i, sample)
	var wav := AudioStreamWAV.new()
	wav.format = AudioStreamWAV.FORMAT_16_BITS
	wav.mix_rate = sample_rate
	wav.stereo = false
	wav.data = data
	return wav
