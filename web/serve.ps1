param(
    [int]$Port = 8765
)

$Root = $PSScriptRoot
$Prefix = "http://localhost:$Port/"
$Listener = New-Object System.Net.HttpListener
$Listener.Prefixes.Add($Prefix)
$Listener.Start()

Write-Host "ReverbRooms Web Studio running at $Prefix (Press Ctrl+C to stop)" -ForegroundColor Cyan

$MimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.css'  = 'text/css; charset=utf-8'
    '.js'   = 'application/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.wav'  = 'audio/wav'
}

try {
    while ($Listener.IsListening) {
        $Context = $Listener.GetContext()
        $RelPath = $Context.Request.Url.AbsolutePath.TrimStart('/')
        if ([string]::IsNullOrWhiteSpace($RelPath)) { $RelPath = 'index.html' }

        $SafePath = [System.IO.Path]::GetFullPath((Join-Path $Root $RelPath))
        if (-not $SafePath.StartsWith($Root, [System.StringComparison]::OrdinalIgnoreCase) -or -not (Test-Path $SafePath -PathType Leaf)) {
            $Context.Response.StatusCode = 404
            $Context.Response.Close()
            continue
        }

        $Ext = [System.IO.Path]::GetExtension($SafePath).ToLowerInvariant()
        $Context.Response.ContentType = if ($MimeTypes.ContainsKey($Ext)) { $MimeTypes[$Ext] } else { 'application/octet-stream' }
        $Context.Response.AddHeader('Cache-Control', 'no-store')

        $Bytes = [System.IO.File]::ReadAllBytes($SafePath)
        $Context.Response.ContentLength64 = $Bytes.Length
        $Context.Response.OutputStream.Write($Bytes, 0, $Bytes.Length)
        $Context.Response.Close()
    }
} finally {
    $Listener.Stop()
    $Listener.Close()
}
