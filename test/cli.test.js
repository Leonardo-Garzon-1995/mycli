import { spawnSync } from 'node:child_process'
import {test} from 'node:test'
import assert from 'node:assert/strict'

test('CLI exits with status 1 for an invalid command', () => {
    const processResult = spawnSync(
        process.execPath,
        ['src/cli.js', 'invalid'],
        {encoding: 'utf-8'}
    )

    assert.strictEqual(processResult.status, 1)
    assert.match(processResult.stderr, /Invalid command 'invalid'/)
    assert.strictEqual(processResult.stdout, '')    
})

test('CLI exits successfully for a valid greet command', () => {
    const processResult = spawnSync(
        process.execPath,
        [
            'src/cli.js',
            'greet',
            'Alice',
            '--repeat',
            '3',
            '--uppercase'
        ],
        { encoding: 'utf-8'}
    )
  
    assert.strictEqual(processResult.status, 0)
    assert.strictEqual(processResult.stderr, '')
    assert.strictEqual(processResult.stdout, 'HELLO, ALICE!\nHELLO, ALICE!\nHELLO, ALICE!\n')
})

test('CLI displays help successfully', () => {
    const processResult = spawnSync(
        process.execPath,
        [
            'src/cli.js',
            'help'
        ],
        { encoding: 'utf-8'}
    )

    assert.strictEqual(processResult.status, 0)
    assert.strictEqual(processResult.stderr, '')
    assert.match(processResult.stdout, /Usage:/)
    assert.match(processResult.stdout, /greet <name>/)
    assert.match(processResult.stdout, /--uppercase/ )

})