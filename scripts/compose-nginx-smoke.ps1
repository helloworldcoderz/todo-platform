param(
    [string]$BaseUrl = "http://localhost:8080"
)

$ErrorActionPreference = "Stop"

$uri = "$($BaseUrl.TrimEnd('/'))/v1/todos"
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

    Write-Output "Compose/nginx authentication smoke check passed (401 without a token)."
}
finally {
    if ($null -ne $response) {
        $response.Close()
    }
}
