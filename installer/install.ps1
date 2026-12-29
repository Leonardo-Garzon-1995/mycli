param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$archivePath,
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$checksumPath
)

$ErrorActionPreference = 'Stop'

function Resolve-ReleaseFile {
    param(
        [Parameter(Mandatory = $true)]
        [ValidateNotNullOrEmpty()]
        [string]$FilePath,
        [Parameter(Mandatory = $true)]
        [ValidateNotNullOrEmpty()]
        [string]$ExpectedExtension
    )

    if ([string]::IsNullOrWhiteSpace($FilePath)) {
        throw 'The provided path must not be empty or white space only'
    }
    
    if ([string]::IsNullOrWhiteSpace($ExpectedExtension)) {
        throw 'The provided extension must not be empty or white space only'
    }
    if (-not (Test-Path -LiteralPath $FilePath -PathType Leaf)) {
        throw "File Path '$FilePath' does not exists."
    }

    $FileInfo = Get-Item -LiteralPath $FilePath


    if (-not ($fileInfo -is [System.IO.FileInfo])) {
        throw 'The provided path is not a file.'
    }

    if ($FileInfo.Extension -ne $ExpectedExtension) {
        throw "Expected extension '$ExpectedExtension', received '$($FileInfo.Extension)'."
    }

    if ($FileInfo.Length -eq 0) {
        throw "The file seems to be empty."
    }

    return $FileInfo.FullName    
}

