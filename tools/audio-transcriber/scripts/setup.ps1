$ErrorActionPreference = "Stop"

$pythonCandidates = @(
  "$env:LOCALAPPDATA\Programs\Python\Python311\python.exe",
  "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe"
)

$python = $pythonCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $python) {
  $pythonCommand = Get-Command python -ErrorAction SilentlyContinue
  if ($pythonCommand) {
    $python = $pythonCommand.Source
  }
}

if (-not $python) {
  throw "Python nao encontrado. Instale Python 3.11+ e rode este script novamente."
}

$venvPath = Join-Path $PSScriptRoot "..\.venv"
$venvPython = Join-Path $venvPath "Scripts\python.exe"
$requirements = Join-Path $PSScriptRoot "..\python\requirements.txt"

if (-not (Test-Path $venvPython)) {
  & $python -m venv $venvPath
}

& $venvPython -m pip install --upgrade pip
& $venvPython -m pip install -r $requirements
