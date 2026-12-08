$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$distDir = Join-Path $projectRoot 'dist'
$stageDir = Join-Path $distDir 'staging'
$zipPath = Join-Path $distDir 'blackout2-crazygames.zip'

if (Test-Path $stageDir) {
    Remove-Item -Recurse -Force $stageDir
}
if (Test-Path $zipPath) {
    Remove-Item -Force $zipPath
}

New-Item -ItemType Directory -Force -Path $stageDir | Out-Null

# Copy required runtime files and folders
$includeFiles = @('index.html', 'game.js', 'cutscenes.js')
foreach ($file in $includeFiles) {
    Copy-Item -Path (Join-Path $projectRoot $file) -Destination (Join-Path $stageDir $file) -Force
}

$includeDirs = @('js', 'css', 'vendor', 'assets')
foreach ($dir in $includeDirs) {
    $src = Join-Path $projectRoot $dir
    if (Test-Path $src) {
        Copy-Item -Path $src -Destination (Join-Path $stageDir $dir) -Recurse -Force
    }
}

# Remove unused/legacy audio & uncompressed duplicate assets from staged assets
$unusedAssets = @(
    (Join-Path $stageDir 'assets\Sounds\ghost.wav'),
    (Join-Path $stageDir 'assets\Sounds\ghostband.mp3'),
    (Join-Path $stageDir 'assets\Sounds\ghostbreath.flac'),
    (Join-Path $stageDir 'assets\Sounds\ghost_1.flac'),
    (Join-Path $stageDir 'assets\Sounds\ghost_2.flac'),
    (Join-Path $stageDir 'assets\altar_cleansed.png'),
    (Join-Path $stageDir 'assets\altar_cursed.png'),
    (Join-Path $stageDir 'assets\story_slide_1.png'),
    (Join-Path $stageDir 'assets\story_slide_2.png'),
    (Join-Path $stageDir 'assets\story_slide_3.png'),
    (Join-Path $stageDir 'assets\story_slide_ghosts.png'),
    (Join-Path $stageDir 'assets\victory_slide_1.png'),
    (Join-Path $stageDir 'assets\victory_slide_2.png'),
    (Join-Path $stageDir 'assets\victory_slide_3.png'),
    (Join-Path $stageDir 'assets\images\cover.png'),
    (Join-Path $stageDir 'assets\images\Ghost.png')
)
foreach ($unused in $unusedAssets) {
    if (Test-Path $unused) {
        Remove-Item -Force $unused
    }
}

# Verify root index.html exists
if (-not (Test-Path (Join-Path $stageDir 'index.html'))) {
    throw 'index.html missing from staging root!'
}

# Package with index.html at zip root
Compress-Archive -Path (Join-Path $stageDir '*') -DestinationPath $zipPath -CompressionLevel Optimal

$stagedFiles = Get-ChildItem -Recurse -File -Path $stageDir
$totalBytes = ($stagedFiles | Measure-Object -Property Length -Sum).Sum
$zipBytes = (Get-Item $zipPath).Length

Write-Host "CrazyGames package created: $zipPath"
Write-Host ("Files: {0} (limit <= 1500)" -f $stagedFiles.Count)
Write-Host ("Uncompressed size: {0:N2} MB (initial <= 50 MB, total <= 250 MB)" -f ($totalBytes / 1MB))
Write-Host ("Compressed zip size: {0:N2} MB" -f ($zipBytes / 1MB))
