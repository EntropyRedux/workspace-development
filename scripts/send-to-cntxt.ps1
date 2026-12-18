param(
    [Parameter(Mandatory=$false)]
    [string]$Title = "Antigravity Deliverable",

    [Parameter(Mandatory=$false)]
    [string]$AgentHandle = "@agy",

    [Parameter(Mandatory=$false)]
    [string]$BlockId = "",

    [Parameter(Mandatory=$false)]
    [string]$BlockStatus = "ready",

    [Parameter(Mandatory=$false)]
    [string]$BlockTags = "deliverable",

    [Parameter(Mandatory=$false)]
    [string]$Content = "",

    [Parameter(Mandatory=$false)]
    [string]$ContentFile = "",

    [Parameter(Mandatory=$false)]
    [string]$Language = "markdown",

    [Parameter(Mandatory=$false)]
    [string]$FilePath = "",

    [Parameter(Mandatory=$false)]
    [ValidateSet("openTab", "append", "replace", "cursor", "notify", "rpc", "workspaceInfo")]
    [string]$Mode = "openTab",

    [Parameter(Mandatory=$false)]
    [ValidateSet("editor", "tabs", "workspace", "templates", "actions", "notify", "terminal", "blocks")]
    [string]$Domain = "tabs",

    [Parameter(Mandatory=$false)]
    [string]$Action = "",

    [Parameter(Mandatory=$false)]
    [string]$PayloadJson = "{}",

    [Parameter(Mandatory=$false)]
    [string]$NotifyMessage = "",

    [Parameter(Mandatory=$false)]
    [bool]$WrapInCodeBlock = $true
)

$ErrorActionPreference = "Stop"
$configPath = "C:\Projects\LocalActive\.localactive\cntxt_gateway.json"
$cntxtExe   = "C:\Users\mbula\AppData\Local\CNTXT\cntxt.exe"

$config = if (Test-Path $configPath) {
    Get-Content $configPath -Raw | ConvertFrom-Json
} else {
    [PSCustomObject]@{ url = "http://127.0.0.1:9876"; token = "" }
}

$token = if ($env:CNTXT_TOKEN) { $env:CNTXT_TOKEN } else { $config.token }

# Ensure CNTXT is running (use Win32_Process.Create so it survives outside temporary shell Job Objects)
$cntxtProc = Get-Process -Name "cntxt" -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $cntxtProc -and (Test-Path $cntxtExe)) {
    $null = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = "`"$cntxtExe`"" }
    for ($i = 0; $i -lt 12; $i++) {
        Start-Sleep -Milliseconds 500
        $cntxtProc = Get-Process -Name "cntxt" -ErrorAction SilentlyContinue | Select-Object -First 1
        if ($cntxtProc) {
            $connCheck = Get-NetTCPConnection -OwningProcess $cntxtProc.Id -State Listen -ErrorAction SilentlyContinue |
                Where-Object { $_.LocalAddress -eq "127.0.0.1" -and $_.LocalPort -ge 9876 -and $_.LocalPort -le 9885 }
            if ($connCheck) { break }
        }
    }
    # Re-read config after CNTXT auto-syncs cntxt_gateway.json on boot
    if (Test-Path $configPath) {
        $config = Get-Content $configPath -Raw | ConvertFrom-Json
        $token = if ($env:CNTXT_TOKEN) { $env:CNTXT_TOKEN } else { $config.token }
    }
}

# Auto-detect active CNTXT listening port (9876..9885)
$baseUrl = $null
if ($cntxtProc) {
    $conn = Get-NetTCPConnection -OwningProcess $cntxtProc.Id -State Listen -ErrorAction SilentlyContinue |
        Where-Object { $_.LocalAddress -eq "127.0.0.1" -and $_.LocalPort -ge 9876 -and $_.LocalPort -le 9885 } |
        Select-Object -First 1
    if ($conn) {
        $baseUrl = "http://127.0.0.1:$($conn.LocalPort)"
    }
}
if (-not $baseUrl) {
    $baseUrl = if ($env:CNTXT_GATEWAY_URL) { $env:CNTXT_GATEWAY_URL } else { $config.url }
}

if ($ContentFile -and (Test-Path $ContentFile)) {
    $Content = Get-Content $ContentFile -Raw -Encoding UTF8
}

# Enforce mandatory AI/Agent Deliverable CNTXT Rich Container wrapping (`markdown | id=...`)
function Format-DeliverableCodeBlock([string]$rawText, [string]$blockTitle, [string]$agent, [string]$customId, [string]$status, [string]$tags) {
    $trimmed = $rawText.Trim()
    # If already wrapped in a single outer ~~~ or ``` deliverable block, keep as-is
    if ($trimmed -match '^(~~~+|```+)(markdown|deliverable|agent|cntxt)\s*\|' -and $trimmed -match '(~~~+|```+)\s*$') {
        return $rawText
    }
    $timestamp = (Get-Date).ToString("HH:mm")
    $slug = if ($customId) {
        $customId
    } else {
        $clean = ($blockTitle.ToLower() -replace '\.md$','' -replace '[^a-z0-9]+','-').Trim('-')
        if ($clean.Length -gt 28) { $clean = $clean.Substring(0, 28).Trim('-') }
        if (-not $clean) { $clean = "deliverable" }
        $clean
    }
    $safeTitle = ($blockTitle -replace '"', "'") + " ($timestamp)"
    $headerMeta = "id=$slug tags=$tags locked=agent status=$status source=$agent title=`"$safeTitle`""
    # Use ~~~ fence so inner ``` code blocks never collide
    $fence = "~~~"
    while ($trimmed.Contains($fence)) {
        $fence += "~"
    }
    return "${fence}markdown | ${headerMeta}`n${trimmed}`n${fence}`n"
}

