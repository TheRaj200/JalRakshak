$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
  $bunCommand = Get-Command bun -ErrorAction SilentlyContinue
  $localBun = Join-Path $PSScriptRoot '.tools\node_modules\bun\bin\bun.exe'
  if ($bunCommand) { & $bunCommand.Source run dev }
  elseif (Test-Path -LiteralPath $localBun) { & $localBun run dev }
  else { throw 'Install Bun, then run bun install and follow README.md to initialize the database.' }
  exit $LASTEXITCODE
} finally { Pop-Location }
