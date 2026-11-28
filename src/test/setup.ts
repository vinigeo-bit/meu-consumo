import '@testing-library/jest-dom/vitest'

// Recharts usa ResizeObserver, ausente no jsdom.
class RO { observe() {} unobserve() {} disconnect() {} }
globalThis.ResizeObserver = globalThis.ResizeObserver ?? (RO as unknown as typeof ResizeObserver)

// Constante definida pelo Vite no build.
Object.assign(globalThis, { __SINGLE_FILE__: false })
