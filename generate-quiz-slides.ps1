# Read a quiz from the quizzes directory and write quiz-slides.md preserving structure,
#   but replace answer blocks with a ```{=html}``` question block
#   that contains .question-text, optional .question-image and .answer-grid.

param(
    [switch]$NoRunPandoc,  # If provided, skip the pandoc generation step at the end
    [switch]$DownloadMedia, # If provided, download all media referenced in the quiz
    [switch]$GeneratePowerpoint # If provided, also generate a quiz powerpoint file (.pptx)
)

$inputFile = "quizzes/kerstquiz-2026.md"
$outputFile = "quiz-slides.md"

if (-not (Test-Path $inputFile)) {
    Write-Host "Input file not found: $inputFile" -ForegroundColor Red
    exit 1
}

if ($DownloadMedia) {
    Write-Host "DownloadMedia flag is present, starting media download..." -ForegroundColor Cyan

    $outDir = ".\media"
    if (-not (Test-Path $outDir)) { New-Item -ItemType Directory -Path $outDir | Out-Null }

    function Clean-Name($name) {
        $inv = [System.IO.Path]::GetInvalidFileNameChars()
        foreach ($c in $inv) { $name = $name -replace [regex]::Escape($c), '_' }
        return $name
    }

    # Extract all http(s) links from the markdown file
    $content = Get-Content $inputFile -Raw
    $matches = [regex]::Matches($content, '(https?://[^\s)]+)')
    $allUrls = @()
    foreach ($m in $matches) { $allUrls += $m.Value.TrimEnd(')') }
    $allUrls = $allUrls | Select-Object -Unique

    Write-Host "Found URLs: $($allUrls.Count)" -ForegroundColor Cyan

    # Check if yt-dlp is available
    $hasYtDlp = (Get-Command yt-dlp -ErrorAction SilentlyContinue) -ne $null

    foreach ($url in $allUrls) {
        try {
            if ($url -match 'youtu\.be/|youtube\.com/watch') {
                if (-not $hasYtDlp) {
                    Write-Host "YouTube link found but yt-dlp is not available. Skipping: $url" -ForegroundColor Yellow
                    continue
                }
                Write-Host "YouTube: downloading via yt-dlp -> $url" -ForegroundColor Green
                & yt-dlp -f "bestvideo+bestaudio/best" --merge-output-format mp4 -o "$outDir\%(title)s.%(ext)s" $url
                continue
            }

            # Direct media files (extensions)
            if ($url -match '\.(jpg|jpeg|png|gif|svg|webp|mp4|mp3|wav|ogg)(\?|$)') {
                $uri = [Uri]$url
                $leaf = [System.IO.Path]::GetFileName($uri.AbsolutePath)
                if ([string]::IsNullOrEmpty($leaf)) { $leaf = [Guid]::NewGuid().ToString() }
                $leaf = Clean-Name $leaf
                $outPath = Join-Path $outDir $leaf
                if (Test-Path $outPath) {
                    Write-Host "File already exists, skipping: $leaf" -ForegroundColor DarkYellow
                    continue
                }
                Write-Host "Downloading direct file: $leaf" -ForegroundColor Green
                Invoke-WebRequest -Uri $url -OutFile $outPath -UseBasicParsing
                continue
            }

            # Wikipedia / other pages: try to scrape og:image
            if ($url -match 'wikipedia\.org|wikimedia\.org') {
                Write-Host "Page detected (wiki): attempting to fetch og:image -> $url" -ForegroundColor Cyan
                $html = Invoke-WebRequest -Uri $url -UseBasicParsing -ErrorAction Stop
                $og = [regex]::Match($html.Content, '<meta\s+property="og:image"\s+content="([^"]+)"', 'IgnoreCase')
                if ($og.Success) {
                    $img = $og.Groups[1].Value
                    $uri = [Uri]$img
                    $leaf = Clean-Name([System.IO.Path]::GetFileName($uri.AbsolutePath))
                    $outPath = Join-Path $outDir $leaf
                    if (Test-Path $outPath) { Write-Host "File already exists, skipping: $leaf" -ForegroundColor DarkYellow; continue }
                    Write-Host "Found og:image, downloading: $img" -ForegroundColor Green
                    Invoke-WebRequest -Uri $img -OutFile $outPath -UseBasicParsing
                    continue
                }

                # Fallback: find first image tag in content
                $imgMatch = [regex]::Match($html.Content, '<img[^>]+src="([^"]+)"', 'IgnoreCase')
                if ($imgMatch.Success) {
                    $img = $imgMatch.Groups[1].Value
                    # Make absolute if needed
                    if ($img -notmatch '^https?://') {
                        $base = ($html.BaseResponse.ResponseUri).GetLeftPart('Scheme') + '://' + ($html.BaseResponse.ResponseUri).Host
                        if ($img.StartsWith('/')) { $img = $base + $img } else { $img = [System.IO.Path]::Combine($base, $img) }
                    }
                    $uri = [Uri]$img
                    $leaf = Clean-Name([System.IO.Path]::GetFileName($uri.AbsolutePath))
                    $outPath = Join-Path $outDir $leaf
                    if (Test-Path $outPath) { Write-Host "File already exists, skipping: $leaf" -ForegroundColor DarkYellow; continue }
                    Write-Host "Fallback image found, downloading: $img" -ForegroundColor Green
                    Invoke-WebRequest -Uri $img -OutFile $outPath -UseBasicParsing
                    continue
                }

                Write-Host "No image found on page: $url" -ForegroundColor Yellow
                continue
            }

            # Otherwise: try HEAD and if content-type is image/audio/video -> download
            Write-Host "Checking content-type: $url" -ForegroundColor Cyan
            $resp = Invoke-WebRequest -Uri $url -Method Head -ErrorAction SilentlyContinue
            if ($resp -and $resp.Headers['Content-Type']) {
                $ct = $resp.Headers['Content-Type']
                if ($ct -match 'image|audio|video') {
                    $uri = [Uri]$url
                    $leaf = Clean-Name([System.IO.Path]::GetFileName($uri.AbsolutePath))
                    if (-not $leaf) { $leaf = [Guid]::NewGuid().ToString() }
                    $outPath = Join-Path $outDir $leaf
                    if (Test-Path $outPath) { Write-Host "File already exists, skipping: $leaf" -ForegroundColor DarkYellow; continue }
                    Write-Host "Downloading based on Content-Type ($ct): $leaf" -ForegroundColor Green
                    Invoke-WebRequest -Uri $url -OutFile $outPath -UseBasicParsing
                    continue
                } 
                else {
                    Write-Host "Not a media content-type ($ct). Skipping: $url" -ForegroundColor DarkYellow
                }
            } 
            else {
                Write-Host "Unable to retrieve HEAD or no content-type. Skipping: $url" -ForegroundColor DarkYellow
            }
        } 
        catch {
            Write-Host "Error with $url : $($_.Exception.Message)" -ForegroundColor Red
        }
    }

    Write-Host "Media download finished." -ForegroundColor Cyan
}


