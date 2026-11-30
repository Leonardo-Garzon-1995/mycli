import greet from './commands/greet.js'
import help from './commands/help.js'

const handlers = {
    greet,
    help
}

export default function dispatch(obj) {
    if (!obj || typeof obj !== 'object') {
        throw new Error('Invalid input:  Expected an object with command, args, and options properties.')
    }

    if (!Object.hasOwn(handlers, obj.command)) {
        throw new Error(`Unknown command: ${obj.command}`)
    }

    return handlers[obj.command](obj)
}
