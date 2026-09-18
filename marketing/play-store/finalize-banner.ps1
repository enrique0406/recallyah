param([int]$TW=1024,[int]$TH=500)
Add-Type -AssemblyName System.Drawing
$root="C:\Users\david\recallyah\marketing\play-store"
$raw="$root\out\raw\banner.png"
$final="$root\out\google-play"
New-Item -ItemType Directory -Force $final | Out-Null
$dstPath="$final\feature-graphic-1024x500.png"

$src=[System.Drawing.Image]::FromFile($raw)
# 24bpp = sin canal alfa (Google Play rechaza feature graphics con transparencia)
$dst=New-Object System.Drawing.Bitmap($TW,$TH,[System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g=[System.Drawing.Graphics]::FromImage($dst)
$g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.PixelOffsetMode=[System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.SmoothingMode=[System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$g.Clear([System.Drawing.Color]::FromArgb(255,245,237,221))
$g.DrawImage($src,(New-Object System.Drawing.Rectangle(0,0,$TW,$TH)))
$dst.Save($dstPath,[System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose();$dst.Dispose();$src.Dispose()

$chk=New-Object System.Drawing.Bitmap($dstPath)
Write-Host ("exported {0}x{1} ({2}) -> out\google-play\feature-graphic-1024x500.png" -f $chk.Width,$chk.Height,$chk.PixelFormat)
$chk.Dispose()