if ($WrapInCodeBlock -and $Mode -in @("openTab", "append", "replace", "cursor") -and $Content) {
    $formatted = Format-DeliverableCodeBlock -rawText $Content -blockTitle $Title -agent $AgentHandle -customId $BlockId -status $BlockStatus -tags $BlockTags
    if ($Mode -eq "append") {
        $Content = "`n`n" + $formatted
    } else {
        $Content = $formatted
    }
}

$headers = @{
    "X-CNTXT-Token" = $token
    "Content-Type"  = "application/json; charset=utf-8"
}

try {
    if ($Mode -eq "openTab") {
        $payloadObj = @{
            title    = $Title
            content  = $Content
            language = $Language
        }
        if ($FilePath) {
            $payloadObj["filePath"] = $FilePath
        }
        $body = [System.Text.Encoding]::UTF8.GetBytes(($payloadObj | ConvertTo-Json -Depth 10))
        $res = Invoke-RestMethod -Uri "$baseUrl/api/v1/tabs/open" -Method Post -Headers $headers -Body $body -TimeoutSec 10
        Write-Output ($res | ConvertTo-Json -Depth 10 -Compress)
    }
    elseif ($Mode -in @("append", "replace", "cursor")) {
        $payloadObj = @{
            text = $Content
            mode = $Mode
        }
        $body = [System.Text.Encoding]::UTF8.GetBytes(($payloadObj | ConvertTo-Json -Depth 10))
        $res = Invoke-RestMethod -Uri "$baseUrl/api/v1/editor/insert" -Method Post -Headers $headers -Body $body -TimeoutSec 10
        Write-Output ($res | ConvertTo-Json -Depth 10 -Compress)
    }
    elseif ($Mode -eq "notify") {
        $payloadObj = @{
            domain  = "notify"
            action  = "show"
            payload = @{
                type    = "info"
                title   = $Title
                message = if ($NotifyMessage) { $NotifyMessage } else { $Content }
            }
        }
        $body = [System.Text.Encoding]::UTF8.GetBytes(($payloadObj | ConvertTo-Json -Depth 10))
        $res = Invoke-RestMethod -Uri "$baseUrl/api/v1/rpc" -Method Post -Headers $headers -Body $body -TimeoutSec 10
        Write-Output ($res | ConvertTo-Json -Depth 10 -Compress)
    }
    elseif ($Mode -eq "workspaceInfo") {
        $res = Invoke-RestMethod -Uri "$baseUrl/api/v1/workspace" -Method Get -Headers $headers -TimeoutSec 10
        Write-Output ($res | ConvertTo-Json -Depth 10 -Compress)
    }
    elseif ($Mode -eq "rpc") {
        $parsedPayload = if ($PayloadJson) { $PayloadJson | ConvertFrom-Json } else { @{} }
        $payloadObj = @{
            domain  = $Domain
            action  = $Action
            payload = $parsedPayload
        }
        $body = [System.Text.Encoding]::UTF8.GetBytes(($payloadObj | ConvertTo-Json -Depth 10))
        $res = Invoke-RestMethod -Uri "$baseUrl/api/v1/rpc" -Method Post -Headers $headers -Body $body -TimeoutSec 15
        Write-Output ($res | ConvertTo-Json -Depth 10 -Compress)
    }

    if ($NotifyMessage -and $Mode -ne "notify") {
        $notifObj = @{
            domain  = "notify"
            action  = "show"
            payload = @{
                type    = "info"
                title   = $Title
                message = $NotifyMessage
            }
        }
        $notifBody = [System.Text.Encoding]::UTF8.GetBytes(($notifObj | ConvertTo-Json -Depth 10))
        $null = Invoke-RestMethod -Uri "$baseUrl/api/v1/rpc" -Method Post -Headers $headers -Body $notifBody -TimeoutSec 5 -ErrorAction SilentlyContinue
    }
}
catch {
    if ($FilePath -and (Test-Path $FilePath) -and (Test-Path $cntxtExe)) {
        Start-Process -FilePath $cntxtExe -ArgumentList "`"$FilePath`""
        Write-Output "{`"fallback`":`"cli_open_file`",`"filePath`":`"$($FilePath -replace '\\','/')`"}"
    }
    else {
        throw $_
    }
}
