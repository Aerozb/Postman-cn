# 下载与发布共用的 Windows 静态代理解析；调用方决定如何应用。
function ConvertFrom-WindowsProxy {
  param([object]$Settings)
  if ($null -eq $Settings -or $Settings.ProxyEnable -ne 1 -or -not $Settings.ProxyServer) { return $null }
  $server = ([string]$Settings.ProxyServer).Trim()
  $addresses = @{}
  if ($server.Contains('=')) {
    foreach ($part in ($server -split ';')) {
      if ($part -match '^\s*(https?)\s*=\s*(.+?)\s*$') { $addresses[$Matches[1].ToLowerInvariant()] = $Matches[2] }
    }
  } else {
    $addresses.https = $server
    $addresses.http = $server
  }
  # 只有 http= 的按协议代理并不代理 GitHub HTTPS，保持 Windows 的原意。
  if (-not $addresses.https) { return $null }
  foreach ($protocol in @($addresses.Keys)) {
    $address = [string]$addresses[$protocol]
    if ($address -notmatch '^[a-z][a-z0-9+.-]*://') { $address = 'http://' + $address }
    $uri = $null
    if (-not [Uri]::TryCreate($address, [UriKind]::Absolute, [ref]$uri) -or $uri.Scheme -notin @('http', 'https') -or -not $uri.Host -or $uri.Query -or $uri.Fragment -or $uri.AbsolutePath -ne '/') { return $null }
    $addresses[$protocol] = $uri.AbsoluteUri.TrimEnd('/')
  }
  # 排除表也随静态系统代理继承；显式 NO_PROXY 在调用处保持优先。
  $bypass = @()
  foreach ($entry in (([string]$Settings.ProxyOverride) -split ';')) {
    $entry = $entry.Trim()
    if (-not $entry) { continue }
    if ($entry -eq '<local>') { $bypass += @('localhost', '127.0.0.1', '::1') }
    else { $bypass += $entry }
  }
  return [pscustomobject]@{ Https = $addresses.https; Http = $addresses.http; NoProxy = ($bypass -join ',') }
}

function Get-PostmanSystemProxy {
  foreach ($name in @('HTTPS_PROXY', 'HTTP_PROXY', 'ALL_PROXY')) {
    if (-not [string]::IsNullOrWhiteSpace([Environment]::GetEnvironmentVariable($name, 'Process'))) { return $null }
  }
  $settings = Get-ItemProperty -LiteralPath 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Internet Settings' -ErrorAction Stop
  return ConvertFrom-WindowsProxy $settings
}
