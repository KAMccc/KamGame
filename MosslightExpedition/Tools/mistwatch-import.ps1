param(
    [Parameter(Mandatory)] [string] $Pack,
    [Parameter(Mandatory)] [string] $Project
)

$ErrorActionPreference = 'Stop'
$sprites = [ordered]@{
    'tower' = 'tower_taller_1'
    'tower_ruin' = 'tower_taller_2'
    'reed' = 'Environment Chapter 1_2'
    'brush' = 'Environment Chapter 1_3'
    'ground_decal' = 'Chapter1_Ground'
    'pack_lantern' = 'booster1_v2_0'
    'pack_lantern_open' = 'booster1_v2_1'
    'pack_ember' = 'boosterMagic_v2_0'
    'pack_ember_open' = 'boosterMagic_v2_1'
    'panel' = 'Window_Gray'
    'button_primary' = 'Button_Green'
    'button_secondary' = 'Button_OffWhite'
    'meter' = 'Slider_Background'
}
$actors = [ordered]@{
    'ally_guard' = 'hero_knight'
    'ally_ranger' = 'hero_ranger'
    'ally_spark' = 'hero_pyromancer'
    'enemy_grub' = 'monster_caveling'
    'enemy_spitter' = 'monster_spiderMid'
    'enemy_brute' = 'monster_pyramid'
}
foreach ($actor in $actors.GetEnumerator()) {
    foreach ($pose in 0..3) {
        $sprites.Add("$($actor.Key)_$pose", "$($actor.Value)_$pose")
    }
}

$files = [ordered]@{
    'sand_tile' = 'extras/marsh-floor-tile.png'
    'tower_idle' = 'extras/beacon-idle.png'
    'slate' = 'extras/slate-cluster.png'
}
foreach ($sprite in $sprites.GetEnumerator()) {
    $files.Add($sprite.Key, "assets/Sprite/$($sprite.Value).png")
}

$manifest = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $Pack '替换清单.json') | ConvertFrom-Json
$hashes = @{}
foreach ($entry in @($manifest.files) + @($manifest.extras)) {
    $hashes[$entry.file] = $entry.sha256
}
$destination = Join-Path $Project 'Assets/Resources/BattleArt'
New-Item -ItemType Directory -Path $destination -Force | Out-Null
foreach ($file in $files.GetEnumerator()) {
    $source = Join-Path $Pack $file.Value
    $digest = (Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash
    if ($digest -ne $hashes[$file.Value]) { throw "Manifest mismatch for $($file.Value)" }
    Copy-Item -LiteralPath $source -Destination (Join-Path $destination ($file.Key + '.png'))
}
"Imported and verified $($files.Count) original Mistwatch sprites and textures."
