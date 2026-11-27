export class History<T> {
  private states: T[]
  private index = 0

  constructor(
    initial: T,
    private readonly limit = 100,
  ) {
    this.states = [initial]
  }

  get current(): T {
    return this.states[this.index]!
  }

  push(state: T): void {
    this.states = this.states.slice(0, this.index + 1)
    this.states.push(state)
    if (this.states.length > this.limit + 1) this.states.shift()
    this.index = this.states.length - 1
  }

  undo(): T {
    if (this.index > 0) this.index--
    return this.current
  }

  redo(): T {
    if (this.index < this.states.length - 1) this.index++
    return this.current
  }

  get canUndo(): boolean {
    return this.index > 0
  }

  get canRedo(): boolean {
    return this.index < this.states.length - 1
  }
}