$lines = Get-Content $inputFile -Encoding UTF8
$outLines = New-Object System.Collections.Generic.List[string]

function TrimLine([string]$s) { 
  if ($null -eq $s) { 
    return "" 
  } 
  else { 
    return $s.TrimEnd() 
  } 
}

# Helper to extract "(Extra: ...)" or "Extra: ..." at end of a line
function Extract-Extra([string]$s) {
    $result = @{ text = $s; extra = ""; has = $false }
    if (-not [string]::IsNullOrWhiteSpace($s)) {
        $m = [regex]::Match($s, '\(?\s*Extra:\s*(.+?)\s*\)?\s*$', 'Singleline')
        if ($m.Success) {
            $result.has = $true
            $result.extra = $m.Groups[1].Value.Trim()
            $result.text = ($s -replace '\(?\s*Extra:\s*.+?\s*\)?\s*$','').Trim()
        }
    }
    return $result
}

# Convert markdown links [text](url) to HTML anchors while keeping surrounding text HTML-encoded
function Convert-MdLinksToHtml([string]$s) {
    if ([string]::IsNullOrWhiteSpace($s)) { return "" }

    # Find markdown links and build output: HTML-encode only the non-link parts,
    # keep anchors as raw <a href="...">text</a>
    $pattern = '\[([^\]]+)\]\(([^)]+)\)'
    $sb = New-Object System.Text.StringBuilder
    $last = 0
    $matches = [regex]::Matches($s, $pattern)
    foreach ($m in $matches) {
        $start = $m.Index
        $len = $m.Length
        if ($start -gt $last) {
            $before = $s.Substring($last, $start - $last)
            $sb.Append([System.Net.WebUtility]::HtmlEncode($before)) | Out-Null
        }
        $text = [System.Net.WebUtility]::HtmlEncode($m.Groups[1].Value)
        $url = [System.Net.WebUtility]::HtmlEncode($m.Groups[2].Value)
        $sb.Append("<a href=`"$url`">$text</a>") | Out-Null
        $last = $start + $len
    }
    if ($last -lt $s.Length) {
        $sb.Append([System.Net.WebUtility]::HtmlEncode($s.Substring($last))) | Out-Null
    }
    return $sb.ToString()
}

# State variables
$collectingQuestion = $false
$pendingQuestionLines = @()

# Regex helpers
$questionHeaderRe = '^(#{1,6})\s*Vraag\b'   # Detects question heading lines
$answerRe = '^\s*([A-D])\.\s*(.+)$'
$imageMdRe = '!\[([^\]]*)\]\(([^)]+)\)'

for ($i=0; $i -lt $lines.Count; $i++) {
    $line = $lines[$i]

    # If we hit a question header, flush any pending raw question lines (should be none)
    if ($line -match $questionHeaderRe) {
        if ($pendingQuestionLines.Count -gt 0) {
            foreach ($pl in $pendingQuestionLines) { $outLines.Add($pl) }
            $pendingQuestionLines = @()
            $collectingQuestion = $false
        }
        $outLines.Add($line)
        # Start collecting following lines as question text until answers encountered
        $collectingQuestion = $true
        continue
    }

    if ($collectingQuestion) {
        # Detect start of answers: current line is A. and next 3 lines B./C./D.
        $isA = ($line -match $answerRe) -and ($matches[1] -eq 'A')
        if ($isA -and ($i+3 -lt $lines.Count)) {
            $lineB = $lines[$i+1]
            $lineC = $lines[$i+2]
            $lineD = $lines[$i+3]
            $okB = ($lineB -match $answerRe) -and ($matches[1] -eq 'B')
            $okC = ($lineC -match $answerRe) -and ($matches[1] -eq 'C')
            $okD = ($lineD -match $answerRe) -and ($matches[1] -eq 'D')
            if ($okB -and $okC -and $okD) {
                # Parse answers
                $ansAraw = $line -replace '^\s*A\.\s*',''
                $ansBraw = $lineB -replace '^\s*B\.\s*',''
                $ansCraw = $lineC -replace '^\s*C\.\s*',''
                $ansDraw = $lineD -replace '^\s*D\.\s*',''

                # Detect (Correct) and (Extra: ) for answers
                function procAns([string]$text){
                    $isCorrect = $false
                    if ($text -match '\(Correct') { $isCorrect = $true }
                    $clean = $text -replace '\(Correct.*?\)','' -replace '\s+$',''
                    $ex = Extract-Extra $clean
                    return @{ txt = $ex.text.Trim(); correct = $isCorrect; extra = $ex.extra; hasExtra = $ex.has }
                }
                $A = procAns $ansAraw
                $B = procAns $ansBraw
                $C = procAns $ansCraw
                $D = procAns $ansDraw

                # Build question text and detect image if present in pendingQuestionLines
                $questionText = ""
                $questionExtra = ""
                $imageUrl = ""
                $imageAlt = ""

                # Join pending lines and inspect for image markdown; keep non-image lines as question text
                $qTextParts = @()
                foreach ($pl in $pendingQuestionLines) {
                    $m = [regex]::Match($pl, $imageMdRe)
                    if ($m.Success) {
                        $imageAlt = $m.Groups[1].Value
                        $imageUrl = $m.Groups[2].Value
                        # Convert wikimedia thumb url to original base if needed
                        #if ($imageUrl -match '^(https?://upload\.wikimedia\.org/wikipedia/commons)/thumb/([^/]+/[^/]+)/.+$') {
                        #    $imageUrl = "$($matches[1])/$($matches[2])"
                        #    if ($imageUrl.EndsWith('/')) { $imageUrl = $imageUrl.TrimEnd('/') }
                        #}
                        if ([string]::IsNullOrWhiteSpace($imageAlt)) {
                            $fn = [System.IO.Path]::GetFileName($imageUrl)
                            $imageAlt = $fn
                        }
                    } else {
                        if (-not [string]::IsNullOrWhiteSpace($pl)) { $qTextParts += $pl.Trim() }
                    }
                }
                $rawQuestionText = ($qTextParts -join " ").Trim()
                if ([string]::IsNullOrWhiteSpace($rawQuestionText)) {
                    $first = $pendingQuestionLines | Where-Object { -not [string]::IsNullOrWhiteSpace($_) } | Select-Object -First 1
                    $rawQuestionText = if ($first) { $first.Trim() } else { "Question" }
                }

                # Extract Extra for question
                $qex = Extract-Extra $rawQuestionText
                $questionText = $qex.text
                if ($qex.has) { $questionExtra = $qex.extra }

                # Convert markdown links in question and answers to HTML (keeps safe encoding)
                $questionHtmlSafe = Convert-MdLinksToHtml($questionText)
                if (-not [string]::IsNullOrWhiteSpace($questionExtra)) {
                    $questionExtraSafe = [System.Net.WebUtility]::HtmlEncode($questionExtra)
                } else {
                    $questionExtraSafe = ""
                }

                # Prepare answers (convert md links and extras)
                foreach ($ans in @($A,$B,$C,$D)) {
                    $ans.txt = Convert-MdLinksToHtml($ans.txt)
                    if ($ans.hasExtra -and -not [string]::IsNullOrWhiteSpace($ans.extra)) {
                        $ans.extra = [System.Net.WebUtility]::HtmlEncode($ans.extra)
                    }
                }

                # Compose HTML block (fenced raw HTML for pandoc)
                $questionHtmlSafe = Convert-MdLinksToHtml($questionText)

                $htmlBuilder = New-Object System.Text.StringBuilder
                $htmlBuilder.AppendLine('```{=html}') | Out-Null
                # add "no-image" class when there is no question image
                $containerClass = "question-container"
                if ([string]::IsNullOrWhiteSpace($imageUrl)) { $containerClass += " no-image" }
                $htmlBuilder.AppendLine("<div class=`"$containerClass`">") | Out-Null

                if (-not [string]::IsNullOrWhiteSpace($questionExtra)) {
                    $questionExtraSafe = [System.Net.WebUtility]::HtmlEncode($questionExtra)
                    $htmlBuilder.AppendLine("  <div class=`"question-text`" title=`"$questionExtraSafe`">$questionHtmlSafe</div>") | Out-Null
                } else {
                    $htmlBuilder.AppendLine("  <div class=`"question-text`">$questionHtmlSafe</div>") | Out-Null
                }

                if (-not [string]::IsNullOrWhiteSpace($imageUrl)) {
                    $altEsc = $imageAlt -replace '"','&quot;'
                    $htmlBuilder.AppendLine('  <div class="question-image">') | Out-Null
                    $htmlBuilder.AppendLine("    <img src=`"$imageUrl`" alt=`"$altEsc`" />") | Out-Null
                    $htmlBuilder.AppendLine('  </div>') | Out-Null
                }

                $htmlBuilder.AppendLine('  <div class="answer-grid">') | Out-Null

                function Add-AnswerDiv($sb, $letter, $ans) {
                    $cls = "answer-box"
                    if ($ans.correct) { $cls += " correct" }

                    # build a per-letter span class, e.g. <span class="answer-a">A.</span>
                    $letterClass = "answer-option answer-" + ($letter.ToLower())
                    $label = "<span class=`"$letterClass`">$($letter)</span>"

                    $txt = $ans.txt
                    if ($ans.hasExtra -and -not [string]::IsNullOrWhiteSpace($ans.extra)) {
                        $sb.AppendLine("    <div class=`"$cls`" title=`"$($ans.extra)`">$label $txt</div>") | Out-Null
                    } else {
                        $sb.AppendLine("    <div class=`"$cls`">$label $txt</div>") | Out-Null
                    }
                }

                Add-AnswerDiv $htmlBuilder "A" $A
                Add-AnswerDiv $htmlBuilder "B" $B
                Add-AnswerDiv $htmlBuilder "C" $C
                Add-AnswerDiv $htmlBuilder "D" $D

                $htmlBuilder.AppendLine('  </div>') | Out-Null
                $htmlBuilder.AppendLine('</div>') | Out-Null
                $htmlBuilder.AppendLine('```') | Out-Null

                # Write html block to output
                $outLines.Add($htmlBuilder.ToString())

                # Advance index to skip B,C,D lines
                $i += 3
                
                # Reset state
                $pendingQuestionLines = @()
                $collectingQuestion = $false
                continue
            }
        }

        # Otherwise accumulate line into pending question lines
        $pendingQuestionLines += $line
        
        # Do not write yet; wait for answers
        continue
    }

    # Normal mode: simply copy line
    $outLines.Add($line)
}

