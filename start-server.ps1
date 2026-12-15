# Frontier Kart Racing - Zero-Dependency Local Development Server (PowerShell)
param(
  [int]$Port = 8080
)

$Root = [System.IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$RootWithSep = if ($Root.EndsWith([System.IO.Path]::DirectorySeparatorChar)) { $Root } else { $Root + [System.IO.Path]::DirectorySeparatorChar }
$Prefix = "http://localhost:$Port/"

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".mjs"  = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".svg"  = "image/svg+xml"
  ".png"  = "image/png"
  ".jpg"  = "image/jpeg"
  ".ico"  = "image/x-icon"
}

$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "==================================================" -ForegroundColor Cyan
Write-Host "  FRONTIER KART RACING - Local Dev Server" -ForegroundColor Yellow
Write-Host "  URL : $Prefix" -ForegroundColor Green
Write-Host "  Tekan Ctrl+C untuk menghentikan server." -ForegroundColor Gray
Write-Host "==================================================" -ForegroundColor Cyan

try {
  while ($Listener.IsListening) {
    $Context = $Listener.GetContext()
    $Req = $Context.Request
    $Res = $Context.Response

    $RelPath = [System.Uri]::UnescapeDataString($Req.Url.AbsolutePath.TrimStart('/'))
    if ([string]::IsNullOrWhiteSpace($RelPath)) {
      $RelPath = "index.html"
    }

    # Strict canonical path traversal check
    $CandidatePath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelPath))
    $IsInsideRoot = $CandidatePath.StartsWith($RootWithSep, [System.StringComparison]::OrdinalIgnoreCase)

    if (-not $IsInsideRoot) {
      $Res.StatusCode = 403
      $Msg = [System.Text.Encoding]::UTF8.GetBytes("403 Forbidden")
      $Res.OutputStream.Write($Msg, 0, $Msg.Length)
    } elseif ((Test-Path $CandidatePath) -and -not (Get-Item $CandidatePath).PSIsContainer) {
      $Ext = [System.IO.Path]::GetExtension($CandidatePath).ToLowerInvariant()
      $Res.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { "application/octet-stream" }
      $Res.Headers.Add("Cache-Control", "no-cache")
      $Bytes = [System.IO.File]::ReadAllBytes($CandidatePath)
      $Res.ContentLength64 = $Bytes.Length
      $Res.StatusCode = 200
      $Res.OutputStream.Write($Bytes, 0, $Bytes.Length)
    } else {
      $Res.StatusCode = 404
      $Msg = [System.Text.Encoding]::UTF8.GetBytes("404 Not Found: $RelPath")
      $Res.OutputStream.Write($Msg, 0, $Msg.Length)
    }

    $Res.OutputStream.Close()
  }
} finally {
  $Listener.Stop()
  $Listener.Close()
}
