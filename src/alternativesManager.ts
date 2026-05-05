interface AlternativeState {
  insertedAt: number;
  insertedLength: number;
}

class AlternativesManager {
  private state: AlternativeState | undefined;
  public count: number = 0;
  public suppressClear: boolean = false;

  set(insertedAt: number, insertedLength: number): void {
    this.count++;
    this.state = { insertedAt, insertedLength };
  }

  get(): AlternativeState | undefined {
    return this.state;
  }

  clear(): void {
    this.state = undefined;
    this.count = 0;
  }
}

export const alternativesManager = new AlternativesManager();
