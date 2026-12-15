# unenroll-chrome.ps1
# Retire la gestion d'entreprise de Google Chrome sur Windows (navigateur seul).
# Ne touche pas au systeme, ne desinstalle rien : supprime les politiques et les
# jetons d'enrolement, puis vide le cache de politique du profil.
#
# Usage : powershell -NoProfile -ExecutionPolicy Bypass -File unenroll-chrome.ps1
#         -DryRun  -> affiche ce qui serait supprime, ne supprime rien.

param([switch]$DryRun)

$ErrorActionPreference = "SilentlyContinue"

$stamp = Get-Date -Format "yyyyMMdd-HHmm"
$desktop = [Environment]::GetFolderPath("Desktop")
$backup = Join-Path $desktop "chrome-policy-$stamp.reg"
$backupUser = Join-Path $desktop "chrome-policy-user-$stamp.reg"

$keys = @(
    "HKLM:\SOFTWARE\Policies\Google\Chrome",
    "HKCU:\SOFTWARE\Policies\Google\Chrome",
    "HKLM:\SOFTWARE\Google\Chrome\Enrollment",
    "HKLM:\SOFTWARE\Google\Chrome\DMToken",
    "HKLM:\SOFTWARE\Google\Chrome\CloudManagement",
    "HKLM:\SOFTWARE\Google\Update\ClientState\{8A69D345-D564-463c-AFF1-A69D9E530F96}\Enrollment"
)

$dirs = @(
    "$env:ProgramData\Google\Chrome\Policy",
    "$env:LOCALAPPDATA\Google\Chrome\User Data\Policy",
    "$env:LOCALAPPDATA\Google\Chrome\User Data\Device Policy",
    "$env:LOCALAPPDATA\Google\Chrome\User Data\Snapshots"
)

Write-Host ""
Write-Host "=== politiques Google presentes avant ===" -ForegroundColor Cyan
Get-ChildItem "HKLM:\SOFTWARE\Policies\Google" -Recurse |
    Select-Object -ExpandProperty Name

if ($DryRun) {
    Write-Host ""
    Write-Host "--- mode analyse : rien ne sera supprime ---" -ForegroundColor Yellow
    foreach ($k in $keys) { if (Test-Path $k) { Write-Host "clé    $k" } }
    foreach ($d in $dirs) { if (Test-Path $d) { Write-Host "dossier $d" } }
    return
}

# 1. sauvegarde
reg export "HKLM\SOFTWARE\Policies\Google\Chrome" $backup /y | Out-Null
reg export "HKCU\SOFTWARE\Policies\Google\Chrome" $backupUser /y | Out-Null
Write-Host ""
Write-Host "sauvegarde : $backup" -ForegroundColor Green

# 2. Chrome doit etre ferme, sinon il reecrit son cache en partant
Get-Process chrome -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Seconds 2

# 3. politiques + jetons
foreach ($k in $keys) {
    if (Test-Path $k) {
        Remove-Item $k -Recurse -Force
        Write-Host "supprime  $k"
    }
}

# 4. cache de politique
foreach ($d in $dirs) {
    if (Test-Path $d) {
        Remove-Item $d -Recurse -Force
        Write-Host "supprime  $d"
    }
}

# 5. GPO : si la machine est dans un domaine, un GPO peut tout remettre
Write-Host ""
Write-Host "=== GPO liees a Chrome ===" -ForegroundColor Cyan
gpresult /r /scope:computer | Select-String -Pattern "Chrome|Google" -Context 0,1

# 6. verification
Write-Host ""
Write-Host "=== restant ===" -ForegroundColor Cyan
$left = Get-ChildItem "HKLM:\SOFTWARE\Policies\Google" -Recurse | Select-Object -ExpandProperty Name
if ($left) { $left } else { Write-Host "aucune politique Google restante" -ForegroundColor Green }

Write-Host ""
Write-Host "Ouvre chrome://policy, clique 'Recharger les politiques'." -ForegroundColor Green
Write-Host "Bandeau encore la ? lance: gpupdate /force puis relance ce script." -ForegroundColor Yellow