# If any remaining pendingQuestionLines not processed, flush them
if ($pendingQuestionLines.Count -gt 0) {
    foreach ($pl in $pendingQuestionLines) { $outLines.Add($pl) }
}

# Write output
$outLines | Set-Content -Path $outputFile -Encoding UTF8
Write-Host "Wrote: $outputFile" -ForegroundColor Green

# Optionally (skipped in run with -NoRunPandoc) run pandoc to generate the slides in html and pptx formats ---
if ($NoRunPandoc) {
    Write-Host "Pandoc generation skipped due to -NoRunPandoc switch." -ForegroundColor Cyan
    exit 0
}

# Check if pandoc is available
if (-not (Get-Command pandoc -ErrorAction SilentlyContinue)) {
    Write-Host "Pandoc not found. Install pandoc via 'choco install pandoc -y' or run the script with -NoRunPandoc to skip generation." -ForegroundColor Yellow
    exit 0
}

$mdInput = $outputFile
$cssFile = "quiz-styles.css"

if ($DownloadMedia) {
  # Generate PowerPoint
  $outPptx = "slides/quiz.pptx"
  Write-Host "Generating PowerPoint ($outPptx) from $mdInput..." -ForegroundColor Cyan
  pandoc $mdInput -o $outPptx --slide-level=2
  if ($LASTEXITCODE -eq 0) {
    Write-Host "Generated: $outPptx" -ForegroundColor Green
  } else {
    Write-Host "Error generating PPTX (pandoc exit code $LASTEXITCODE)" -ForegroundColor Red
  }
}

# Generate reveal.js HTML, then post-process to inline CSS
$outHtml = "slides/quiz.html"
Write-Host "Generating reveal.js HTML ($outHtml) from $mdInput..." -ForegroundColor Cyan
pandoc $mdInput -t revealjs -s -o $outHtml --css=$cssFile --include-after-body=quiz-logic.js --include-after-body=quiz-snow.js --standalone --slide-level=2 -V width=1600 -V height=900

if ($LASTEXITCODE -eq 0) {
    Write-Host "Generated: $outHtml" -ForegroundColor Green

    # Post-processing to inline the CSS stylesheet
    ./inline-css-file.ps1 -HtmlPath $outHtml -CssPath $cssFile

} else {
    Write-Host "Error generating HTML (pandoc exit code $LASTEXITCODE)" -ForegroundColor Red
}
