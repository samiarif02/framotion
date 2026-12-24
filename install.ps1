# Puts the framotion program in .framotion\bin in your user folder. Changes nothing else on this computer.
#   irm https://raw.githubusercontent.com/samiarif02/framotion/main/install.ps1 | iex
# With the PostyFrames renderer and the templates:
#   $env:FRAMOTION_WITH = "postyframes"; irm https://raw.githubusercontent.com/samiarif02/framotion/main/install.ps1 | iex
& {
  $ErrorActionPreference = "Stop"
  $ProgressPreference = "SilentlyContinue"
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $repo = "https://github.com/samiarif02/framotion"
  $from = if ($env:FRAMOTION_VERSION) { "$repo/releases/download/$env:FRAMOTION_VERSION" } else { "$repo/releases/latest/download" }
  $root = if ($env:FRAMOTION_HOME) { $env:FRAMOTION_HOME } else { Join-Path $HOME ".framotion" }
  $bin = Join-Path $root "bin"
  $work = Join-Path ([IO.Path]::GetTempPath()) ("framotion-" + [Guid]::NewGuid())
  New-Item -ItemType Directory -Force $work, $bin | Out-Null

  function Get-Checked($url, $name, $want) {
    $to = Join-Path $work $name
    Invoke-WebRequest -UseBasicParsing $url -OutFile $to
    if (-not $want -or (Get-FileHash $to -Algorithm SHA256).Hash -ne $want) { throw "Framotion was not installed: $name does not match its checksum" }
    $to
  }

  try {
    $sums = Join-Path $work "sums"
    Invoke-WebRequest -UseBasicParsing "$from/SHA256SUMS" -OutFile $sums
    $sum = @{}
    Get-Content $sums | ForEach-Object { $p = $_ -split "\s+"; $sum[$p[1]] = $p[0] }

    Expand-Archive (Get-Checked "$from/framotion-windows-x64.zip" "framotion-windows-x64.zip" $sum["framotion-windows-x64.zip"]) (Join-Path $work "fm")
    Copy-Item -Force (Join-Path $work "fm\framotion.exe") $bin
    $fm = Join-Path $bin "framotion.exe"
    Write-Host "$(& $fm version) is in $fm"

    if ($env:FRAMOTION_WITH -eq "postyframes") {
      # The version our templates are tested with.
      $v = "0.9.30"
      $name = "postyframes-v$v-windows-x64.zip"
      $url = "https://github.com/xhusnain/postyframes/releases/download/v$v/$name"
      $sumFile = Join-Path $work "pf-sum"
      Invoke-WebRequest -UseBasicParsing "$url.sha256" -OutFile $sumFile
      Expand-Archive (Get-Checked $url $name ((Get-Content $sumFile -TotalCount 1) -split "\s+")[0]) (Join-Path $work "pf")
      Copy-Item -Force (Get-ChildItem (Join-Path $work "pf") -Recurse -Filter "postyframes.exe" | Select-Object -First 1).FullName $bin
      $t = Get-Checked "$from/framotion-templates.tar.gz" "framotion-templates.tar.gz" $sum["framotion-templates.tar.gz"]
      $old = Join-Path $root "templates"
      if (Test-Path $old) { Remove-Item -Recurse -Force $old }
      & "$env:SystemRoot\System32\tar.exe" -xzf $t -C $root
      if ($LASTEXITCODE -ne 0) { throw "the templates could not be unpacked" }
      Write-Host "PostyFrames $v and the templates are in $root"
      Write-Host "Next: $fm setup --approver <your name>"
    }
    if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { Write-Host "It needs ffmpeg, which is missing: winget install ffmpeg" }
    Write-Host "Try it: $fm check video.mp4"
  } finally {
    Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
  }
}
