
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$SourcePath,
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$DestinationPath
)

$ErrorActionPreference = 'Stop'

try {

    if (-not (Test-Path -LiteralPath $SourcePath -PathType Container)) {
        throw "Source path '$SourcePath' does not exist or is not a directory."
    }

    $items = @(Get-ChildItem -LiteralPath $SourcePath)

    if ($items.Count -eq 0) {
        throw "Source path '$SourcePath' is empty."
    }

    Compress-Archive -LiteralPath $items.FullName -DestinationPath $DestinationPath -CompressionLevel Optimal -Force
    

    if (-not (Test-Path -LiteralPath $DestinationPath -PathType Leaf)) {
        throw "Failed to create the archive at '$DestinationPath'."
    }

    $destinationFileInfo = Get-Item -LiteralPath $DestinationPath

    if ($destinationFileInfo.Length -eq 0) {
        throw "The archive at '$DestinationPath' is empty."
    }

    Write-Output "Successfully compressed '$SourcePath' to '$DestinationPath'."

    exit 0

} catch {
    [Console]::Error.WriteLine($_.ToString())
    exit 1
}