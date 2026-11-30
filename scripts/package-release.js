import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from "node:fs"

class PackagingError extends Error {
    constructor(message) {
        super(message)
        this.name = this.constructor.name
        this.message = `Packaging failed: ${message}`
        this.code = 'PACKAGING_ERROR'
    }
}

const SCRIPT_PATH = fileURLToPath(import.meta.url)
const SCRIPT_DIR = path.dirname(SCRIPT_PATH)
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..')

const EXECUTABLE_PATH = path.resolve(SCRIPT_DIR, '..', 'dist', 'mycli.exe')
const RELEASES_DIR = path.resolve(SCRIPT_DIR, '..', 'releases')
const STAGING_ROOT = path.resolve(RELEASES_DIR, 'staging')

const PACKAGE_JSON_PATH = path.resolve(PROJECT_ROOT, 'package.json')

const releaseMetadata = getReleaseMetadata()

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

function prepareStagingDir(stagingDir) {
    if (fs.existsSync(stagingDir)) {
        fs.rmSync(
            stagingDir, 
            {recursive: true, force: true}
        )
    }

    fs.mkdirSync(stagingDir, { recursive: true })
}

function copyReleaseFiles(execPath, stagingPath) {
    validateExecutable(execPath)
    prepareStagingDir(stagingPath)

    const destinationFilePath = path.join(stagingPath, path.basename(execPath))

    fs.copyFileSync(execPath, destinationFilePath)
}

copyReleaseFiles(EXECUTABLE_PATH, STAGING_ROOT)

displayReleaseMetadata(releaseMetadata)
console.log(constructReleaseName(releaseMetadata))
