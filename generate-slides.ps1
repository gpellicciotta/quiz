# Read *.md and write *-slides.md preserving structure, then inline CSS.

param(
  [Parameter(Mandatory=$true, Position=0)]
  [string]$inputFile
)

$baseName = [System.IO.Path]::GetFileNameWithoutExtension($inputFile)
$outputFile = "slides/$baseName-slides.html"
$cssFile = "quiz-styles.css"

if (-not (Test-Path $inputFile)) {
  Write-Host "Input file not found: $inputFile" -ForegroundColor Red
  exit 1
}

# Generate HTML with external CSS link (don't embed resources here)
Write-Host "Generating reveal.js HTML from $inputFile..." -ForegroundColor Cyan
pandoc $inputFile -t revealjs -s -o $outputFile --css=$cssFile --include-after-body=quiz-snow.js --standalone --slide-level=2 -V width=1600 -V height=900

if ($LASTEXITCODE -eq 0) {
    Write-Host "Generated: $outputFile" -ForegroundColor Green

    # Post-processing to inline the CSS stylesheet
    ./inline-css-file.ps1 -HtmlPath $outputFile -CssPath $cssFile
} 
else {
    Write-Host "Error generating HTML (pandoc exit code $LASTEXITCODE)" -ForegroundColor Red
}

