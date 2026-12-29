class_name Palette
## Concept-art palette (visuals/02-hero.png) shared by all code-drawn visuals.

const BERET_YELLOW := Color(0.902, 0.722, 0.0, 1.0)  # E6B800
# The hero's cloak (the contract's "olive cloak") — hero-owned, never
# repointed by world scripts. The painterly-push probe documents what the
# sheet's cloak actually reads: PROBE hero_cloak_0 #77693A (a warm
# olive-brown; the sheet has no green-family pixels) — the value stays
# per the art contract either way.
const CLOAK_OLIVE := Color(0.361, 0.478, 0.255, 1.0)  # 5C7A41
const TUNIC_CREAM := Color(0.961, 0.941, 0.890, 1.0)  # F5F0E3
const BOOT_BROWN := Color(0.545, 0.369, 0.235, 1.0)  # 8B5E3C
const BLUSH_PINK := Color(0.949, 0.812, 0.753, 1.0)  # F2CFC0
const INK_DARK := Color(0.12, 0.11, 0.10, 1.0)
# World greens — every value sampled from visuals/01-gameplay.png via the
# plan probe (.opencode/plans/wonderland-painterly-push/probe_palette.gd);
# the probe's printed rows are each constant's documented source.
# The mid green of the reference's foliage — darker, cooler and more
# saturated than the olive it replaces. PROBE green_mid_0 #475C37.
const SAGE_GREEN := Color(0.278, 0.361, 0.216, 1.0)  # 475C37
# The dominant ground-mass green. PROBE green_0 #364A26 (population top).
const SAGE_DEEP := Color(0.212, 0.290, 0.149, 1.0)  # 364A26
# The lit accent band — the reference's tufts read olive-gold, not lemon.
# PROBE green_lit_0 #869548.
const TUFT_YELLOW := Color(0.525, 0.584, 0.282, 1.0)  # 869548
# The bright band — pale sunlit green, the canopy top tone.
# PROBE green_bright_0 #B9C38B.
const EMERALD_BRIGHT := Color(0.725, 0.765, 0.545, 1.0)  # B9C38B
# The deep-fern shadow — the reference's darkest green, the cool end of
# its warm-cool separation. PROBE deep_0 #273918.
const FERN_DEEP := Color(0.153, 0.224, 0.094, 1.0)  # 273918
# The honey accent family. PROBE warm_0 #F8A878.
const HONEY_ACCENT := Color(0.973, 0.659, 0.471, 1.0)  # F8A878
# The reference's stones read cool bright cream, not warm mid grey.
# PROBE stone_1 #D7DBEC (the darker member of the stone family — the most
# separation from the cream HUD pill).
const STONE_GREY := Color(0.843, 0.859, 0.925, 1.0)  # D7DBEC
# Fire palette from visuals/06-puzzle-embers.png (untouched by the
# painterly-push retune).
const EMBER_RED := Color(0.863, 0.078, 0.235, 1.0)  # DC143C
const EMBER_ORANGE := Color(1.0, 0.549, 0.0, 1.0)  # FF8C00
const FLAME_GOLD := Color(1.0, 0.843, 0.0, 1.0)  # FFD700
