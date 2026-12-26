# Puts one program, framotion 0.11.0, in .framotion\bin in your user folder. Changes nothing else on this computer and needs no administrator rights.
# The version and the checksum are fixed here: a file that differs is not installed.
# Source of the program: https://github.com/samiarif02/framotion/tree/v0.11.0
$ErrorActionPreference = "Stop"
$ProgressPreference = "SilentlyContinue"
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
$version = "v0.11.0"
$want = "3e13d22952eb699400ef402534116382fa7fe3b0984c947f0ce3b1a12d8d5a31"
$bin = Join-Path $HOME ".framotion\bin"
$work = Join-Path ([IO.Path]::GetTempPath()) ("framotion-" + [Guid]::NewGuid())
New-Item -ItemType Directory -Force $work, $bin | Out-Null
try {
  $zip = Join-Path $work "framotion.zip"
  Invoke-WebRequest -UseBasicParsing "https://github.com/samiarif02/framotion/releases/download/$version/framotion-windows-x64.zip" -OutFile $zip
  if ((Get-FileHash $zip -Algorithm SHA256).Hash -ne $want) { throw "Framotion was not installed: the download does not match its checksum" }
  Expand-Archive $zip (Join-Path $work "fm")
  Copy-Item -Force (Join-Path $work "fm\framotion.exe") $bin
  $fm = Join-Path $bin "framotion.exe"
  Write-Host "$(& $fm version) is in $fm"
  if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { Write-Host "It needs ffmpeg, which is missing: winget install ffmpeg" }
} finally {
  Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
}
