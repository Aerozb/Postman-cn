# 两种更新偏好保持独立，只共享无 BOM JSON 的原子保存。
function Get-UpdatePreferencePath {
  if (-not $env:APPDATA) { throw '找不到 APPDATA 目录，无法定位自动更新开关配置。' }
  return Join-Path (Join-Path $env:APPDATA 'Postman') 'postman-zh-updates.json'
}

function Get-ZhUpdatePreferencePath {
  if (-not $env:APPDATA) { throw '找不到 APPDATA 目录，无法定位汉化版本检查配置。' }
  return Join-Path (Join-Path $env:APPDATA 'Postman') 'postman-zh-version-check.json'
}

function Read-UpdatePreferenceJson {
  param([string]$Path)
  try {
    $raw = Get-Content -LiteralPath $Path -Raw -Encoding UTF8 -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    if ($raw -is [pscustomobject]) { return $raw }
  } catch { }
  return [pscustomobject]@{}
}

function Write-UpdatePreferenceJson {
  param([string]$Path, [object]$Value)
  $directory = Split-Path -Parent $Path
  [void][IO.Directory]::CreateDirectory($directory)
  $temporary = $Path + '.tmp-' + [guid]::NewGuid().ToString('N')
  try {
    $json = $Value | ConvertTo-Json -Compress -Depth 20
    [IO.File]::WriteAllText($temporary, $json, [Text.UTF8Encoding]::new($false))
    if ([IO.File]::Exists($Path)) { [IO.File]::Replace($temporary, $Path, [NullString]::Value) }
    else { [IO.File]::Move($temporary, $Path) }
  } finally {
    if ([IO.File]::Exists($temporary)) { [IO.File]::Delete($temporary) }
  }
}

function Get-UpdatePreference {
  param([string]$Path)
  $raw = Read-UpdatePreferenceJson $Path
  return ($raw.enabled -is [bool] -and $raw.enabled)
}

function Get-ZhUpdatePreference {
  param([string]$Path)
  $raw = Read-UpdatePreferenceJson $Path
  return -not ($raw.enabled -is [bool] -and -not $raw.enabled)
}

function Set-UpdatePreference {
  param([string]$Path, [bool]$Enabled)
  Write-UpdatePreferenceJson -Path $Path -Value ([ordered]@{ enabled = $Enabled })
}

function Set-ZhUpdatePreference {
  param([string]$Path, [bool]$Enabled)
  $existing = Read-UpdatePreferenceJson $Path
  $values = [ordered]@{}
  foreach ($property in $existing.PSObject.Properties) { $values[$property.Name] = $property.Value }
  $values.enabled = $Enabled
  Write-UpdatePreferenceJson -Path $Path -Value $values
}
