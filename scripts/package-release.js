import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from "node:fs"
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'

// TEMPORARY IMPORTS
import assert from 'node:assert/strict'
import os from 'node:os'

// --------------------------------------------------

class PackagingError extends Error {
    constructor(message, options) {
        super(`Packaging failed: ${message}`, options)
        this.name = this.constructor.name
        this.code = 'PACKAGING_ERROR'
    }
}

const SCRIPT_PATH = fileURLToPath(import.meta.url)
const SCRIPT_DIR = path.dirname(SCRIPT_PATH)
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..')
const EXECUTABLE_PATH = path.resolve(PROJECT_ROOT, 'dist', 'mycli.exe')
const RELEASES_DIR = path.resolve(PROJECT_ROOT, 'releases')
const STAGING_ROOT = path.resolve(RELEASES_DIR, 'staging')
const PACKAGE_JSON_PATH = path.resolve(PROJECT_ROOT, 'package.json')
const COMPRESSION_SCRIPT_PATH =  path.resolve(SCRIPT_DIR, 'compress-release.ps1')


function getPackageJsonInfo() {
    const raw = fs.readFileSync(PACKAGE_JSON_PATH, 'utf-8')

    return JSON.parse(raw)
}

function getReleaseMetadata() {
    const pckJson = getPackageJsonInfo()

    const platforms = {
        win32: "windows",
        darwin: "macos",
        linux: "linux"
    }

    if (!Object.hasOwn(platforms, process.platform)) {
        throw new Error(`System Platform not recognized. Received: ${process.platform}`)
    }

    const applicationPlatform = platforms[process.platform]
    const applicationNodeArch = process.arch

    return {
        name: pckJson.name,
        version: pckJson.version,
        platform: applicationPlatform,
        arch: applicationNodeArch
    }
}

function constructReleaseName(metadata) {
    return `${metadata.name}-v${metadata.version}-${metadata.platform}-${metadata.arch}`
}

function displayReleaseMetadata(metadata) {
    const output = `
    Application: ${metadata.name}
    Version: ${metadata.version}
    Platform: ${metadata.platform}
    Architecture: ${metadata.arch}`

    console.log(output)
}

function validateExecutable(execPath) {
    if (!fs.existsSync(execPath)) {
        throw new PackagingError("Executable not found\nRun the build script before packaging")
    }
    const stats = fs.statSync(execPath)

    if (!stats.isFile()) {
        throw new PackagingError("The provided executable file is not a regular file")
    }

    if (stats.size <= 0) {
        throw new PackagingError("The executable file is empty")
    }
}

function validateStagingPath(stagingRoot, targetDir, releaseName) {
    if (
        !path.isAbsolute(stagingRoot) ||
        !path.isAbsolute(targetDir)
    ) {
        throw new PackagingError(
            'Staging paths must be absolute'
        )
    }
    const relativePath = path.relative(stagingRoot, targetDir)

    // Do not delete the staging root
    if (relativePath === "") {
        throw new PackagingError(
            "Cannot modify the staging root itself."
        )
    }

    // Do not delete the staging root or any parent directories
    if (relativePath === ".." || relativePath.startsWith(`..${path.sep}`)) {
        throw new PackagingError(
            "Target is outside the staging root"
        )
    }

    // Do not allow absolute paths to avoid accidental deletion of important files
    if (path.isAbsolute(relativePath)) {
        throw new PackagingError(
            "Target is outside the staging drive"
        )
    }

    // Do not allow nested directories to avoid accidental deletion of important files
    if (relativePath.includes(path.sep)) {
    throw new PackagingError(
        'Target must be a direct child of the staging root'
        )
    }

    // if the target directory name does not match the expected release name, throw an error
    if (relativePath !== releaseName) {
        throw new PackagingError(
            'Target does not match the expected release name'
        )
    }
}

function prepareVersionSpecificDir(targetDir,versionDir) {
    validateStagingPath(STAGING_ROOT, targetDir, versionDir)
   
    if (fs.existsSync(targetDir)) {

        fs.rmSync(
            targetDir, 
            {recursive: true, force: true}
        )
    }

    fs.mkdirSync(targetDir, { recursive: true })

    return targetDir
}

function copyReleaseFiles(execPath, releasePath) {
    const destinationFilePath = path.join(releasePath, path.basename(execPath))

    fs.copyFileSync(execPath, destinationFilePath)
}

