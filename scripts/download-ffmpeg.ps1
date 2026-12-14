# Downloads the Windows x64 FFmpeg Essentials build and places its binaries
# in resources/ffmpeg/bin. TorrServer receives this directory in its PATH.
$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$destination = Join-Path $projectRoot 'resources\ffmpeg\bin'
$downloadUrl = 'https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/latest/ffmpeg-n9.1-latest-win64-lgpl-9.1.zip'
$tempRoot = Join-Path ([System.IO.Path]::GetTempPath()) ('arev-ffmpeg-' + [guid]::NewGuid().ToString('N'))
$archivePath = Join-Path $tempRoot 'ffmpeg.zip'
$extractPath = Join-Path $tempRoot 'extracted'

try {
    New-Item -ItemType Directory -Path $tempRoot -Force | Out-Null
    Write-Host 'Downloading FFmpeg 9.1 LGPL static build from GitHub (Windows x64)...'
    Invoke-WebRequest -Uri $downloadUrl -OutFile $archivePath

    Write-Host 'Extracting archive...'
    Expand-Archive -LiteralPath $archivePath -DestinationPath $extractPath -Force

    $binDirectories = Get-ChildItem -Path $extractPath -Directory -Recurse |
        Where-Object { $_.Name -eq 'bin' }
    $sourceBin = $binDirectories |
        Where-Object {
            (Test-Path (Join-Path $_.FullName 'ffmpeg.exe')) -and
            (Test-Path (Join-Path $_.FullName 'ffprobe.exe'))
        } |
        Select-Object -First 1

    if (-not $sourceBin) {
        throw 'The downloaded archive does not contain ffmpeg.exe and ffprobe.exe.'
    }

    New-Item -ItemType Directory -Path $destination -Force | Out-Null
    Get-ChildItem -Path $destination -Force |
        Remove-Item -Recurse -Force
    Copy-Item -Path (Join-Path $sourceBin.FullName '*') -Destination $destination -Recurse -Force

    Write-Host ''
    Write-Host 'FFmpeg tools installed:'
    & (Join-Path $destination 'ffmpeg.exe') -version | Select-Object -First 1
    & (Join-Path $destination 'ffprobe.exe') -version | Select-Object -First 1
    Write-Host ''
    Write-Host "Installed to: $destination"
}
finally {
    if (Test-Path $tempRoot) {
        Remove-Item -Path $tempRoot -Recurse -Force
    }
}
