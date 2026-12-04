$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$pptPath = Join-Path $root 'ReDeal_Project_Presentation.pptx'
$renderDir = Join-Path $PSScriptRoot 'rendered'
New-Item -ItemType Directory -Force -Path $renderDir | Out-Null
$app = $null
$deck = $null
try {
  $app = New-Object -ComObject PowerPoint.Application
  $app.Visible = -1
  $app.WindowState = 2
  $deck = $app.Presentations.Open($pptPath, $true, $false, $false)
  $deck.Export($renderDir, 'PNG', 1600, 900)
  Write-Output "Rendered $($deck.Slides.Count) slides to $renderDir"
}
finally {
  if ($deck) { $deck.Close() }
  if ($app) { $app.Quit() }
}
