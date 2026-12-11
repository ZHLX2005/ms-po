param(
  [Parameter(Mandatory=$true)][string]$Src,
  [Parameter(Mandatory=$true)][int]$X,
  [Parameter(Mandatory=$true)][int]$Y,
  [Parameter(Mandatory=$true)][int]$W,
  [Parameter(Mandatory=$true)][int]$H,
  [Parameter(Mandatory=$true)][double]$S,
  [Parameter(Mandatory=$true)][string]$Name,
  [string]$OutDir = (Join-Path $env:TEMP 'mspo-scratch')
)
# Crop a region of a score image and save it magnified, for eyeballing the source.
# Output goes to %TEMP%\mspo-scratch by default - never into the repo.
# Keep this file ASCII-only: PowerShell 5.1 reads .ps1 as ANSI without BOM,
# and CJK bytes can turn into quotes that swallow the next lines.
Add-Type -AssemblyName System.Drawing
if (-not (Test-Path $OutDir)) { New-Item -ItemType Directory -Force -Path $OutDir | Out-Null }
$img = [System.Drawing.Image]::FromFile($Src)
$crop = New-Object System.Drawing.Bitmap($W, $H)
$g = [System.Drawing.Graphics]::FromImage($crop)
$g.DrawImage($img, (New-Object System.Drawing.Rectangle(0, 0, $W, $H)), (New-Object System.Drawing.Rectangle($X, $Y, $W, $H)), [System.Drawing.GraphicsUnit]::Pixel)
$g.Dispose()
$big = New-Object System.Drawing.Bitmap([int]($W * $S), [int]($H * $S))
$g2 = [System.Drawing.Graphics]::FromImage($big)
$g2.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g2.DrawImage($crop, 0, 0, [int]($W * $S), [int]($H * $S))
$g2.Dispose()
$out = Join-Path $OutDir $Name
$big.Save($out, [System.Drawing.Imaging.ImageFormat]::Png)
$big.Dispose()
$crop.Dispose()
$img.Dispose()
Write-Output ("saved {0}  <- {1} ({2},{3}) {4}x{5} x{6}" -f $out, (Split-Path $Src -Leaf), $X, $Y, $W, $H, $S)
