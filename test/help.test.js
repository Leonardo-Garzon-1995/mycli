import { test } from 'node:test'
import assert from 'node:assert/strict'
import help from '../src/commands/help.js'

test('help command returns the expected help string', () => {

    const result = help()
    assert.match(result, /mycli - A simple command-line application/)
    assert.match(result, /Usage:/)
    assert.match(result, /--repeat <n>/)
})