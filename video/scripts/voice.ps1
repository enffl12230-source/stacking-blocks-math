param([switch]$ProcessFilm)
$ErrorActionPreference = 'Stop'
$task = if ($ProcessFilm) { 'voice:process' } else { 'voice:trailer' }
npm.cmd --prefix (Join-Path $PSScriptRoot '..') run $task
exit $LASTEXITCODE
