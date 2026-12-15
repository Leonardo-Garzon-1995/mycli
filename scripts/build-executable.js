import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const SCRIPT_PATH = fileURLToPath(import.meta.url)
const SCRIPT_DIR = path.dirname(SCRIPT_PATH)
const PROJECT_ROOT = path.resolve(SCRIPT_DIR, '..')
const SEA_CONFIG_PATH = path.resolve(PROJECT_ROOT, 'sea-config.json')
const EXECUTABLE_PATH = path.resolve(PROJECT_ROOT, 'dist', 'mycli.exe')
const BLOB_PATH = path.resolve(PROJECT_ROOT, 'dist', 'mycli.blob')

const SPAWNSYNC_TIMEOUT = 60000

function runCommand(command, args, description) {
    if (!Array.isArray(args)) {
        throw new Error('args must be an array')
    }
    const childProcess = spawnSync(
        command,
        args,
        {
            stdio: 'inherit',
            cwd: PROJECT_ROOT,
            timeout: SPAWNSYNC_TIMEOUT
        }
    )

    if (childProcess.error) {
        throw childProcess.error
    }

    if (childProcess.status !== 0) {
        throw new Error(
            `${description} failed with exit code ${childProcess.status}`
        )
    }

    console.log(`${description} has been successfully executed.`)
}

function buildBundle() {
    const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
    runCommand(
        'powershell',
        [
            '-command',
            npmCmd,
            'run',
            'build'
        ],
        'Build bundle'
    )
}

function generateSeaBlob() {
    runCommand(
        process.execPath,
        [
            '--experimental-sea-config',
            SEA_CONFIG_PATH
        ],
        'Generate Blob'
    )
}

function copyNodeExecutable() {
    fs.copyFileSync(process.execPath, EXECUTABLE_PATH)
    console.log(`Node file has bees succesfully copied in ${EXECUTABLE_PATH}`)
}

function injectSeaBlob() {
    runCommand(
        'powershell',
        [
            '-command',
            'npx',
            'postject',
            EXECUTABLE_PATH,
            'NODE_SEA_BLOB',
            BLOB_PATH,
            '--sentinel-fuse',
            'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2'
        ],
        'Inject SEA blob'
    )  
}

function testExecutable(args, expectedOutput) {
    const result = spawnSync(
        EXECUTABLE_PATH,
        args,
        {
            encoding: 'utf-8',
            cwd: PROJECT_ROOT,
            timeout: SPAWNSYNC_TIMEOUT
        }
    )

    if (result.error) {
        throw result.error
    }

    if (result.status !== 0) {
        throw new Error(`Executable test failed with code ${result.status}\n ${result.stderr}`)
    }

    const actualOutput = result.stdout.replace(/\r\n/g, '\n').trim()

    if (expectedOutput !== actualOutput) {
        throw new Error(`Test returned the wrong output:
            expected: ${expectedOutput}
            actual: ${actualOutput}`)
    }

    console.log(`Executable test was successfull.
        expected: ${expectedOutput}
        actual: ${actualOutput}`)
}

function verifyExecutable() {
    const testCases = [
        {
            args: ["greet", "Alice"],
            expected: 'Hello, Alice!'
        },
        {
            args: ["greet", "Alice", "--uppercase"],
            expected: 'HELLO, ALICE!'
        },
        {
            args: ["greet", "Alice", "--repeat", "2"],
            expected: 'Hello, Alice!\nHello, Alice!'
        } 
    ]

    for (const c of testCases) {
        testExecutable(c.args, c.expected)
    }
}

function main() {
    buildBundle()
    generateSeaBlob()
    copyNodeExecutable()
    injectSeaBlob()
    verifyExecutable()
}

main()
