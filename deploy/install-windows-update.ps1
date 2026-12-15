param([Parameter(Mandatory=$true)][string]$ConfigPath,[Parameter(Mandatory=$true)][string]$AgentDirectory,[Parameter(Mandatory=$true)][string]$Python)
$ErrorActionPreference="Stop"
$who=[System.Security.Principal.WindowsIdentity]::GetCurrent()
$c=Get-Content -LiteralPath $ConfigPath -Raw | ConvertFrom-Json
$repo=(Resolve-Path $c.currentRepo).Path
$agent=[IO.Path]::GetFullPath($AgentDirectory)
if($agent -eq $repo -or $agent.StartsWith($repo+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw "Install outside source"}
if(Get-ScheduledTask -TaskName "NTUNHS-Campus-AutoUpdate" -ErrorAction SilentlyContinue){throw "Task exists; inspect before replacement"}
if(Get-NetTCPConnection -LocalPort 3212 -State Listen -ErrorAction SilentlyContinue){throw "Stop old supervisor first; keep database"}
if($agent.Contains('"') -or $Python.Contains('"')){throw "Invalid path"}
New-Item -ItemType Directory -Path $agent -Force | Out-Null
foreach($f in @("windows-update.py","windows-host.py","release-envelope.mjs","release-public.pem")){
 if(Test-Path -LiteralPath (Join-Path $agent $f)){throw "Pinned agent exists"}
 Copy-Item -LiteralPath (Join-Path $PSScriptRoot $f) -Destination (Join-Path $agent $f)
}
$c.publicKey=Join-Path $agent "release-public.pem"
$c | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath (Join-Path $agent "config.json") -Encoding UTF8
foreach($dir in @($agent,$c.stateDirectory,(Split-Path $c.database))){
 New-Item -ItemType Directory -Path $dir -Force | Out-Null
 & icacls.exe $dir /inheritance:r /grant:r ("*"+$who.User.Value+":(OI)(CI)F") "*S-1-5-18:(OI)(CI)F" | Out-Null
 if($LASTEXITCODE -ne 0){throw "Private ACL failed"}
}
$action=New-ScheduledTaskAction -Execute $Python -Argument ('"'+(Join-Path $agent "windows-update.py")+'" --config "'+(Join-Path $agent "config.json")+'"')
$trigger=New-ScheduledTaskTrigger -AtLogOn -User $who.Name
$principal=New-ScheduledTaskPrincipal -UserId $who.Name -LogonType Interactive -RunLevel Limited
$settings=New-ScheduledTaskSettingsSet -StartWhenAvailable -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit ([TimeSpan]::Zero) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName "NTUNHS-Campus-AutoUpdate" -Action $action -Trigger $trigger -Principal $principal -Settings $settings | Out-Null
Start-ScheduledTask -TaskName "NTUNHS-Campus-AutoUpdate"
Write-Output "Verify actual HTTPS, private origin.json and audit.ndjson. AtLogOn requires user sign-in."
