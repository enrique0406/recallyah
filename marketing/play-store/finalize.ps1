param([int]$TW=1080,[int]$TH=1920,[string]$outName='google-play',[string]$rawDir='raw')
Add-Type -AssemblyName System.Drawing
$root="C:\Users\david\recallyah\marketing\play-store"
$raw="$root\out\$rawDir"; $final="$root\out\$outName"
if(Test-Path $final){ Remove-Item "$final\*.png" -Force -ErrorAction SilentlyContinue }
New-Item -ItemType Directory -Force $final | Out-Null
$order = @('hoy','asistente','gecko','agua','calendario','notas')

$names=@()
for($i=0;$i -lt $order.Count;$i++){
  $k=$order[$i]
  $fn="{0}-{1}.png" -f ($i+1),$k
  $names+=$fn
  $src=[System.Drawing.Image]::FromFile("$raw\$k.png")
  $dst=New-Object System.Drawing.Bitmap($TW,$TH,[System.Drawing.Imaging.PixelFormat]::Format24bppRgb)
  $g=[System.Drawing.Graphics]::FromImage($dst)
  $g.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.PixelOffsetMode=[System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.SmoothingMode=[System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $g.DrawImage($src,(New-Object System.Drawing.Rectangle(0,0,$TW,$TH)))
  $dst.Save("$final\$fn",[System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose();$dst.Dispose();$src.Dispose()
}
Write-Host ("exported {0} PNGs {1}x{2} -> out\{3}\" -f $order.Count,$TW,$TH,$outName)
$names | ForEach-Object { Write-Host ("  " + $_) }

# ---- contact sheet 3 cols x 2 rows ----
$scale=0.30; $tw=[int]($TW*$scale); $th=[int]($TH*$scale)
$gap=34; $lbl=46; $mtop=90
$cols=3;$rows=2
$sw=$cols*$tw+($cols+1)*$gap
$sh=$mtop+$rows*($th+$lbl)+($rows+1)*$gap
$sheet=New-Object System.Drawing.Bitmap($sw,$sh)
$sg=[System.Drawing.Graphics]::FromImage($sheet)
$sg.SmoothingMode=[System.Drawing.Drawing2D.SmoothingMode]::HighQuality
$sg.InterpolationMode=[System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$sg.Clear([System.Drawing.Color]::FromArgb(255,58,51,64))
$titleFont=New-Object System.Drawing.Font("Segoe UI",22,[System.Drawing.FontStyle]::Bold)
$lblFont=New-Object System.Drawing.Font("Segoe UI",13,[System.Drawing.FontStyle]::Regular)
$white=New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(253,247,236))
$sub=New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(190,180,200))
$sg.DrawString(("Recallyah - {0} - 6 piezas ({1}x{2})" -f $outName,$TW,$TH),$titleFont,$white,$gap,26)
for($i=0;$i -lt $names.Count;$i++){
  $fn=$names[$i]
  $c=$i%$cols;$r=[math]::Floor($i/$cols)
  $x=$gap+$c*($tw+$gap)
  $y=$mtop+$gap+$r*($th+$lbl+$gap)
  $img=[System.Drawing.Image]::FromFile("$final\$fn")
  $sg.DrawImage($img,(New-Object System.Drawing.Rectangle($x,$y,$tw,$th)))
  $img.Dispose()
  $sg.DrawString($fn.Replace('.png',''),$lblFont,$sub,[float]$x,[float]($y+$th+8))
}
$sheet.Save("$root\out\_contact-$outName.png",[System.Drawing.Imaging.ImageFormat]::Png)
$sg.Dispose();$sheet.Dispose()
Write-Host ("contact sheet {0}x{1}" -f $sw,$sh)