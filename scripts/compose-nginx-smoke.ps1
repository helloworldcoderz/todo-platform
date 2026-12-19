# Smoke check for the Compose stack through the todo-ui nginx container.
# Assumes the stack is already up: the "stack is up" signal is the todo-api container's
# Docker health status (its healthcheck calls /health/ready), which CI waits for first.
param(
    [string]$BaseUrl = "http://localhost:8080"
)

$ErrorActionPreference = "Stop"
$base = $BaseUrl.TrimEnd('/')

function Invoke-SmokeRequest([string]$Uri) {
    $request = [System.Net.HttpWebRequest]::Create($Uri)
    $request.Method = "GET"
    $request.AllowAutoRedirect = $false
    try {
        return $request.GetResponse()
    }
    catch [System.Net.WebException] {
        if ($null -eq $_.Exception.Response) { throw }
        return $_.Exception.Response
    }
}

function Read-SmokeBody($Response) {
    $reader = [System.IO.StreamReader]::new($Response.GetResponseStream())
    try { return $reader.ReadToEnd() } finally { $reader.Dispose() }
}

# The UI shell is served.
$page = Invoke-SmokeRequest "$base/"
try {
    if ([int]$page.StatusCode -ne 200) { throw "Expected HTTP 200 from $base/; received $([int]$page.StatusCode)." }
    if (-not $page.ContentType.StartsWith("text/html")) { throw "Expected text/html from $base/; received '$($page.ContentType)'." }
}
finally { $page.Close() }

# Runtime configuration was generated at container start and is never cached.
$config = Invoke-SmokeRequest "$base/config.js"
try {
    if ([int]$config.StatusCode -ne 200) { throw "Expected HTTP 200 from $base/config.js; received $([int]$config.StatusCode)." }
    $cacheControl = $config.Headers["Cache-Control"]
    if ($null -eq $cacheControl -or -not $cacheControl.Contains("no-store")) {
        throw "Expected Cache-Control: no-store on /config.js; received '$cacheControl'."
    }
    if (-not (Read-SmokeBody $config).Contains("window.__TODO_UI_CONFIG__")) {
        throw "Expected /config.js to define window.__TODO_UI_CONFIG__."
    }
}
finally { $config.Close() }

$uri = "$base/v1/todos"
$request = [System.Net.HttpWebRequest]::Create($uri)
$request.Method = "GET"
$request.AllowAutoRedirect = $false

$response = $null
try {
    try {
        $response = $request.GetResponse()
    }
    catch [System.Net.WebException] {
        $response = $_.Exception.Response
        if ($null -eq $response) {
            throw
        }
    }

    $statusCode = [int]$response.StatusCode
    $contentType = $response.ContentType
    $challenge = $response.Headers["WWW-Authenticate"]
    $reader = [System.IO.StreamReader]::new($response.GetResponseStream())
    try {
        $body = $reader.ReadToEnd()
    }
    finally {
        $reader.Dispose()
    }

    if ($statusCode -ne 401) {
        throw "Expected HTTP 401 from $uri without a token; received $statusCode."
    }
    if (-not $contentType.StartsWith("application/problem+json")) {
        throw "Expected application/problem+json; received '$contentType'."
    }
    if ($challenge -ne "Bearer") {
        throw "Expected WWW-Authenticate: Bearer; received '$challenge'."
    }
    if ((ConvertFrom-Json -InputObject $body).status -ne 401) {
        throw "Expected the problem response body to contain status 401."
    }

    Write-Output "Compose/nginx smoke check passed (UI shell, /config.js, and 401 without a token)."
}
finally {
    if ($null -ne $response) {
        $response.Close()
    }
}