function createReleaseArchive(stagingPath, archivePath) {
    const result = spawnSync(
        'powershell.exe',
        [
            '-NoProfile',
            '-NonInteractive',
            '-File',
            COMPRESSION_SCRIPT_PATH,
            '-SourcePath',
            stagingPath,
            '-DestinationPath',
            archivePath
        ],
        {
            encoding: 'utf-8',
            cwd: PROJECT_ROOT,
            timeout: 60000
        }
    )

    if (result.error) {
        throw new PackagingError(`Process failed with error: ${result.error}`)
    }

    if (result.signal) {
        throw new PackagingError(`Abnormal termination with signal: ${result.signal}`)
    }

    if (result.status !== 0) {
        throw new PackagingError(`Compression failed with exit code: ${result.status}\n Error: ${result.stderr?.trim() || 'No error message provided'}`)
    }

    console.log(`Temporary archive created successfully at: ${archivePath}`)
}

function createTemporaryWorkspace(parentDir) {
    if (!fs.existsSync(parentDir)) {
        throw new PackagingError(`Parent directory does not exist: ${parentDir}`)
    }

    const tempDirPath = path.join(parentDir, '.packaging-')

    const tempDir = fs.mkdtempSync(tempDirPath)

    return tempDir

}

function validateTemporaryWorkspacePath(workspacePath, releasesDirPath) {
    if (typeof workspacePath !== 'string' || workspacePath.trim().length === 0) {
        throw new PackagingError('Workspace path must be a nonempty string.')
    }

    if (typeof releasesDirPath !== 'string' || releasesDirPath.trim().length === 0) {
        throw new PackagingError('Releases directory path must be a nonempty string.')
    }

    if (!path.isAbsolute(workspacePath)) {
        throw new PackagingError('Workspace path must be an absolute path.')
    }

    if (!path.isAbsolute(releasesDirPath)) {
        throw new PackagingError('Releases directory path must be an absolute path.')
    }

    const relativePath = path.relative(releasesDirPath, workspacePath)

    if (relativePath === "") {
        throw new PackagingError(
            "Cannot modify the release directory itself."
        )
    }

    if (relativePath === ".." || relativePath.startsWith(`..${path.sep}`)) {
        throw new PackagingError(
            "Target is outside the release dir"
        )
    }

    if (path.isAbsolute(relativePath)) {
        throw new PackagingError(
            "Target is outside the release dir"
        )
    }

    if (relativePath.includes(path.sep)) {
    throw new PackagingError(
        'Target must be a direct child of the release directory'
        )
    }

    const packageDirnameRegex = /^\.packaging-[0-9a-zA-Z]+$/

    const workspaceBasename = path.basename(workspacePath)

    if (!packageDirnameRegex.test(workspaceBasename)) {
        throw new PackagingError(
            `The name of the package dir does not match the expected structure. received: ${workspaceBasename}`
        )
    }
}

/**
 * Performs diferent validation checks on the string paths of the
 * source (temporaryArchivePath) and destination (publishedArchivePath). If any of them fails it throws
 * an error for the specific type of failure.
 * @param {String} temporaryArchivePath
 * @param {String} publishedArchivePath 
 * @throws
 */
function validatePublicationPaths(temporaryArtifactPath, publishedArtifactPath) {
    if (typeof temporaryArtifactPath !== 'string' || typeof publishedArtifactPath !== 'string') {
        throw new PackagingError(`The paths must be of type 'string'.`)
    }

    if (temporaryArtifactPath.trim().length <= 0 || publishedArtifactPath.trim().length <= 0) {
        throw new PackagingError('The paths must not be empty.')
    }

    if (!path.isAbsolute(temporaryArtifactPath)) {
        throw new PackagingError(`The temporary artifact path must be an absolute path. Receieved: ${temporaryArtifactPath}`)
    }
    if (!path.isAbsolute(publishedArtifactPath)) {
        throw new PackagingError(`The published artifact path must be an absolute path. Received: ${publishedArtifactPath}`)
    }

    if (path.relative(temporaryArtifactPath, publishedArtifactPath) === "") {
        throw new PackagingError(
            `Both paths are equivalent.\n temporary artifact path: ${temporaryArtifactPath}\n published artifact path: ${publishedArtifactPath}`
        )
    }

    let sourceMetadata

    try {
        sourceMetadata = fs.lstatSync(temporaryArtifactPath)

    } catch (error) {
        throw new PackagingError('Metadata check of source file failed.', {cause: error})
    }

    if (!sourceMetadata.isFile()) {
        throw new PackagingError('The given source is not a regular file.')
    }

    if (sourceMetadata.size <= 0) {
        throw new PackagingError('The source file seems to be empty')
    }
}

