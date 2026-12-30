# Installs the app as a person would, opens it, and removes it again.
$ErrorActionPreference = "Stop"
$setup = Get-ChildItem release/*.exe | Select-Object -First 1
Start-Process $setup.FullName -ArgumentList "/S" -Wait
$folder = "$env:LOCALAPPDATA\Programs\bigasan-pos"
$exe = "$folder\Bigasan POS.exe"
if (-not (Test-Path $exe)) { throw "The app was not installed in $folder" }

function Wait-Window {
  Start-Process $exe
  foreach ($i in 1..60) {
    Start-Sleep 1
    $open = Get-Process "Bigasan POS" -ErrorAction SilentlyContinue |
      Where-Object MainWindowTitle -eq "Bigasan POS"
    if ($open) { return }
  }
  throw "The app did not open"
}
function Stop-App {
  Get-Process "Bigasan POS" -ErrorAction SilentlyContinue | Stop-Process -Force
  Start-Sleep 2
}
Wait-Window
Stop-App

# Other programs must not be able to attach to the window.
$debug = Start-Process $exe -ArgumentList "--remote-debugging-port=9333" -PassThru
Start-Sleep 5
if (-not $debug.HasExited) { throw "The app allows remote debugging" }

# A changed program file must not start.
$asar = "$folder\resources\app.asar"
$bytes = [IO.File]::ReadAllBytes($asar)
$original = $bytes.Clone()
$text = [Text.Encoding]::Latin1.GetString($bytes)
$at = $text.IndexOf("The Windows app. It shows")
if ($at -lt 0) { throw "Could not find the text to change" }
$bytes[$at] = [byte][char]"X"
[IO.File]::WriteAllBytes($asar, $bytes)
$changed = Start-Process $exe -PassThru
Start-Sleep 5
if (-not $changed.HasExited) { throw "The app starts with changed files" }
[IO.File]::WriteAllBytes($asar, $original)
Stop-App

$data = "$env:APPDATA\bigasan-pos"
if (-not (Test-Path $data)) { $data = "$env:APPDATA\Bigasan POS" }
if (-not (Test-Path $data)) { throw "No records folder" }
Start-Process "$folder\Uninstall Bigasan POS.exe" -ArgumentList "/S" -Wait
Start-Sleep 5
if (Test-Path $exe) { throw "The app was not removed" }
if (-not (Test-Path $data)) { throw "Removing the app deleted the records" }
Write-Output "Installed, opened, protected and removed. The records stayed."
