# Script to inline a CSS file into an HTML file

param(
  [Parameter(Mandatory=$true)]
  [string]$HtmlPath,

  [Parameter(Mandatory=$true)]
  [string]$CssPath
)

if (-not (Test-Path $HtmlPath)) {
    Write-Host "HTML file not found: '$HtmlPath'" -ForegroundColor Red
    exit 1
}

if (-not (Test-Path $CssPath)) {
    Write-Host "CSS file not found: '$CssPath'" -ForegroundColor Red
    exit 1
}

Write-Host "Inlining '$CssPath' into '$HtmlPath'..." -ForegroundColor Cyan

try {
    # Use UTF8 encoding for all file operations
    $htmlContent = Get-Content $HtmlPath -Raw -Encoding UTF8
    $cssContent = Get-Content $CssPath -Raw -Encoding UTF8

    # Find the link tag for the specific css file. Pandoc uses the filename.
    $cssFileName = [System.IO.Path]::GetFileName($CssPath)
    $pattern = "<link\s+rel=`"stylesheet`"\s+href=`"[^`"]*?$([regex]::escape($cssFileName))`"[/]?>"
    
    # Replace the link with an inline style block
    $styleBlock = "<style>`n$cssContent`n</style>"

    if ($htmlContent -match $pattern) {
        $newHtmlContent = $htmlContent -replace $pattern, $styleBlock
        $newHtmlContent | Set-Content -Path $HtmlPath -Encoding UTF8
        Write-Host "Successfully inlined '$CssPath' into '$HtmlPath'" -ForegroundColor Green
    } else {
        Write-Host "Could not find stylesheet link for '$CssPath' in '$HtmlPath'. CSS was not inlined." -ForegroundColor Yellow
    }
} catch {
    Write-Host "An error occurred during inlining: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
}