/**
 * It renames the temporary artifact as a new published
 * @param {String} temporaryArtifact
 * @param {String} publishedArtifact
 */
function publishReleaseArtifact(temporaryArtifact, publishedArtifact) {
    validatePublicationPaths(temporaryArtifact, publishedArtifact)

    try {
        fs.renameSync(temporaryArtifact, publishedArtifact)
    } catch (error) {
        throw new PackagingError(
             `Failed to publish release artifact at: ${publishedArtifact}`,
            { cause: error }
        )
    }
}

function cleanupTemporaryWorkspace(workspacePath, releasesDirPath) {
    validateTemporaryWorkspacePath(workspacePath, releasesDirPath)

    let metadata
    try {
        metadata = fs.lstatSync(workspacePath)
    } catch (error) {
        if (error.code === 'ENOENT') {
            return
        }
        throw new PackagingError(
            'Metadata check of workspace failed.',
             { cause: error}
        )
    }
    

    if (!metadata.isDirectory()) {
        throw new PackagingError('The workspace path is not a directory')
    }

    try {
        fs.rmSync(
            workspacePath,
            {
                recursive: true,
                force: true
            }
        )
    } catch (error) {
        throw new PackagingError(`Removal of workspace failed.`, { cause: error})
    }
}


// CHECKSUM HASH integrity

function calculateFileChecksum(filePath) {
    try {
        const dataBuffer = fs.readFileSync(filePath)

        const checksumHash = createHash('sha256').update(dataBuffer).digest('hex')

        return checksumHash
    } catch(error) {
        throw new PackagingError(
            `The checksum calculation failed. File path: ${filePath}`,
            {cause: error}
        )
    }
}

function writeChecksumFile(checksum, archiveName, checksumFilePath) {
    const checksumRecord = `${checksum} *${archiveName}\n`

    try {
        fs.writeFileSync(checksumFilePath, checksumRecord, 'utf-8')
    } catch(error) {
        throw new PackagingError('failure writing the checksum file.', {cause: error})
    }
}

function main() {

    const releaseMetadata = getReleaseMetadata()

    validateExecutable(EXECUTABLE_PATH)

    const releaseName = constructReleaseName(releaseMetadata)
    const archiveName = `${releaseName}.zip`
    const checksumName = `${archiveName}.sha256`
    const stagingDir = path.resolve(STAGING_ROOT, releaseName)
    const releaseVersionDir = prepareVersionSpecificDir(stagingDir, releaseName)

    copyReleaseFiles(EXECUTABLE_PATH, releaseVersionDir)

    const archiveDestinationPath = path.resolve(RELEASES_DIR, archiveName)
    const checksumDestinationPath = path.resolve(RELEASES_DIR, checksumName)

    const tempWorkspace = createTemporaryWorkspace(RELEASES_DIR)

    let operationError
    let operationFailed = false
    let checksumHash
    try {
        const tempArtifactPath = path.join(tempWorkspace, archiveName)

        createReleaseArchive(releaseVersionDir, tempArtifactPath)

        checksumHash = calculateFileChecksum(tempArtifactPath)
        const tempChecksumPath = path.join(tempWorkspace, checksumName)
        writeChecksumFile(checksumHash, archiveName, tempChecksumPath)

        publishReleaseArtifact(tempArtifactPath, archiveDestinationPath)
        publishReleaseArtifact(tempChecksumPath, checksumDestinationPath)
    } catch(error) {
        operationError = error
        operationFailed = true
        throw error

    }finally {
        try {
            cleanupTemporaryWorkspace(tempWorkspace, RELEASES_DIR)
        } catch(cleanupError) {
            if (operationFailed === false) {
                throw cleanupError
            } else {
                throw new AggregateError(
                    [operationError, cleanupError],
                    'Packaging operation and workspace cleanup both failed.'
                )
            }
        }    
    }
    
    console.log(`\x1b[32mRelease archive and checksum file published successfully.\x1b[0m`)
    console.log(`checksum hash: ${checksumHash}`)

    displayReleaseMetadata(releaseMetadata)
}


try {
    main()
} catch (error) {
    console.error(error)
    process.exitCode = 1
}